import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Send,
  Volume2,
  VolumeX,
  Loader2,
  MessageCircle,
  Star,
  RotateCcw,
  Mic,
  MicOff,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import type { PageRoute, Product, StoreBundle } from '../types';
import { formatPrice } from '../lib/supabase';
import { askNasrAi, requestNasrAiTts, sendNasrAiFeedback } from '../lib/storeData';
import { answerWithSmartEngine } from '../lib/nasrSmartEngine';
import { SmartImage } from './SmartImage';

interface ChatAction {
  type: 'whatsapp' | 'route';
  label: string;
  url?: string;
  route?: PageRoute;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: ChatAction;
  suggestedProducts?: Product[];
  time?: string;
}

interface NasrAiWidgetProps {
  userName?: string | null;
  placeLabel: string;
  bundle: StoreBundle;
  onNavigate: (r: PageRoute) => void;
  onOpenProduct: (p: Product) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const STORE_SUGGESTIONS = [
  'إيه العروض الموجودة؟',
  'كروت الواي فاي',
  'عايز أشحن كورس',
  'طرق الدفع المتاحة',
  'أسعار الشحن',
  'عايز أكلم خدمة العملاء',
];

const EXHIBITION_SUGGESTIONS = [
  'إيه العروض الموجودة؟',
  'إيه الموجود عندكم؟',
  'كروت الواي فاي',
  'طرق الدفع المتاحة',
  'الخدمات المتاحة',
  'عايز أكلمكم واتساب',
];

function nowTimeAr(): string {
  try {
    return new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/**
 * Ensures the assistant never displays an English reply or leaks store-only
 * shipping/delivery talk when the platform is in Exhibition mode.
 */
function shouldFallbackToEgyptianLocal(reply: string, isExh: boolean): boolean {
  const clean = String(reply || '').trim();
  if (!clean) return true;

  const arCount = (clean.match(/[\u0600-\u06FF]/g) || []).length;
  const enCount = (clean.match(/[A-Za-z]/g) || []).length;

  // Reply is mostly English or contains very little Arabic
  if (arCount < 6 || enCount > arCount * 0.7) return true;

  // Common English boilerplate leaks
  if (/\b(i'm sorry|as an ai|how can i help|sure, i can|here is|please note)\b/i.test(clean)) {
    return true;
  }

  // In Exhibition mode, block any remote response mentioning store shipping/delivery/store name
  if (isExh && /(شحن لجميع|أسعار الشحن|مصاريف الشحن|التوصيل خلال|2-5 أيام|متجر نسر|تتبع الطلب|للسلة|أضف للسلة)/.test(clean)) {
    return true;
  }

  return false;
}

function renderSafeFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={pIdx} className="font-semibold text-slate-900 dark:text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return (
              <em key={pIdx} className="not-italic font-medium text-blue-700 dark:text-blue-300">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/[*_`#>•]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}

export const NasrAiWidget: React.FC<NasrAiWidgetProps> = ({
  userName,
  placeLabel,
  bundle,
  onNavigate,
  onOpenProduct,
  onToast,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [ratingSent, setRatingSent] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const edgeUnavailableRef = useRef(false);

  const isExh = bundle.storeDisplayMode === 'exhibition';
  const suggestions = isExh ? EXHIBITION_SUGGESTIONS : STORE_SUGGESTIONS;

  const makeWelcome = (): ChatMessage => {
    const cleanName = userName && userName.trim() && userName !== 'حسابي' ? ` يا **${userName.trim()}**` : ' يا غالي';
    return {
      id: `welcome-${Date.now()}`,
      role: 'assistant',
      time: nowTimeAr(),
      content: isExh
        ? `أهلاً بيك${cleanName} في **${placeLabel}**!\nأنا **مساعد نسر البرية** — تحت أمرك لو عايز تسأل عن أي منتج أو عرض في المعرض، كروت الواي فاي، الخدمات، أو طرق الدفع، وأقدر أوصلك بـ **واتساب** في ثانية.`
        : `أهلاً بيك${cleanName} في **${placeLabel}**!\nأنا **مساعد نسر البرية** — تحت أمرك في أي سؤال عن المنتجات والعروض، كروت الواي فاي، شحن الكورسات، أسعار الشحن، أو أوصلك بخدمة العملاء على طول.`,
    };
  };

  const [messages, setMessages] = useState<ChatMessage[]>(() => [makeWelcome()]);

  // Refresh welcome message when display mode changes between Store & Exhibition
  useEffect(() => {
    setMessages([makeWelcome()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExh, placeLabel]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      recognitionRef.current?.stop?.();
    };
  }, []);

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;
    setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      time: nowTimeAr(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);

    try {
      let replied = false;

      // In Exhibition mode OR for shipping/delivery questions, prefer local engine guard directly so nothing leaks
      const isShippingOrStoreQuestion = /(شحن|توصيل|مصاريف|تتبع|اوردر|طلبي|محافظه|القاهره|الجيزه|المنيا|الاسكندريه)/i.test(
        text,
      );

      // Try remote Supabase Edge Function when appropriate
      if (!edgeUnavailableRef.current && !(isExh && isShippingOrStoreQuestion)) {
        try {
          const res = await askNasrAi({
            message: isExh
              ? `[مهم جداً: رد باللهجة المصرية البشرية الطبيعية فقط، ونحن الآن في وضع المعرض الكتالوجي فلا تذكر أي شحن أو توصيل أو متجر أو سلة]\n${text}`
              : `[مهم جداً: رد باللهجة المصرية البشرية الطبيعية فقط]\n${text}`,
            history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
            userName: userName || 'غالي',
          });
          if (res?.reply && !shouldFallbackToEgyptianLocal(res.reply, isExh)) {
            setMessages((prev) => [
              ...prev,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: res.reply,
                action: res.action,
                time: nowTimeAr(),
              },
            ]);
            replied = true;
          }
        } catch {
          edgeUnavailableRef.current = true;
        }
      }

      // Guaranteed realistic Egyptian Arabic live catalog engine fallback
      if (!replied) {
        await new Promise((r) => setTimeout(r, 220));
        const local = answerWithSmartEngine(text, bundle, userName);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: local.reply,
            action: local.action,
            suggestedProducts: local.suggestedProducts,
            time: nowTimeAr(),
          },
        ]);
      }

      if (nextHistory.length >= 4 && !ratingSent) {
        setShowRating(true);
      }
    } finally {
      setSending(false);
    }
  };

  const stopSpeech = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
  };

  const handleSpeak = async (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      stopSpeech();
      return;
    }
    stopSpeech();
    setSpeakingId(msg.id);

    // Try neural Arabic TTS first
    if (!edgeUnavailableRef.current) {
      try {
        const { audio, mime } = await requestNasrAiTts(msg.content);
        if (audio) {
          const player = new Audio(`data:${mime || 'audio/wav'};base64,${audio}`);
          audioRef.current = player;
          player.onended = () => setSpeakingId(null);
          player.onerror = () => setSpeakingId(null);
          await player.play();
          return;
        }
      } catch {
        // fallback below
      }
    }

    // Native Browser Speech Synthesis — ONLY if a real Arabic voice is installed
    if ('speechSynthesis' in window) {
      const voices = window.speechSynthesis.getVoices();
      const arVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar'));

      if (!arVoice) {
        setSpeakingId(null);
        onToast('info', 'جهازك مش عليه صوت عربي للقراءة حالياً — تقدر تقرأ الرد مباشرة');
        return;
      }

      const utter = new SpeechSynthesisUtterance(stripMarkdownForSpeech(msg.content));
      utter.voice = arVoice;
      utter.lang = arVoice.lang || 'ar-EG';
      utter.rate = 0.98;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      window.speechSynthesis.speak(utter);
    } else {
      setSpeakingId(null);
      onToast('info', 'المتصفح الحالي مش بيدعم تشغيل الصوت');
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      onToast('info', 'المتصفح ده مش بيدعم الكلام بالصوت');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;
    setListening(true);
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput(transcript);
        handleSend(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleSubmitRating = async () => {
    await sendNasrAiFeedback({
      rating: ratingVal,
      userName: userName || 'زائر',
    }).catch(() => false);
    setRatingSent(true);
    setShowRating(false);
    onToast('success', 'شكراً على تقييمك! رأيك يهمنا جداً');
  };

  const handleReset = () => {
    stopSpeech();
    setMessages([makeWelcome()]);
    setShowRating(false);
  };

  return (
    <>
      {/* Floating Launcher Button (Left side in RTL) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="مساعد نسر البرية"
        className={`fixed bottom-[72px] md:bottom-6 left-4 sm:left-6 z-40 h-12 rounded-full bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white shadow-xl shadow-slate-900/25 flex items-center gap-2.5 text-sm font-semibold transition-all cursor-pointer ${
          open ? 'px-4' : 'px-2 sm:pl-4 sm:pr-2'
        }`}
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <img
            src="./logo.webp"
            alt="نسر البرية"
            className="w-8 h-8 rounded-full object-cover bg-white ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
          />
        )}
        <span className="hidden sm:inline">{open ? 'قفل المساعد' : 'مساعد نسر البرية'}</span>
      </button>

      {/* World-Class Chat Window */}
      {open && (
        <div
          role="dialog"
          aria-label="مساعد نسر البرية"
          className="fixed bottom-[132px] md:bottom-[84px] left-4 right-4 sm:right-auto sm:w-[420px] h-[580px] max-h-[76vh] z-50 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-[0_24px_80px_-16px_rgba(15,23,42,0.35)] flex flex-col overflow-hidden animate-fade-in"
        >
          {/* Premium Header */}
          <div className="px-4 py-3.5 bg-gradient-to-l from-slate-950 via-slate-900 to-blue-950 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <img
                src="./logo.webp"
                alt="نسر البرية"
                className="w-10 h-10 rounded-full object-cover bg-white ring-2 ring-white/25 shrink-0"
              />
              <div>
                <h3 className="font-display font-bold text-sm leading-tight flex items-center gap-1.5">
                  مساعد نسر البرية
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                </h3>
                <span className="text-[11px] text-slate-300 block mt-0.5">
                  متصل ببيانات {placeLabel} مباشرة
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="محادثة جديدة"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="إغلاق"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/80 dark:bg-slate-950/60">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}>
                  <div
                    className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed shadow-2xs ${
                      isUser
                        ? 'bg-slate-900 dark:bg-blue-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-bl-sm'
                    }`}
                  >
                    {renderSafeFormattedText(msg.content)}
                  </div>

                  {/* Interactive Suggested Product Cards inside Chat */}
                  {!isUser && msg.suggestedProducts && msg.suggestedProducts.length > 0 && (
                    <div className="w-[92%] mt-2 grid grid-cols-1 gap-2">
                      {msg.suggestedProducts.map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onOpenProduct(prod);
                          }}
                          className="w-full p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-600 dark:hover:border-blue-500 flex items-center gap-3 text-right transition-all cursor-pointer group"
                        >
                          <SmartImage
                            src={prod.image_url}
                            alt={prod.name}
                            className="w-12 h-12 rounded-lg object-cover bg-slate-100 dark:bg-slate-700 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                              {prod.name}
                            </div>
                            <div className="text-[11px] font-mono text-blue-700 dark:text-blue-400 mt-0.5 tabular-nums">
                              {isExh
                                ? prod.old_price && prod.old_price > prod.price
                                  ? `خصم ${Math.round(((prod.old_price - prod.price) / prod.old_price) * 100)}% — دوس للتفاصيل`
                                  : 'شوف التفاصيل واستفسر'
                                : formatPrice(prod.price)}
                            </div>
                          </div>
                          <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 transition-transform group-hover:-translate-x-0.5" />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Assistant Controls: TTS + WhatsApp / Route Actions */}
                  {!isUser && (
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 px-1">
                      <button
                        type="button"
                        onClick={() => handleSpeak(msg)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                      >
                        {speakingId === msg.id ? (
                          <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                        {speakingId === msg.id ? 'وقف الصوت' : 'اسمع الرد'}
                      </button>

                      {msg.time && <span className="text-[10px] font-mono text-slate-400">{msg.time}</span>}

                      {msg.action?.type === 'whatsapp' && msg.action.url && (
                        <a
                          href={msg.action.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors shadow-2xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {msg.action.label}
                        </a>
                      )}

                      {msg.action?.type === 'route' && msg.action.route && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(msg.action!.route!);
                            setOpen(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          {msg.action.label}
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center justify-end">
                <div className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  ثانية واحدة وبرد عليك...
                </div>
              </div>
            )}

            {/* Quick Suggestion Chips */}
            {messages.length <= 2 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSend(s)}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shadow-2xs"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {/* Rating Prompt */}
            {showRating && !ratingSent && (
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2 text-center shadow-2xs">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  إيه رأيك في مساعد نسر البرية؟
                </p>
                <div className="flex items-center justify-center gap-1">
                  {[1, 2, 3, 4, 5].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setRatingVal(st)}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          st <= ratingVal
                            ? 'text-amber-500 fill-amber-500'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleSubmitRating}
                  className="h-8 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
                >
                  إرسال التقييم
                </button>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input Bar with Voice Microphone */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={listening ? 'وقف التسجيل' : 'اتكلم بالصوت'}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                listening
                  ? 'bg-rose-600 border-rose-600 text-white animate-pulse'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 hover:text-blue-700'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening
                  ? 'سامعك، اتكلم...'
                  : isExh
                    ? 'اسأل عن منتج، كروت واي فاي، أو خدمات...'
                    : 'اسأل عن منتج، خدمة، أو شحن...'
              }
              className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="إرسال الرسالة"
              className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
