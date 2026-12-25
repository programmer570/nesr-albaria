import React, { useMemo, useState } from 'react';
import {
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  User as UserIcon,
  ArrowRight,
  CheckCircle2,
  Check,
  ShieldCheck,
  Truck,
  Headphones,
  AlertCircle,
  RefreshCw,
  MailCheck,
  Sparkles,
  BadgeCheck,
} from 'lucide-react';
import type { StoreDisplayMode } from '../types';
import {
  getAppRedirectUrl,
  getAuthClient,
  normalizeEgyptPhone,
} from '../lib/supabase';
import { registerPhoneAccount } from '../lib/storeData';
import authShowcaseImg from '../assets/images/auth_studio_showcase_1797637820477.jpg';

interface AuthPageProps {
  displayMode: StoreDisplayMode;
  onSuccess: () => void;
  onBackStore: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type AuthMode = 'login' | 'signup' | 'forgot';
type DetectedType = 'idle' | 'email' | 'phone';

type Notice =
  | { kind: 'none' }
  | { kind: 'error'; text: string }
  | { kind: 'info'; text: string }
  | { kind: 'duplicate'; identifier: string; isPhone: boolean }
  | { kind: 'confirm-sent'; email: string }
  | { kind: 'unconfirmed'; email: string };

function calcPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) || /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'ضعيفة', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'مقبولة', color: 'bg-amber-500' };
  if (score === 3 || score === 4) return { score: 3, label: 'قوية', color: 'bg-blue-600' };
  return { score: 4, label: 'ممتازة', color: 'bg-emerald-500' };
}

function detectIdentifierType(raw: string): DetectedType {
  const v = raw.trim();
  if (!v) return 'idle';
  if (/[a-zA-Z@._-]/.test(v) && !/^[\d\s+\-()]+$/.test(v)) return 'email';
  if (/^[0-9+]/.test(v) && /^[\d\s+\-()]+$/.test(v)) return 'phone';
  return 'email';
}

const EgyptFlagSvg: React.FC = () => (
  <svg
    viewBox="0 0 30 20"
    className="w-5 h-3.5 rounded-[3px] shadow-2xs shrink-0 ring-1 ring-black/10"
    aria-hidden="true"
  >
    <rect width="30" height="6.67" fill="#CE1126" />
    <rect y="6.67" width="30" height="6.67" fill="#FFFFFF" />
    <rect y="13.33" width="30" height="6.67" fill="#000000" />
    <circle cx="15" cy="10" r="1.8" fill="#C09300" />
  </svg>
);

const TRUST_BADGES = [
  { icon: ShieldCheck, title: 'بياناتك مشفّرة', sub: 'حماية كاملة لخصوصيتك' },
  { icon: Truck, title: 'شحن سريع', sub: 'لجميع محافظات مصر' },
  { icon: Headphones, title: 'دعم مباشر', sub: 'فريقنا معك دائمًا' },
];

export const AuthPage: React.FC<AuthPageProps> = ({
  displayMode,
  onSuccess,
  onBackStore,
  onToast,
}) => {
  const isExh = displayMode === 'exhibition';
  const brandShort = isExh ? 'معرض نسر البرية' : 'متجر نسر البرية';
  const backLabel = isExh ? 'العودة للمعرض' : 'العودة للمتجر';

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>({ kind: 'none' });
  const [resending, setResending] = useState(false);

  const detectedType = useMemo(() => {
    if (mode === 'forgot') return 'email';
    return detectIdentifierType(identifier);
  }, [identifier, mode]);

  const isPhoneMode = detectedType === 'phone';
  const normalizedPhone = useMemo(
    () => (isPhoneMode ? normalizeEgyptPhone(identifier) : null),
    [identifier, isPhoneMode],
  );
  const isEmailValid = useMemo(
    () => detectedType === 'email' && /^\S+@\S+\.\S+$/.test(identifier.trim()),
    [identifier, detectedType],
  );
  const pwStrength = useMemo(() => calcPasswordStrength(password), [password]);

  const switchMode = (m: AuthMode) => {
    setMode(m);
    setNotice({ kind: 'none' });
  };

  const resendConfirmation = async (email: string) => {
    setResending(true);
    try {
      const { error } = await getAuthClient().auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: getAppRedirectUrl() },
      });
      if (error) {
        setNotice({ kind: 'error', text: 'تعذر إرسال رابط التفعيل حاليًا، حاول بعد قليل.' });
      } else {
        setNotice({ kind: 'info', text: 'تمت إعادة إرسال رابط التفعيل إلى بريدك الإلكتروني ✅' });
        onToast('success', 'تم إرسال رابط التفعيل');
      }
    } catch {
      setNotice({ kind: 'error', text: 'تعذر الاتصال بالخادم، حاول مرة أخرى.' });
    } finally {
      setResending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setNotice({ kind: 'none' });
    setSubmitting(true);
    try {
      const { error } = await getAuthClient().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getAppRedirectUrl(),
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) setNotice({ kind: 'error', text: 'تعذر بدء تسجيل الدخول عبر Google، حاول مرة أخرى' });
    } catch {
      setNotice({ kind: 'error', text: 'حدث خطأ أثناء الاتصال بخدمة Google' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice({ kind: 'none' });

    const client = getAuthClient();
    const rawId = identifier.trim();

    // ── استعادة كلمة المرور ──
    if (mode === 'forgot') {
      if (!rawId || !/^\S+@\S+\.\S+$/.test(rawId)) {
        setNotice({ kind: 'error', text: 'برجاء إدخال بريد إلكتروني صحيح لاستعادة كلمة المرور' });
        return;
      }
      setSubmitting(true);
      try {
        const { error } = await client.auth.resetPasswordForEmail(rawId.toLowerCase(), {
          redirectTo: getAppRedirectUrl(),
        });
        if (error) {
          setNotice({ kind: 'error', text: 'تعذر إرسال رابط الاستعادة حاليًا، تأكد من البريد المدخل' });
        } else {
          setNotice({ kind: 'info', text: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني ✅' });
          onToast('success', 'تم إرسال رابط الاستعادة إلى بريدك');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // ── تحقق من المدخلات ──
    if (!rawId) {
      setNotice({ kind: 'error', text: 'برجاء إدخال البريد الإلكتروني أو رقم الهاتف' });
      return;
    }
    const activeMethod: 'email' | 'phone' = detectIdentifierType(rawId) === 'phone' ? 'phone' : 'email';
    if (activeMethod === 'email' && !/^\S+@\S+\.\S+$/.test(rawId)) {
      setNotice({ kind: 'error', text: 'برجاء إدخال بريد إلكتروني صحيح مثل name@example.com' });
      return;
    }
    if (activeMethod === 'phone' && !normalizeEgyptPhone(rawId)) {
      setNotice({ kind: 'error', text: 'برجاء إدخال رقم هاتف مصري صحيح مثل 01xxxxxxxxx' });
      return;
    }
    if (password.length < 6) {
      setNotice({ kind: 'error', text: 'كلمة المرور يجب ألا تقل عن 6 أحرف أو أرقام' });
      return;
    }
    if (mode === 'signup') {
      if (!fullName.trim() || fullName.trim().length < 2) {
        setNotice({ kind: 'error', text: 'برجاء إدخال الاسم الكامل' });
        return;
      }
      if (password !== confirmPassword) {
        setNotice({ kind: 'error', text: 'كلمتا المرور غير متطابقتين' });
        return;
      }
    }

    setSubmitting(true);
    try {
      // ═════════ البريد الإلكتروني ═════════
      if (activeMethod === 'email') {
        const emailClean = rawId.toLowerCase();

        if (mode === 'login') {
          const { error } = await client.auth.signInWithPassword({ email: emailClean, password });
          if (error) {
            const msg = String(error.message || '');
            if (/not confirmed|email_not_confirmed/i.test(msg)) {
              setNotice({ kind: 'unconfirmed', email: emailClean });
            } else if (/invalid/i.test(msg)) {
              setNotice({
                kind: 'error',
                text: 'البريد الإلكتروني أو كلمة المرور غير صحيحة — تأكد من البيانات وحاول مرة أخرى.',
              });
            } else if (/rate|too many/i.test(msg)) {
              setNotice({ kind: 'error', text: 'محاولات كثيرة في وقت قصير — انتظر قليلًا ثم حاول مجددًا.' });
            } else {
              setNotice({ kind: 'error', text: 'تعذر تسجيل الدخول حاليًا، تأكد من البيانات وحاول مرة أخرى.' });
            }
            return;
          }
          onToast('success', 'أهلًا بعودتك! تم تسجيل الدخول بنجاح ✅');
          onSuccess();
          return;
        }

        // ── إنشاء حساب جديد بالبريد ──
        const { data, error } = await client.auth.signUp({
          email: emailClean,
          password,
          options: {
            emailRedirectTo: getAppRedirectUrl(),
            data: { full_name: fullName.trim() },
          },
        });
        if (error) {
          if (/already|registered|exists/i.test(error.message)) {
            setNotice({ kind: 'duplicate', identifier: emailClean, isPhone: false });
          } else if (/password/i.test(error.message)) {
            setNotice({ kind: 'error', text: 'كلمة المرور ضعيفة — اختر كلمة مرور أقوى من 6 أحرف على الأقل.' });
          } else if (/rate|too many/i.test(error.message)) {
            setNotice({ kind: 'error', text: 'محاولات كثيرة في وقت قصير — انتظر قليلًا ثم حاول مجددًا.' });
          } else {
            setNotice({ kind: 'error', text: 'تعذر إنشاء الحساب حاليًا، تأكد من البيانات وحاول مرة أخرى.' });
          }
          return;
        }
        // بريد مسجّل من قبل (استجابة مموّهة من الخادم بدون خطأ)
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setNotice({ kind: 'duplicate', identifier: emailClean, isPhone: false });
          return;
        }
        if (data.session) {
          onToast('success', 'تم إنشاء حسابك بنجاح 🎉');
          onSuccess();
        } else {
          setNotice({ kind: 'confirm-sent', email: emailClean });
          onToast('info', 'تحقق من بريدك الإلكتروني لتفعيل حسابك');
        }
        return;
      }

      // ═════════ رقم الهاتف ═════════
      const normPhone = normalizeEgyptPhone(rawId)!;

      if (mode === 'login') {
        // محاولة الدخول برقم الهاتف بصيغه المختلفة + حسابات الهاتف القديمة
        const attempts = [
          { phone: normPhone, password },
          { phone: '+20' + normPhone.slice(1), password },
          { email: normPhone + '@phone.nesr-albaria.com', password },
        ];
        let ok = false;
        for (const attempt of attempts) {
          const { error } = await client.auth.signInWithPassword(attempt as never);
          if (!error) {
            ok = true;
            break;
          }
        }
        if (!ok) {
          setNotice({ kind: 'error', text: 'رقم الهاتف أو كلمة المرور غير صحيحة — تأكد من البيانات وحاول مرة أخرى.' });
          return;
        }
        onToast('success', 'أهلًا بعودتك! تم تسجيل الدخول بنجاح ✅');
        onSuccess();
        return;
      }

      // ── إنشاء حساب جديد برقم الهاتف ──
      const res = await registerPhoneAccount({ phone: normPhone, password, name: fullName.trim() });
      if (!res.ok) {
        const errText = String(res.error || '');
        if (/exists|already|registered/i.test(errText)) {
          setNotice({ kind: 'duplicate', identifier: normPhone, isPhone: true });
        } else if (/weak|password/i.test(errText)) {
          setNotice({ kind: 'error', text: 'كلمة المرور ضعيفة، يجب أن تكون 6 أحرف على الأقل' });
        } else {
          setNotice({ kind: 'error', text: 'تعذر إنشاء الحساب برقم الهاتف حاليًا، جرّب البريد الإلكتروني أو حاول لاحقًا.' });
        }
        return;
      }
      const loginRes = await client.auth.signInWithPassword({ phone: normPhone, password });
      if (!loginRes.error) {
        onToast('success', 'تم إنشاء حسابك بنجاح 🎉');
        onSuccess();
      } else {
        setNotice({ kind: 'info', text: 'تم إنشاء حسابك بنجاح! يمكنك الآن تسجيل الدخول برقم هاتفك.' });
        setMode('login');
      }
    } catch {
      setNotice({ kind: 'error', text: 'تعذر الاتصال بالخادم، تأكد من اتصال الإنترنت وحاول مجددًا' });
    } finally {
      setSubmitting(false);
    }
  };

  const showcaseHeadline =
    mode === 'signup'
      ? isExh
        ? 'انضم إلى معرض نسر البرية الرسمي'
        : 'ابدأ تجربة تسوق أسرع وأكثر أمانًا'
      : 'تسجيل دخول فوري بالبريد الإلكتروني أو رقم الهاتف';

  const showcaseSubtext =
    mode === 'signup'
      ? isExh
        ? 'احفظ منتجاتك المفضلة واستكشف أحدث التشكيلات والخدمات وتواصل معنا مباشرة عبر واتساب.'
        : 'أنشئ حسابك للاستمتاع بإتمام طلبات أسرع، حفظ عناوينك، ومتابعة مشترياتك في مكان واحد.'
      : isExh
        ? 'وصول سريع إلى حسابك لاستعراض الكتالوج الكامل وحفظ مفضلتك والتواصل المباشر مع المعرض.'
        : 'وصول آمن وسريع إلى حسابك لإدارة طلباتك ومفضلتك وعناوينك بكل سهولة.';

  const showcaseHighlights =
    mode === 'signup'
      ? isExh
        ? [
            'تصفّح الكتالوج الكامل وأحدث العروض الحصرية',
            'احفظ المنتجات المفضلة للرجوع إليها في أي وقت',
            'استفسار وحجز فوري ومباشر عبر واتساب',
          ]
        : [
            'إتمام الطلبات بخطوات سريعة وحفظ بياناتك بأمان',
            'متابعة فورية لحالة طلباتك وسجل مشترياتك',
            'وصول مبكر إلى العروض والمنتجات الحصرية',
          ]
      : isExh
        ? [
            'حساب موحّد ومشفّر لحماية بياناتك',
            'استعراض سريع للمنتجات والخدمات وكروت الواي فاي',
            'تواصل مباشر مع فريق المعرض عبر واتساب',
          ]
        : [
            'حساب موحّد ومشفّر لحماية بياناتك ومشترياتك',
            'إدارة كاملة للطلبات والعناوين والمفضلة',
            'تجربة تسوق سلسة عبر جميع أجهزتك',
          ];

  return (
    <div className="min-h-[calc(100vh-4rem)] max-w-[1380px] mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 rounded-[28px] overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-[0_24px_80px_-24px_rgba(15,23,42,0.18)] dark:shadow-black/50">
        {/* ══════ نموذج الدخول ══════ */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-14 flex flex-col justify-between">
          <div>
            {/* الشعار + رجوع */}
            <div className="flex items-center justify-between gap-4 mb-8">
              <div className="flex items-center gap-2.5">
                <img
                  src="./logo.webp"
                  alt={brandShort}
                  className="w-10 h-10 rounded-full object-cover bg-white ring-2 ring-slate-200/80 dark:ring-slate-700 shadow-xs"
                />
                <div className="leading-tight">
                  <span className="font-display font-bold text-sm text-slate-900 dark:text-white block">
                    {brandShort}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {mode === 'signup' ? 'حساب جديد' : mode === 'forgot' ? 'استعادة الحساب' : 'بوابة الحساب'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onBackStore}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                {backLabel}
              </button>
            </div>

            {/* العنوان */}
            <div className="space-y-1.5 mb-7">
              <h1 className="font-display font-extrabold text-2xl sm:text-[32px] tracking-tight text-slate-900 dark:text-white">
                {mode === 'login' ? 'مرحبًا بعودتك 👋' : mode === 'signup' ? 'إنشاء حساب جديد ✨' : 'استعادة كلمة المرور'}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {mode === 'login'
                  ? 'اكتب بريدك الإلكتروني أو رقم هاتفك للوصول إلى حسابك.'
                  : mode === 'signup'
                    ? isExh
                      ? 'سجّل بياناتك لإنشاء حسابك في المعرض وحفظ مفضلتك.'
                      : 'سجّل بياناتك للاستمتاع بتجربة تسوق أسرع وحفظ طلباتك.'
                    : 'أدخل بريدك الإلكتروني وسنرسل لك رابطًا لإعادة تعيين كلمة المرور.'}
              </p>
            </div>

            {/* التبويبات */}
            {mode !== 'forgot' && (
              <div className="grid grid-cols-2 p-1.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/90 mb-6 border border-slate-200/60 dark:border-slate-700/50">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`h-10 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`h-10 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  إنشاء حساب
                </button>
              </div>
            )}

            {/* ══════ نموذج الإدخال ══════ */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    الاسم الكامل
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="الاسم الذي يظهر على طلباتك"
                      className="w-full h-12 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>
              )}

              {/* البريد أو الهاتف */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {mode === 'forgot' ? 'البريد الإلكتروني' : 'أدخل البريد الإلكتروني أو رقم الهاتف'}
                  </label>
                  {mode !== 'forgot' && (isPhoneMode || detectedType === 'email') && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                        (isPhoneMode && normalizedPhone) || isEmailValid
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      {((isPhoneMode && normalizedPhone) || isEmailValid) && <Check className="w-3 h-3" />}
                      {isPhoneMode
                        ? normalizedPhone
                          ? 'رقم صحيح'
                          : 'رقم الهاتف'
                        : isEmailValid
                          ? 'بريد صحيح'
                          : 'بريد إلكتروني'}
                    </span>
                  )}
                </div>

                <div className="relative flex items-center">
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 transition-colors">
                    {isPhoneMode ? (
                      <Phone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    ) : detectedType === 'email' ? (
                      <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    ) : (
                      <UserIcon className="w-4 h-4" />
                    )}
                  </div>
                  <input
                    type={mode === 'forgot' ? 'email' : 'text'}
                    inputMode={isPhoneMode ? 'tel' : 'email'}
                    autoComplete={isPhoneMode ? 'tel' : 'username'}
                    dir="ltr"
                    required
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (notice.kind === 'error') setNotice({ kind: 'none' });
                    }}
                    placeholder="البريد الإلكتروني أو رقم الهاتف"
                    className={`w-full h-12 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm text-right focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition-all ${
                      isPhoneMode ? 'pl-[92px] font-mono tracking-wide' : 'pl-4'
                    }`}
                  />
                  <div
                    className={`absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xs transition-all duration-200 pointer-events-none ${
                      isPhoneMode ? 'opacity-100 scale-100 translate-x-0' : 'opacity-0 scale-90 -translate-x-2'
                    }`}
                    aria-hidden={!isPhoneMode}
                  >
                    <EgyptFlagSvg />
                    <span dir="ltr" className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
                      +20
                    </span>
                  </div>
                </div>
              </div>

              {/* كلمة المرور */}
              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">كلمة المرور</label>
                    {mode === 'login' && !isPhoneMode && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        نسيت كلمة المرور؟
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPw ? 'text' : 'password'}
                      dir="ltr"
                      required
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? '6 أحرف على الأقل' : '••••••••'}
                      className="w-full h-12 pr-10 pl-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm text-right focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {mode === 'signup' && password.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((lvl) => (
                          <div
                            key={lvl}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              pwStrength.score >= lvl ? pwStrength.color : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        قوة كلمة المرور: <span className="text-slate-700 dark:text-slate-200">{pwStrength.label}</span>
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* تأكيد كلمة المرور */}
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    تأكيد كلمة المرور
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPw ? 'text' : 'password'}
                      dir="ltr"
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="أعد كتابة كلمة المرور"
                      className="w-full h-12 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm text-right focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>
              )}

              {/* ══════ نظام الإشعارات الاحترافي ══════ */}
              {notice.kind === 'error' && (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="text-xs font-medium leading-relaxed">{notice.text}</span>
                </div>
              )}

              {notice.kind === 'info' && (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="text-xs font-medium leading-relaxed">{notice.text}</span>
                </div>
              )}

              {notice.kind === 'duplicate' && (
                <div className="px-4 py-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-amber-800 dark:text-amber-200">
                        {notice.isPhone ? 'رقم الهاتف مسجّل لدينا بالفعل' : 'هذا البريد الإلكتروني مسجّل لدينا بالفعل'}
                      </p>
                      <p className="text-xs text-amber-700/90 dark:text-amber-300/90 mt-1 leading-relaxed">
                        يوجد حساب مرتبط بـ {notice.identifier} — لا يمكن إنشاء حساب جديد بنفسه.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 dark:hover:bg-blue-500 transition-colors cursor-pointer"
                    >
                      تسجيل الدخول بحسابك
                    </button>
                    {!notice.isPhone && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="h-9 px-4 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors cursor-pointer"
                      >
                        نسيت كلمة المرور؟
                      </button>
                    )}
                  </div>
                </div>
              )}

              {notice.kind === 'confirm-sent' && (
                <div className="px-5 py-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center">
                  <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center">
                    <MailCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <p className="text-base font-extrabold text-emerald-800 dark:text-emerald-200 mt-3">
                    تم إنشاء حسابك بنجاح 🎉
                  </p>
                  <p className="text-xs text-emerald-700/90 dark:text-emerald-300/90 mt-2 leading-relaxed">
                    أرسلنا رابط التفعيل إلى
                    <br />
                    <span dir="ltr" className="font-bold text-emerald-900 dark:text-emerald-100">{notice.email}</span>
                    <br />
                    افتح بريدك واضغط على الرابط لتفعيل حسابك والبدء.
                  </p>
                  <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-3">
                    لم تصلك الرسالة؟ تحقق من مجلد الرسائل غير المرغوب فيها (Spam) أو أعد الإرسال:
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 mt-3">
                    <button
                      type="button"
                      disabled={resending}
                      onClick={() => resendConfirmation(notice.email)}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                      إعادة إرسال الرابط
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 dark:hover:bg-blue-500 transition-colors cursor-pointer"
                    >
                      الانتقال لتسجيل الدخول
                    </button>
                  </div>
                </div>
              )}

              {notice.kind === 'unconfirmed' && (
                <div className="px-4 py-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                  <div className="flex items-start gap-2.5">
                    <MailCheck className="w-5 h-5 shrink-0 text-sky-600 dark:text-sky-400 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-sky-800 dark:text-sky-200">بريدك الإلكتروني لم يتم تفعيله بعد</p>
                      <p className="text-xs text-sky-700/90 dark:text-sky-300/90 mt-1 leading-relaxed">
                        افتح بريدك واضغط على رابط التفعيل الذي أرسلناه، أو اطلب رابطًا جديدًا الآن.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={resending}
                    onClick={() => resendConfirmation(notice.email)}
                    className="inline-flex items-center gap-1.5 h-9 px-4 mt-3 rounded-lg bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    إعادة إرسال رابط التفعيل
                  </button>
                </div>
              )}

              {/* زرار الإرسال */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all cursor-pointer"
              >
                {submitting
                  ? 'جاري التحقق بأمان...'
                  : mode === 'login'
                    ? 'تسجيل الدخول'
                    : mode === 'signup'
                      ? 'إنشاء الحساب'
                      : 'إرسال رابط إعادة التعيين'}
              </button>

              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full h-10 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  العودة إلى تسجيل الدخول
                </button>
              )}
            </form>

            {/* Google */}
            {mode !== 'forgot' && (
              <>
                <div className="flex items-center gap-3 my-5">
                  <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                  <span className="text-[11px] font-semibold text-slate-400">أو</span>
                  <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                </div>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-all cursor-pointer flex items-center justify-center gap-2.5"
                >
                  <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                  </svg>
                  المتابعة بحساب Google
                </button>
              </>
            )}
          </div>

          {/* سطر الثقة */}
          <div className="flex items-center justify-center gap-2 mt-8 pt-5 border-t border-slate-100 dark:border-slate-800">
            <BadgeCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <p className="text-[11px] font-medium text-slate-400">
              بياناتك مشفّرة ومحمية بالكامل — لا نشاركها مع أي جهة أبدًا
            </p>
          </div>
        </div>

        {/* ══════ لوحة العرض ══════ */}
        <div className="lg:col-span-6 relative min-h-[420px] lg:min-h-0">
          <img
            src={authShowcaseImg}
            alt={brandShort}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-slate-900/20" />
          <div className="relative h-full flex flex-col justify-end p-7 sm:p-10">
            <div className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 mb-4">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-[11px] font-bold text-white">تجربة عالمية بمعايير الشركات الكبرى</span>
            </div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white leading-snug">
              {showcaseHeadline}
            </h2>
            <p className="text-sm text-white/80 leading-relaxed mt-3">{showcaseSubtext}</p>
            <ul className="mt-5 space-y-2.5">
              {showcaseHighlights.map((h) => (
                <li key={h} className="flex items-start gap-2.5 text-[13px] text-white/90">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/90 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-white" />
                  </span>
                  {h}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-3 gap-2 mt-7">
              {TRUST_BADGES.map((b) => (
                <div
                  key={b.title}
                  className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 px-3 py-3 text-center"
                >
                  <b.icon className="w-5 h-5 mx-auto text-amber-300" />
                  <p className="text-[11px] font-bold text-white mt-1.5">{b.title}</p>
                  <p className="text-[9.5px] text-white/70 mt-0.5">{b.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
