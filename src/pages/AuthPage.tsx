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
} from 'lucide-react';
import type { StoreDisplayMode } from '../types';
import { getAppRedirectUrl, getSupabaseClient, normalizeEgyptPhone } from '../lib/supabase';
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

export const AuthPage: React.FC<AuthPageProps> = ({
  displayMode,
  onSuccess,
  onBackStore,
  onToast,
}) => {
  const isExh = displayMode === 'exhibition';
  const brandFull = isExh ? 'معرض نسر البرية الرسمي' : 'متجر نسر البرية الرسمي';
  const brandShort = isExh ? 'معرض نسر البرية' : 'متجر نسر البرية';
  const backLabel = isExh ? 'العودة للمعرض' : 'العودة للمتجر';

  const [mode, setMode] = useState<AuthMode>('login');

  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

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

  const resetMessages = () => {
    setErrorMsg('');
    setInfoMsg('');
  };

  const switchMode = (m: AuthMode) => {
    setMode(m);
    resetMessages();
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setSubmitting(true);
    try {
      const redirectTo = getAppRedirectUrl();
      const { error } = await getSupabaseClient().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) {
        setErrorMsg('تعذر بدء تسجيل الدخول عبر Google، حاول مرة أخرى');
      }
    } catch {
      setErrorMsg('حدث خطأ أثناء الاتصال بخدمة Google');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const client = getSupabaseClient();
    const rawId = identifier.trim();

    if (mode === 'forgot') {
      if (!rawId || !/^\S+@\S+\.\S+$/.test(rawId)) {
        setErrorMsg('برجاء إدخال بريد إلكتروني صحيح لاستعادة كلمة المرور');
        return;
      }
      setSubmitting(true);
      try {
        const { error } = await client.auth.resetPasswordForEmail(rawId.toLowerCase(), {
          redirectTo: getAppRedirectUrl(),
        });
        if (error) {
          setErrorMsg('تعذر إرسال رابط الاستعادة حالياً، تأكد من البريد المدخل');
        } else {
          setInfoMsg('تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني');
          onToast('success', 'تم إرسال رابط الاستعادة إلى بريدك');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!rawId) {
      setErrorMsg('برجاء إدخال البريد الإلكتروني أو رقم الهاتف');
      return;
    }

    const activeMethod: 'email' | 'phone' = detectIdentifierType(rawId) === 'phone' ? 'phone' : 'email';

    if (activeMethod === 'email') {
      if (!/^\S+@\S+\.\S+$/.test(rawId)) {
        setErrorMsg('برجاء إدخال بريد إلكتروني صحيح');
        return;
      }
    } else {
      const norm = normalizeEgyptPhone(rawId);
      if (!norm) {
        setErrorMsg('برجاء إدخال رقم هاتف صحيح');
        return;
      }
    }

    if (password.length < 6) {
      setErrorMsg('كلمة المرور يجب ألا تقل عن 6 أحرف أو أرقام');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim() || fullName.trim().length < 2) {
        setErrorMsg('برجاء إدخال الاسم الكامل');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('كلمتا المرور غير متطابقتين');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (activeMethod === 'email') {
        const emailClean = rawId.toLowerCase();
        if (mode === 'login') {
          const { error } = await client.auth.signInWithPassword({
            email: emailClean,
            password,
          });
          if (error) {
            setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة');
            return;
          }
          onToast('success', 'تم تسجيل الدخول بنجاح');
          onSuccess();
        } else {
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
              setErrorMsg('هذا البريد الإلكتروني مسجل بالفعل — يمكنك تسجيل الدخول');
            } else {
              setErrorMsg('تعذر إنشاء الحساب حالياً، تأكد من البيانات وحاول مرة أخرى');
            }
            return;
          }
          if (data.session) {
            onToast('success', 'تم إنشاء حسابك بنجاح');
            onSuccess();
          } else {
            setInfoMsg('تم إنشاء الحساب بنجاح. تحقق من بريدك الإلكتروني لتأكيد التفعيل.');
            onToast('info', 'تحقق من بريدك الإلكتروني لتأكيد الحساب');
          }
        }
      } else {
        const normPhone = normalizeEgyptPhone(rawId)!;
        if (mode === 'login') {
          const { error } = await client.auth.signInWithPassword({
            phone: normPhone,
            password,
          });
          if (error) {
            const intl = '+20' + normPhone.slice(1);
            const retry = await client.auth.signInWithPassword({
              phone: intl,
              password,
            });
            if (retry.error) {
              setErrorMsg('رقم الهاتف أو كلمة المرور غير صحيحة');
              return;
            }
          }
          onToast('success', 'تم تسجيل الدخول بنجاح');
          onSuccess();
        } else {
          const res = await registerPhoneAccount({
            phone: normPhone,
            password,
            name: fullName.trim(),
          });
          if (!res.ok) {
            if (res.error === 'exists') {
              setErrorMsg('رقم الهاتف مسجل بالفعل — يمكنك تسجيل الدخول مباشرة');
            } else if (res.error === 'weak_password') {
              setErrorMsg('كلمة المرور ضعيفة، يجب أن تكون 6 أحرف على الأقل');
            } else {
              setErrorMsg('تعذر إنشاء الحساب برقم الهاتف حالياً، جرّب البريد الإلكتروني');
            }
            return;
          }
          const loginRes = await client.auth.signInWithPassword({
            phone: normPhone,
            password,
          });
          if (!loginRes.error) {
            onToast('success', 'تم إنشاء حسابك بنجاح');
            onSuccess();
          } else {
            setInfoMsg('تم إنشاء الحساب بنجاح! يمكنك الآن تسجيل الدخول برقم هاتفك.');
            setMode('login');
          }
        }
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم، تأكد من اتصال الإنترنت وحاول مجدداً');
    } finally {
      setSubmitting(false);
    }
  };

  // Global clean editorial copy for the showcase panel (strictly separated for Exhibition vs Store)
  const showcaseHeadline =
    mode === 'signup'
      ? isExh
        ? 'انضم إلى معرض نسر البرية الرسمي'
        : 'ابدأ تجربة تسوق أسرع وأكثر أماناً'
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
        {/* Form Side */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-14 flex flex-col justify-between">
          <div>
            {/* Top Bar: Back + Brand Logo */}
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

            {/* Heading */}
            <div className="space-y-1.5 mb-7">
              <h1 className="font-display font-extrabold text-2xl sm:text-[32px] tracking-tight text-slate-900 dark:text-white">
                {mode === 'login'
                  ? 'مرحباً بعودتك'
                  : mode === 'signup'
                    ? 'إنشاء حساب'
                    : 'استعادة كلمة المرور'}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {mode === 'login'
                  ? 'اكتب بريدك الإلكتروني أو رقم هاتفك.'
                  : mode === 'signup'
                    ? isExh
                      ? 'سجّل بياناتك لإنشاء حسابك في المعرض وحفظ مفضلتك.'
                      : 'سجّل بياناتك للاستمتاع بتجربة تسوق أسرع وحفظ طلباتك.'
                    : 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور.'}
              </p>
            </div>

            {/* Mode Segmented Switch */}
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

            {/* Main Unified Smart Form */}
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
                      placeholder=""
                      className="w-full h-12 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>
              )}

              {/* SMART AUTO-DETECT IDENTIFIER FIELD (Completely empty when idle, no @ symbol) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {mode === 'forgot'
                      ? 'البريد الإلكتروني'
                      : 'أدخل البريد الإلكتروني أو رقم الهاتف'}
                  </label>

                  {mode !== 'forgot' && (isPhoneMode || detectedType === 'email') && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                        (isPhoneMode && normalizedPhone) || isEmailValid
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      {((isPhoneMode && normalizedPhone) || isEmailValid) && (
                        <Check className="w-3 h-3" />
                      )}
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
                  {/* Right Icon dynamically adapts — no @ symbol when empty */}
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
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder=""
                    className={`w-full h-12 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm text-right focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition-all ${
                      isPhoneMode ? 'pl-[92px] font-mono tracking-wide' : 'pl-4'
                    }`}
                  />

                  {/* Egypt +20 country badge appears smoothly ONLY when typing a phone number */}
                  <div
                    className={`absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xs transition-all duration-200 pointer-events-none ${
                      isPhoneMode
                        ? 'opacity-100 scale-100 translate-x-0'
                        : 'opacity-0 scale-90 -translate-x-2'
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

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      كلمة المرور
                    </label>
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
                      placeholder=""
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
                            className={`h-1.5 rounded-full transition-colors ${
                              lvl <= pwStrength.score
                                ? pwStrength.color
                                : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>قوة كلمة المرور: {pwStrength.label}</span>
                        <span>6 أحرف على الأقل</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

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
                      placeholder=""
                      className="w-full h-12 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm text-right focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-all cursor-pointer"
              >
                {submitting
                  ? 'جاري المعالجة...'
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

            {/* Social Google OAuth */}
            {mode !== 'forgot' && (
              <>
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="px-3 bg-white dark:bg-slate-900 text-slate-400">
                      أو
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
                  className="w-full h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-3 shadow-2xs transition-all cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  المتابعة بحساب Google
                </button>
              </>
            )}
          </div>

          <p className="mt-8 text-[11px] text-slate-400 text-center leading-relaxed">
            بمتابعتك فإنك توافق على سياسة الخصوصية وشروط الاستخدام الخاصة بـ {brandFull}.
          </p>
        </div>

        {/* Visual Editorial Showcase Side (Global Amazon/Apple Minimal Style — NO stacked cards) */}
        <div className="hidden lg:flex lg:col-span-6 relative bg-slate-950 flex-col justify-between p-12 text-white overflow-hidden">
          <img
            src={authShowcaseImg}
            alt={brandFull}
            className="absolute inset-0 w-full h-full object-cover scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/30" />

          {/* Top Brand Identity */}
          <div className="relative flex items-center gap-3 self-start px-3.5 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15">
            <img
              src="./logo.webp"
              alt={brandShort}
              className="w-8 h-8 rounded-full object-cover bg-white ring-1 ring-white/40"
            />
            <span className="font-display font-bold text-sm tracking-tight">
              {brandFull}
            </span>
          </div>

          {/* Bottom Clean Editorial Copy */}
          <div className="relative space-y-6 max-w-md">
            <div className="space-y-3">
              <h2 className="font-display font-extrabold text-3xl leading-[1.3] tracking-tight">
                {showcaseHeadline}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {showcaseSubtext}
              </p>
            </div>

            <div className="pt-5 border-t border-white/15 space-y-2.5">
              {showcaseHighlights.map((item) => (
                <div key={item} className="flex items-center gap-2.5 text-sm text-slate-100">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
