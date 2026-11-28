import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Info,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AirQualityData, ChatMessage, Language, UserProfile } from '../types';
import { detectEmergencySymptoms, localizeAirQualitySource } from '../utils/airQuality';
import { isRequestCancelled, sendChatMessage } from '../services/api';
import { getCopy } from '../utils/i18n';
import { CleanBreathLogoMark } from './VisualPrimitives';
import { EmptyStateIllustration } from './EmptyStateIllustration';

interface AskCleanBreathProps {
  profile: UserProfile;
  airQuality: AirQualityData | null;
  language: Language;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  onEmergencyDetected: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function AskCleanBreath({
  profile,
  airQuality,
  language,
  messages,
  onMessagesChange,
  onEmergencyDetected,
}: AskCleanBreathProps) {
  const copy = getCopy(language);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      chatAbortRef.current?.abort();
      recognitionRef.current?.stop();
    };
  }, []);

  const quickChips =
    language === 'hi'
      ? [
          'क्या आज बच्चे बाहर खेल सकते हैं?',
          'आज के लिए सबसे अच्छा मास्क?',
          'कम बजट में घर की हवा कैसे साफ करें?',
        ]
      : [
          'Is it safe for my kid to play outside?',
          'Best mask for today?',
          'Cheap purifier ideas',
        ];

  const msgSeqRef = useRef(0);

  const handleSend = async (rawText?: string, isRetry = false) => {
    const question = (rawText ?? input).trim().slice(0, 1000);
    if (!question || sending) return;

    const flaggedEmergency = detectEmergencySymptoms(question);
    if (flaggedEmergency) {
      onEmergencyDetected();
    }

    const nextMessages = isRetry
      ? messages
      : [
          ...messages,
          {
            id: `u-${++msgSeqRef.current}-${messages.length}`,
            role: 'user' as const,
            text: question,
            timestamp: new Date().toISOString(),
            flaggedEmergency,
          },
        ];

    if (!isRetry) {
      onMessagesChange(nextMessages);
      setInput('');
    }
    setError(null);
    setFailedQuestion(null);
    setMicNote(null);
    setSending(true);

    chatAbortRef.current?.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;

    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);

    try {
      const res = await sendChatMessage(
        question,
        nextMessages,
        profile,
        airQuality,
        language,
        controller.signal
      );
      const assistantMsg: ChatMessage = {
        id: `a-${++msgSeqRef.current}-${nextMessages.length}`,
        role: 'assistant',
        text: res.reply,
        timestamp: res.timestamp,
      };
      onMessagesChange([...nextMessages, assistantMsg]);
    } catch (err) {
      if (isRequestCancelled(err)) return;
      setFailedQuestion(question);
      setError(
        err instanceof Error
          ? err.message
          : language === 'hi'
            ? 'अभी CleanBreath से संपर्क नहीं हो पा रहा है। कृपया फिर से कोशिश करें।'
            : 'Could not reach CleanBreath right now. Please try again.'
      );
    } finally {
      if (chatAbortRef.current === controller) {
        setSending(false);
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      }
    }
  };

  const handleVoiceToggle = () => {
    setMicNote(null);
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicNote(
        language === 'hi'
          ? 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है — कृपया नीचे अपना प्रश्न टाइप करें।'
          : 'Voice dictation is not supported in this browser — type your question below.'
      );
      inputRef.current?.focus();
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-400 to-sky-400 text-slate-950 shadow-[0_10px_28px_-10px_rgba(52,211,153,0.65)]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {copy.chat.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.chat.subtitle}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              chatAbortRef.current?.abort();
              setSending(false);
              onMessagesChange([]);
              setError(null);
              setFailedQuestion(null);
            }}
            className="min-h-[44px] px-3.5 rounded-2xl cb-glass-subtle hover:bg-slate-900/5 dark:hover:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 self-start whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{language === 'hi' ? 'चैट साफ करें' : 'Clear chat'}</span>
          </motion.button>
        )}
      </div>

      {/* Grounding context summary strip */}
      <div className="cb-card-sub px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {language === 'hi' ? 'संदर्भ सक्रिय' : 'Grounded in your home'}
        </span>
        <span aria-hidden="true" className="opacity-40">
          ·
        </span>
        <span className="font-medium text-slate-900 dark:text-white">{profile.location.name}</span>
        {airQuality && (
          <>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span className="font-mono-tabular">
              AQI {Math.round(airQuality.usAqi)} ({localizeAirQualitySource(airQuality.source, language)})
            </span>
          </>
        )}
        <span aria-hidden="true" className="opacity-40">
          ·
        </span>
        <span>
          {(() => {
            const parts: string[] = [];
            if (profile.household.adults > 0) {
              parts.push(
                `${profile.household.adults} ${
                  language === 'hi'
                    ? 'वयस्क'
                    : profile.household.adults === 1
                      ? 'adult'
                      : 'adults'
                }`
              );
            }
            const kids =
              profile.household.infantsToddlers +
              profile.household.children +
              profile.household.teens;
            if (kids > 0) {
              parts.push(
                `${kids} ${language === 'hi' ? 'बच्चे' : kids === 1 ? 'child' : 'children'}`
              );
            }
            if (profile.household.elderly > 0) {
              parts.push(
                `${profile.household.elderly} ${language === 'hi' ? 'बुजुर्ग' : 'elderly'}`
              );
            }
            return parts.join(', ');
          })()}
        </span>
      </div>

      {/* Always-visible Medical & Estimates Disclaimer */}
      <div className="cb-card-sub px-4 py-2.5 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <Info className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{copy.disclaimer}</span>
      </div>

      {/* Main Glass Chat Viewport */}
      <div className="cb-card-hero flex flex-col min-h-[400px] max-h-[540px] sm:min-h-[480px] sm:max-h-[680px] overflow-hidden">
        <div
          className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5 sm:space-y-4"
          aria-live="polite"
          aria-label={copy.a11y.conversation}
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-3 sm:py-6 space-y-3.5 sm:space-y-4">
              <EmptyStateIllustration kind="chat-welcome" className="w-32 h-24 sm:w-36 sm:h-28" />
              <div className="max-w-md space-y-1.5">
                <p className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {copy.chat.emptyHint}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {copy.chat.doctorNote}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
                {copy.chat.suggestions.map((suggestion) => (
                  <motion.button
                    key={suggestion}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSend(suggestion)}
                    className="min-h-[44px] sm:min-h-[48px] text-left cb-card-sub hover:border-emerald-400/55 px-3.5 py-2.5 sm:p-3.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200 transition-all"
                  >
                    {suggestion}
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-400 text-slate-950 shadow-sm mb-0.5"
                    >
                      <CleanBreathLogoMark className="h-4.5 w-4.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[84%] sm:max-w-[76%] rounded-3xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'rounded-br-lg bg-gradient-to-br from-slate-900 to-slate-800 text-white dark:from-emerald-400 dark:via-teal-400 dark:to-sky-400 dark:text-slate-950 font-medium shadow-md'
                        : 'rounded-bl-lg cb-glass text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                </motion.div>
              );
            })
          )}

          {/* Animated Typing Dots Bubble */}
          {sending && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-end gap-2.5 justify-start"
              aria-busy="true"
              aria-label={copy.a11y.typingIndicator}
            >
              <div
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-400 text-slate-950 shadow-sm"
              >
                <CleanBreathLogoMark className="h-4.5 w-4.5" />
              </div>
              <div className="cb-glass rounded-3xl rounded-bl-lg px-4 py-3.5 space-y-2.5 max-w-[75%]">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1" aria-hidden="true">
                    <span className="cb-typing-dot h-2 w-2 rounded-full bg-emerald-400" />
                    <span
                      className="cb-typing-dot h-2 w-2 rounded-full bg-sky-400"
                      style={{ animationDelay: '0.18s' }}
                    />
                    <span
                      className="cb-typing-dot h-2 w-2 rounded-full bg-violet-400"
                      style={{ animationDelay: '0.36s' }}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {language === 'hi' ? 'CleanBreath लिख रहा है…' : 'CleanBreath is typing…'}
                  </span>
                </div>
                <div className="space-y-1.5 w-44 sm:w-56">
                  <div className="cb-shimmer h-2.5 w-full rounded-full" />
                  <div className="cb-shimmer h-2.5 w-3/4 rounded-full" />
                </div>
              </div>
            </motion.div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-500/12 border border-rose-400/40 px-4 py-3 text-xs sm:text-sm text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
              {failedQuestion && (
                <button
                  type="button"
                  onClick={() => handleSend(failedQuestion, true)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-rose-600 text-white hover:bg-rose-500 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.controls.retry}</span>
                </button>
              )}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Suggested Prompt Chips + Floating Rounded Input Bar */}
        <div className="p-3 sm:p-4 border-t cb-divider space-y-2.5 bg-white/40 dark:bg-slate-950/30 backdrop-blur-md">
          <div className="flex items-center gap-2 overflow-x-auto cb-no-scrollbar pb-0.5">
            {quickChips.map((chip) => (
              <motion.button
                key={chip}
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={sending}
                onClick={() => handleSend(chip)}
                className="shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-full cb-glass-subtle hover:border-emerald-400/55 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                {chip}
              </motion.button>
            ))}
          </div>

          {micNote && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 px-2">{micNote}</p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="cb-glass rounded-full p-1.5 flex items-center gap-1.5 sm:gap-2"
          >
            <label htmlFor="chat-question-input" className="sr-only">
              {copy.chat.placeholder}
            </label>
            <input
              ref={inputRef}
              id="chat-question-input"
              type="text"
              maxLength={1000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={copy.chat.placeholder}
              disabled={sending}
              className="flex-1 min-h-[44px] pl-4 pr-2 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
            />
            {input.length >= 800 && (
              <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
                {input.length}/1000
              </span>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={handleVoiceToggle}
              aria-label={
                listening
                  ? language === 'hi'
                    ? 'सुनना बंद करें'
                    : 'Stop voice input'
                  : language === 'hi'
                    ? 'बोलकर पूछें'
                    : 'Voice input'
              }
              aria-pressed={listening}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors shrink-0 ${
                listening
                  ? 'bg-rose-500 text-white animate-pulse motion-reduce:animate-none'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10'
              }`}
            >
              {listening ? (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}
            </motion.button>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.94 }}
              disabled={sending || !input.trim()}
              aria-label={copy.chat.send}
              className="min-h-[44px] px-4 sm:px-5 rounded-full bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 disabled:opacity-40 text-sm font-bold inline-flex items-center gap-2 transition-opacity whitespace-nowrap shrink-0 shadow-sm"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.chat.send}</span>
            </motion.button>
          </form>
        </div>
      </div>
    </div>
  );
}
