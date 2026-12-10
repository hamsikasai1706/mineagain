import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Compass,
  FileSearch,
  Loader2,
  MapPinOff,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { AssistantMessage, LanguageCode, NavPage } from '../types/mineagain';
import { sendAssistantMessage } from '../services/aiService';
import { buildFallbackAssistantReply } from '../utils/matching';

interface AiAssistantPageProps {
  language: LanguageCode;
  aiAvailable: boolean;
  onNavigate: (page: NavPage) => void;
}

const SUGGESTED_PROMPTS = [
  'What details should I include in a Lost report without risking false claims?',
  'I found a wallet with ID cards — what should I keep private?',
  'How do I search for possible matches and request recovery?',
  'Help me use Memory Clues to retrace where I lost my headphones.',
];

const INITIAL_WELCOME_MESSAGE: AssistantMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hi there! I am your MineAgain Detective Assistant. Ask me how to report lost or found belongings, organize item descriptions, review possible matches, use Memory Clues, or verify ownership privately and safely.',
  timestampIso: new Date().toISOString(),
};

interface AssistantErrorState {
  message: string;
  code?: string;
  retryable: boolean;
}

export const AiAssistantPage: React.FC<AiAssistantPageProps> = ({
  language,
  aiAvailable,
  onNavigate,
}) => {
  const [messages, setMessages] = useState<AssistantMessage[]>([
    INITIAL_WELCOME_MESSAGE,
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorState, setErrorState] = useState<AssistantErrorState | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [lastHistoryBeforeFail, setLastHistoryBeforeFail] = useState<AssistantMessage[]>([]);
  const [fallbackModeEnabled, setFallbackModeEnabled] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending, errorState]);

  const requestGeminiReply = async (
    promptText: string,
    priorHistory: AssistantMessage[]
  ) => {
    setSending(true);
    setErrorState(null);

    const res = await sendAssistantMessage({
      message: promptText,
      language,
      history: priorHistory,
    });

    setSending(false);

    if (res.mode === 'gemini' && res.reply) {
      setLastFailedPrompt(null);
      setLastHistoryBeforeFail([]);
      setFallbackModeEnabled(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant_${Date.now()}`,
          role: 'assistant',
          content: res.reply!,
          timestampIso: new Date().toISOString(),
          isFallback: false,
          model: res.model,
        },
      ]);
      return;
    }

    setLastFailedPrompt(promptText);
    setLastHistoryBeforeFail(priorHistory);
    setErrorState({
      message:
        res.error ||
        'MineAgain Detective Assistant could not respond right now. Please click Retry.',
      code: res.code,
      retryable: res.retryable !== false,
    });
  };

  const handleSend = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    const priorHistory = messages;
    const userMsg: AssistantMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content,
      timestampIso: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setErrorState(null);
    setLastFailedPrompt(null);

    // Guided Fallback only runs if the user explicitly opted into it when live Gemini is unavailable
    if (fallbackModeEnabled && !aiAvailable) {
      setMessages((prev) => [
        ...prev,
        {
          id: `fallback_${Date.now()}`,
          role: 'assistant',
          content: buildFallbackAssistantReply(content),
          timestampIso: new Date().toISOString(),
          isFallback: true,
        },
      ]);
      return;
    }

    await requestGeminiReply(content, priorHistory);
  };

  const handleRetry = async () => {
    if (!lastFailedPrompt || sending) return;
    await requestGeminiReply(lastFailedPrompt, lastHistoryBeforeFail);
  };

  const handleActivateFallback = () => {
    setFallbackModeEnabled(true);
    setErrorState(null);
    if (lastFailedPrompt) {
      const prompt = lastFailedPrompt;
      setLastFailedPrompt(null);
      setLastHistoryBeforeFail([]);
      setMessages((prev) => [
        ...prev,
        {
          id: `fallback_${Date.now()}`,
          role: 'assistant',
          content: buildFallbackAssistantReply(prompt),
          timestampIso: new Date().toISOString(),
          isFallback: true,
        },
      ]);
    }
  };

  const handleResetChat = () => {
    if (sending) return;
    setMessages([
      {
        ...INITIAL_WELCOME_MESSAGE,
        timestampIso: new Date().toISOString(),
      },
    ]);
    setErrorState(null);
    setLastFailedPrompt(null);
    setLastHistoryBeforeFail([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSend();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sending && input.trim()) {
        handleSend();
      }
    }
  };

  const hasConversationTurns = messages.length > 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#9652D4]">
            MineAgain Detective Assistant ·{' '}
            {aiAvailable
              ? 'Live Gemini AI'
              : fallbackModeEnabled
              ? 'Guided Fallback (Non-AI)'
              : 'Fallback Guide Available'}{' '}
            · {language === 'te' ? 'తెలుగు' : language === 'hi' ? 'हिन्दी' : 'English'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight mt-0.5">
            Reporting & Recovery Guide
          </h1>
          <p className="text-sm text-[#6E6882] mt-1">
            Friendly step-by-step guidance for filing reports, finding matches, Memory Clues, and private verification.
          </p>
        </div>

        {hasConversationTurns && (
          <button
            type="button"
            onClick={handleResetChat}
            disabled={sending}
            className="h-9 px-3.5 rounded-full bg-white border border-[#DCC5FA]/80 text-xs font-semibold text-[#6E6882] hover:text-[#29243D] hover:bg-[#FAF7FE] inline-flex items-center gap-1.5 self-start sm:self-auto disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Chat
          </button>
        )}
      </div>

      {/* Quick Action Shortcuts */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onNavigate('report-lost')}
          className="h-9 px-3.5 rounded-full bg-white border border-[#F5A9D6]/70 text-xs font-semibold text-[#29243D] hover:bg-[#FDF4FA] inline-flex items-center gap-1.5"
        >
          <MapPinOff className="w-3.5 h-3.5 text-[#EB65C5]" />
          Report Lost
        </button>
        <button
          type="button"
          onClick={() => onNavigate('report-found')}
          className="h-9 px-3.5 rounded-full bg-white border border-[#A9D9F5]/80 text-xs font-semibold text-[#29243D] hover:bg-[#EFF8FE] inline-flex items-center gap-1.5"
        >
          <PackageCheck className="w-3.5 h-3.5 text-[#7C45C8]" />
          Report Found
        </button>
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          className="h-9 px-3.5 rounded-full bg-white border border-[#DCC5FA]/80 text-xs font-semibold text-[#29243D] hover:bg-[#FAF7FE] inline-flex items-center gap-1.5"
        >
          <FileSearch className="w-3.5 h-3.5 text-[#9652D4]" />
          Search Matches
        </button>
        <button
          type="button"
          onClick={() => onNavigate('memory-clues')}
          className="h-9 px-3.5 rounded-full bg-white border border-[#DCC5FA]/80 text-xs font-semibold text-[#29243D] hover:bg-[#FAF7FE] inline-flex items-center gap-1.5"
        >
          <Compass className="w-3.5 h-3.5 text-[#9652D4]" />
          Memory Clues
        </button>
      </div>

      {!aiAvailable && (
        <div className="p-4 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-medium text-[#C23B9B]">
            {fallbackModeEnabled
              ? 'Guided Fallback Mode active (Offline Non-AI Guide). Replies below come from built-in safety checklists, not live Gemini AI.'
              : 'Live server-side Gemini AI is not configured (GEMINI_API_KEY missing). You can switch to clearly labelled Guided Fallback Mode.'}
          </p>
          {!fallbackModeEnabled && (
            <button
              type="button"
              onClick={handleActivateFallback}
              className="h-8 px-3.5 rounded-full bg-[#29243D] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Enable Guided Fallback
            </button>
          )}
        </div>
      )}

      {/* Friendly Chat Card with Pastel Message Bubbles */}
      <div className="candy-card rounded-[28px] overflow-hidden flex flex-col min-h-[480px]">
        <div className="flex-1 p-5 sm:p-6 space-y-4 overflow-y-auto max-h-[500px]">
          {messages.map((msg) => {
            const isFallbackMsg = msg.role === 'assistant' && Boolean(msg.isFallback);
            const isWelcomeMsg = msg.id === 'welcome';

            return (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[84%] rounded-[22px] px-4 py-3.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white rounded-br-md shadow-sm'
                      : isFallbackMsg
                      ? 'bg-[#FFF8F2] text-[#29243D] border border-amber-300/80 rounded-bl-md'
                      : 'bg-gradient-to-br from-[#F4ECFE] via-[#FAF7FE] to-[#EFF8FE] text-[#29243D] border border-[#DCC5FA]/50 rounded-bl-md'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <p
                        className={`text-[11px] font-bold flex items-center gap-1 ${
                          isFallbackMsg ? 'text-amber-700' : 'text-[#9652D4]'
                        }`}
                      >
                        {isFallbackMsg ? (
                          <BookOpen className="w-3 h-3" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        {isFallbackMsg
                          ? 'Guided Fallback · Offline Guide (Not Live AI)'
                          : isWelcomeMsg
                          ? 'MineAgain Detective Assistant'
                          : 'MineAgain Detective Assistant · Live Gemini'}
                      </p>
                    </div>
                  )}
                  {msg.content}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex justify-start" aria-live="polite">
              <div className="bg-[#FAF7FE] border border-[#DCC5FA]/60 rounded-2xl px-4 py-3 text-xs font-medium text-[#6E6882] flex items-center gap-2.5 shadow-xs">
                <Loader2 className="w-4 h-4 animate-spin text-[#B77BEA]" />
                <span>MineAgain Detective Assistant is replying…</span>
              </div>
            </div>
          )}

          {errorState && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] flex flex-col gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#C23B9B] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#9C2A7A]">
                    {errorState.code === 'AI_UNCONFIGURED'
                      ? 'Gemini API Key Missing'
                      : errorState.code === 'AI_KEY_INVALID'
                      ? 'Gemini API Key Invalid'
                      : errorState.code === 'AI_QUOTA_EXCEEDED'
                      ? 'Gemini Rate Limit / Quota Reached'
                      : errorState.code === 'NETWORK_ERROR' || errorState.code === 'AI_NETWORK_ERROR'
                      ? 'Connection Problem'
                      : 'Live Gemini Assistant Temporarily Unavailable'}
                  </p>
                  <p className="text-xs font-medium text-[#7A3566]">
                    {errorState.message}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    disabled={sending}
                    className="candy-gradient-btn h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry with Gemini
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleActivateFallback}
                  disabled={sending}
                  className="h-8 px-3.5 rounded-full bg-white border border-[#DCC5FA] text-[#29243D] hover:bg-[#FAF7FE] text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  Use Guided Fallback (Non-AI)
                </button>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Pastel Suggested Prompts */}
        <div className="px-5 py-3 border-t border-[#DCC5FA]/35 bg-[#FAF7FE]/70 flex flex-wrap gap-2">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSend(prompt)}
              disabled={sending}
              className="text-left text-xs font-medium text-[#29243D] bg-white border border-[#DCC5FA]/60 rounded-full px-3.5 py-1.5 hover:border-[#B77BEA] hover:bg-[#FDF4FA] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Row */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#DCC5FA]/40 bg-white flex items-center gap-2.5"
        >
          <input
            type="text"
            maxLength={1500}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            placeholder="Ask how to report an item, verify ownership, or stay safe…"
            aria-label="Message MineAgain Detective Assistant"
            className="flex-1 h-11 px-4 rounded-full border border-[#DCC5FA]/70 bg-[#FAF7FE]/70 text-sm text-[#29243D] placeholder:text-[#858095] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="candy-gradient-btn h-11 px-5 rounded-full text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {sending ? 'Sending…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
};
