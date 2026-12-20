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
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { getSupabaseClient, normalizeEgyptPhone } from '../lib/supabase';
import { registerPhoneAccount } from '../lib/storeData';
import authShowcaseImg from '../assets/images/auth_studio_showcase_1797637820477.jpg';

interface AuthPageProps {
  onSuccess: () => void;
  onBackStore: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type AuthMode = 'login' | 'signup' | 'forgot';
type ManualMethod = 'email' | 'phone';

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

export const AuthPage: React.FC<AuthPageProps> = ({ onSuccess, onBackStore, onToast }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [method, setMethod] = useState<ManualMethod>('email');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const pwStrength = useMemo(() => calcPasswordStrength(password), [password]);

  const resetMessages = () => {
    setErrorMsg('');
    setInfoMsg('');
  };

  const switchMode = (m: AuthMode) => {
    setMode(m);
    resetMessages();
  };

  const switchMethod = (mt: ManualMethod) => {
    setMethod(mt);
    resetMessages();
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setSubmitting(true);
    try {
      const { error } = await getSupabaseClient().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) {
        setErrorMsg('تعذر بدء تسجيل الدخول عبر Google، تأكد من إعدادات الحساب');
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

    // FORGOT PASSWORD (Email)
    if (mode === 'forgot') {
      if (!email.trim() || !email.includes('@')) {
        setErrorMsg('برجاء إدخال بريد إلكتروني صحيح لاستعادة كلمة المرور');
        return;
      }
      setSubmitting(true);
      try {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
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

    // MANUAL VALIDATION
    if (method === 'email') {
      if (!email.trim() || !email.includes('@')) {
        setErrorMsg('برجاء إدخال بريد إلكتروني صحيح');
        return;
      }
    } else {
      const norm = normalizeEgyptPhone(phone);
      if (!norm) {
        setErrorMsg('برجاء إدخال رقم هاتف مصري صحيح يبدأ بـ 010 أو 011 أو 012 أو 015');
        return;
      }
    }

    if (password.length < 6) {
      setErrorMsg('كلمة المرور يجب ألا تقل عن 6 أحرف أو أرقام');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim() || fullName.trim().length < 2) {
        setErrorMsg('برجاء إدخال الاسم بالكامل');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('كلمتا المرور غير متطابقتين');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (method === 'email') {
        if (mode === 'login') {
          const { error } = await client.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password,
          });
          if (error) {
            setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة');
            return;
          }
          onToast('success', 'مرحباً بعودتك! تم تسجيل الدخول بنجاح');
          onSuccess();
        } else {
          const { data, error } = await client.auth.signUp({
            email: email.trim().toLowerCase(),
            password,
            options: {
              data: { full_name: fullName.trim() },
            },
          });
          if (error) {
            if (/already|registered|exists/i.test(error.message)) {
              setErrorMsg('هذا البريد الإلكتروني مسجل بالفعل — جرّب تسجيل الدخول');
            } else {
              setErrorMsg('تعذر إنشاء الحساب حالياً، تأكد من البيانات وحاول مرة أخرى');
            }
            return;
          }
          if (data.session) {
            onToast('success', 'تم إنشاء حسابك وتسجيل الدخول بنجاح');
            onSuccess();
          } else {
            setInfoMsg('تم إنشاء الحساب! افحص بريدك الإلكتروني لتأكيد التفعيل قبل تسجيل الدخول.');
            onToast('info', 'تحقق من بريدك الإلكتروني لتأكيد الحساب');
          }
        }
      } else {
        // PHONE AUTH
        const normPhone = normalizeEgyptPhone(phone)!;
        if (mode === 'login') {
          const { error } = await client.auth.signInWithPassword({
            phone: normPhone,
            password,
          });
          if (error) {
            // Try E.164 +20 format too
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
          onToast('success', 'مرحباً بعودتك! تم تسجيل الدخول برقم الهاتف');
          onSuccess();
        } else {
          // Register via existing Supabase phone-auth Edge Function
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
              setErrorMsg('تعذر إنشاء الحساب برقم الهاتف حالياً، جرّب التسجيل بالبريد الإلكتروني');
            }
            return;
          }
          // Auto sign-in right after registration
          const loginRes = await client.auth.signInWithPassword({
            phone: normPhone,
            password,
          });
          if (!loginRes.error) {
            onToast('success', 'تم إنشاء حسابك برقم الهاتف بنجاح');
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

  return (
    <div className="min-h-[calc(100vh-4rem)] max-w-[1380px] mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40">
        {/* Form Side */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between">
          <div>
            <button
              type="button"
              onClick={onBackStore}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white mb-6 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              العودة للمتجر
            </button>

            <div className="space-y-1.5 mb-7">
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
                {mode === 'login'
                  ? 'مرحباً بعودتك'
                  : mode === 'signup'
                    ? 'إنشاء حساب جديد'
                    : 'استعادة كلمة المرور'}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {mode === 'login'
                  ? 'سجّل دخولك بالبريد الإلكتروني أو رقم الهاتف لمتابعة طلباتك وعناوينك'
                  : mode === 'signup'
                    ? 'انضم إلى متجر نسر البرية لتجربة تسوق أسرع وحفظ الطلبات والعناوين'
                    : 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لإعادة التعيين'}
              </p>
            </div>

            {/* Mode Segmented Tabs */}
            {mode !== 'forgot' && (
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-5">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`h-10 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`h-10 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  إنشاء حساب
                </button>
              </div>
            )}

            {/* Manual Method Switcher: Email OR Phone */}
            {mode !== 'forgot' && (
              <div className="mb-5">
                <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  اختر طريقة التسجيل اليدوي
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => switchMethod('email')}
                    className={`h-11 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      method === 'email'
                        ? 'border-blue-700 bg-blue-50/70 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Mail className="w-4 h-4" />
                    البريد الإلكتروني
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMethod('phone')}
                    className={`h-11 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      method === 'phone'
                        ? 'border-blue-700 bg-blue-50/70 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Phone className="w-4 h-4" />
                    رقم الهاتف
                  </button>
                </div>
              </div>
            )}

            {/* Main Form */}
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
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: محمد أحمد"
                      className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-700"
                    />
                  </div>
                </div>
              )}

              {method === 'email' || mode === 'forgot' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    البريد الإلكتروني
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      dir="ltr"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-700"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    رقم الهاتف (مصر)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="010 1234 5678"
                      className="w-full h-11 pr-10 pl-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-sm font-mono text-right focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-700"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-slate-500 border-r border-slate-200 dark:border-slate-700 pr-2">
                      +20
                    </span>
                  </div>
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      كلمة المرور
                    </label>
                    {mode === 'login' && method === 'email' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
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
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 pr-10 pl-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Password Strength Meter (Signup only) */}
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
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="أعد كتابة كلمة المرور"
                      className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-700"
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
                className="w-full h-12 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting
                  ? 'جاري المعالجة...'
                  : mode === 'login'
                    ? method === 'email'
                      ? 'تسجيل الدخول بالبريد الإلكتروني'
                      : 'تسجيل الدخول برقم الهاتف'
                    : mode === 'signup'
                      ? method === 'email'
                        ? 'إنشاء الحساب بالبريد الإلكتروني'
                        : 'إنشاء الحساب برقم الهاتف'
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

            {/* Social Google OAuth Divider */}
            {mode !== 'forgot' && (
              <>
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="px-3 bg-white dark:bg-slate-900 text-slate-400">أو المتابعة عبر</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
                  className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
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
            بمتابعتك فإنك توافق على سياسة الخصوصية وشروط الاستخدام الخاصة بمتجر نسر البرية الرسمي.
          </p>
        </div>

        {/* Visual Editorial Showcase Side */}
        <div className="hidden lg:flex lg:col-span-6 relative bg-slate-950 flex-col justify-end p-12 text-white overflow-hidden">
          <img
            src={authShowcaseImg}
            alt="منتجات متجر نسر البرية"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-slate-950/15" />

          <div className="relative space-y-6 max-w-md">
            <div className="flex items-center gap-3">
              <img
                src="/logo.webp"
                alt="نسر البرية"
                className="w-10 h-10 rounded-full object-cover bg-white ring-2 ring-white/20"
              />
              <span className="font-display font-bold text-xl">متجر نسر البرية الرسمي</span>
            </div>

            <h2 className="font-display font-bold text-3xl leading-snug">
              تجربة تسوق متكاملة وحساب واحد لكل طلباتك
            </h2>

            <div className="space-y-3 pt-2 text-sm text-slate-200">
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0" />
                <span>حماية متقدمة لبياناتك وطلباتك مع مزامنة سحابية آمنة</span>
              </div>
              <div className="flex items-center gap-3">
                <Zap className="w-5 h-5 text-blue-400 shrink-0" />
                <span>تسجيل فوري بالبريد الإلكتروني أو رقم الهاتف المصري</span>
              </div>
              <div className="flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-blue-400 shrink-0" />
                <span>حفظ العناوين، المفضلة، وتقييماتك وسجل الشحنات</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
