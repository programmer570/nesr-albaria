import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  X,
  Send,
  Volume2,
  Loader2,
  MessageCircle,
  Star,
  RotateCcw,
} from 'lucide-react';
import type { NasrAiAction } from '../lib/storeData';
import { askNasrAi, requestNasrAiTts, sendNasrAiFeedback } from '../lib/storeData';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: NasrAiAction;
}

interface NasrAiWidgetProps {
  userName?: string | null;
  placeLabel: string;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const SUGGESTIONS = [
  'إيه كروت الواي فاي المتاحة؟',
  'عايز أشحن كورس بالرقم المرجعي',
  'إيه طرق الدفع المتاحة؟',
  'أسعار الشحن للمحافظات',
  'عايز أكلم خدمة العملاء',
];

function renderSafeFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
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
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const NasrAiWidget: React.FC<NasrAiWidgetProps> = ({ userName, placeLabel, onToast }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [showRating, setShowRating] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [ratingSent, setRatingSent] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `أهلاً بيك في **${placeLabel}**! أنا **مساعد نسر البرية** الذكي.\nاسألني عن أي منتج، كروت الواي فاي، شحن الكورسات، فوري باي، أسعار الشحن، أو اطلب التواصل مع خدمة العملاء مباشرة.`,
    },
  ]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;
    setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);

    try {
      const res = await askNasrAi({
        message: text,
        history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        userName: userName || 'صديقنا',
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          action: res.action,
        },
      ]);
      if (nextHistory.length >= 4 && !ratingSent) {
        setShowRating(true);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'حدث بطء مؤقت في الاتصال بالمساعد. جرّب مرة أخرى أو اضغط على زر خدمة العملاء بالأسفل.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSpeak = async (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      audioRef.current?.pause();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(msg.id);
    try {
      const { audio, mime } = await requestNasrAiTts(msg.content);
      if (!audio) {
        onToast('info', 'خدمة الصوت غير متوفرة حالياً لهذه الرسالة');
        setSpeakingId(null);
        return;
      }
      if (audioRef.current) audioRef.current.pause();
      const player = new Audio(`data:${mime || 'audio/wav'};base64,${audio}`);
      audioRef.current = player;
      player.onended = () => setSpeakingId(null);
      player.onerror = () => setSpeakingId(null);
      await player.play();
    } catch {
      setSpeakingId(null);
    }
  };

  const handleSubmitRating = async () => {
    const ok = await sendNasrAiFeedback({
      rating: ratingVal,
      userName: userName || 'زائر',
    });
    if (ok) {
      setRatingSent(true);
      setShowRating(false);
      onToast('success', 'شكراً لتقييمك! رأيك يساعدنا في تطوير المساعد');
    } else {
      onToast('error', 'تعذر إرسال التقييم حالياً');
    }
  };

  const handleReset = () => {
    setMessages([
      {
        id: 'welcome-' + Date.now(),
        role: 'assistant',
        content: `محادثة جديدة! تفضل بسؤالك عن منتجات وخدمات **${placeLabel}**.`,
      },
    ]);
    setShowRating(false);
  };

  return (
    <>
      {/* Floating Launcher Button (Left side in RTL) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="المساعد الذكي نسر البرية"
        className="fixed bottom-[72px] md:bottom-6 left-4 sm:left-6 z-40 h-12 px-4 rounded-full bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white shadow-xl shadow-slate-900/25 flex items-center gap-2.5 text-sm font-semibold transition-all cursor-pointer"
      >
        {open ? <X className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
        <span className="hidden sm:inline">{open ? 'إغلاق المساعد' : 'مساعد نسر البرية'}</span>
      </button>

      {/* Chat Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="مساعد نسر البرية الذكي"
          className="fixed bottom-[132px] md:bottom-[84px] left-4 right-4 sm:right-auto sm:w-[400px] h-[540px] max-h-[72vh] z-50 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-fade-in"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-sm leading-tight">مساعد نسر البرية</h3>
                <span className="text-[11px] text-slate-300">مساعد المبيعات والخدمات الذكي</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="محادثة جديدة"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="إغلاق"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}>
                  <div
                    className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed ${
                      isUser
                        ? 'bg-slate-900 dark:bg-blue-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                    }`}
                  >
                    {renderSafeFormattedText(msg.content)}
                  </div>

                  {/* Assistant Extra Controls: TTS Voice + WhatsApp Action */}
                  {!isUser && (
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 px-1">
                      <button
                        type="button"
                        onClick={() => handleSpeak(msg)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Volume2 className={`w-3.5 h-3.5 ${speakingId === msg.id ? 'text-blue-600 animate-pulse' : ''}`} />
                        {speakingId === msg.id ? 'إيقاف الصوت' : 'استماع'}
                      </button>

                      {msg.action?.type === 'whatsapp' && (
                        <a
                          href={msg.action.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {msg.action.label || 'تواصل مع خدمة العملاء'}
                        </a>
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
                  جاري كتابة الرد...
                </div>
              </div>
            )}

            {/* Quick Suggestion Chips */}
            {messages.length <= 2 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSend(s)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-600 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {/* Rating Prompt */}
            {showRating && !ratingSent && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2 text-center">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  كيف تقيّم مساعد نسر البرية؟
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
                          st <= ratingVal ? 'text-amber-500 fill-amber-500' : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleSubmitRating}
                  className="h-7 px-4 rounded-lg bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                >
                  إرسال التقييم
                </button>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اكتب سؤالك هنا..."
              className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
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
