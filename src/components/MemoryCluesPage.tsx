import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Loader2, MapPin } from 'lucide-react';
import { LanguageCode, MemoryCluesResult, PrefillLostDraft } from '../types/mineagain';
import { Translations } from '../i18n/translations';
import { generateMemoryClues } from '../services/aiService';
import { buildDemoMemoryClues } from '../utils/matching';

interface MemoryCluesPageProps {
  language: LanguageCode;
  t: Translations;
  onPrefillLostReport: (draft: PrefillLostDraft) => void;
}

export const MemoryCluesPage: React.FC<MemoryCluesPageProps> = ({
  language,
  t,
  onPrefillLostReport,
}) => {
  const [itemName, setItemName] = useState('');
  const [lastSeenWhere, setLastSeenWhere] = useState('');
  const [placesVisited, setPlacesVisited] = useState('');
  const [lastUsedWhen, setLastUsedWhen] = useState('');
  const [wasTravelling, setWasTravelling] = useState('');
  const [activityAtTime, setActivityAtTime] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfigured, setUnconfigured] = useState(false);
  const [mode, setMode] = useState<'gemini' | 'demo' | null>(null);
  const [result, setResult] = useState<MemoryCluesResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnconfigured(false);

    if (!itemName.trim() || !lastSeenWhere.trim()) {
      setError('Please enter the item name and where you last saw it.');
      return;
    }

    setLoading(true);
    const res = await generateMemoryClues({
      itemName,
      lastSeenWhere,
      placesVisited,
      lastUsedWhen,
      wasTravelling,
      activityAtTime,
      language,
    });
    setLoading(false);

    if (res.mode === 'gemini' && res.clues) {
      setMode('gemini');
      setResult(res.clues);
    } else if (res.mode === 'unconfigured') {
      setUnconfigured(true);
      setError(res.error || 'Gemini AI is not configured on the server.');
    } else {
      setError(res.error || 'Unable to generate Memory Clues right now.');
    }
  };

  const handleUseDemoClues = () => {
    setError(null);
    setUnconfigured(false);
    setMode('demo');
    setResult(
      buildDemoMemoryClues({
        itemName,
        lastSeenWhere,
        placesVisited,
        lastUsedWhen,
        wasTravelling,
        activityAtTime,
      })
    );
  };

  const inputCls =
    'w-full h-11 px-4 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/60 placeholder:text-[#858095] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]';

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-bold text-[#9652D4]">
          Memory Clues · Step-by-Step Recall Detective
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight">
          {t.memoryClues.title}
        </h1>
        <p className="text-sm text-[#6E6882] max-w-2xl leading-relaxed">
          {t.memoryClues.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive 5-Question Card */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 candy-card rounded-[26px] p-6 space-y-4"
        >
          {error && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] space-y-2.5"
            >
              <p className="text-xs font-semibold text-[#C23B9B]">{error}</p>
              {unconfigured && (
                <button
                  type="button"
                  onClick={handleUseDemoClues}
                  className="h-8 px-3.5 rounded-full bg-[#29243D] text-white text-xs font-semibold"
                >
                  Use Demo Clues Mode (Non-AI Fallback)
                </button>
              )}
            </div>
          )}

          <div>
            <label htmlFor="mc-item" className="block text-xs font-semibold text-[#29243D] mb-1.5">
              What item went missing? <span className="text-[#C23B9B]">*</span>
            </label>
            <input
              id="mc-item"
              type="text"
              maxLength={120}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Tortoiseshell prescription glasses in navy case"
              className={inputCls}
              required
            />
          </div>

          <div>
            <label htmlFor="mc-q1" className="block text-xs font-semibold text-[#29243D] mb-1.5">
              1. {t.memoryClues.q1} <span className="text-[#C23B9B]">*</span>
            </label>
            <input
              id="mc-q1"
              type="text"
              maxLength={300}
              value={lastSeenWhere}
              onChange={(e) => setLastSeenWhere(e.target.value)}
              placeholder="e.g., On the cafe counter while paying for coffee"
              className={inputCls}
              required
            />
          </div>

          <div>
            <label htmlFor="mc-q2" className="block text-xs font-semibold text-[#29243D] mb-1.5">
              2. {t.memoryClues.q2}
            </label>
            <input
              id="mc-q2"
              type="text"
              maxLength={500}
              value={placesVisited}
              onChange={(e) => setPlacesVisited(e.target.value)}
              placeholder="e.g., Pharmacy next door, Metro Station Gate B, Office lobby"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="mc-q-when" className="block text-xs font-semibold text-[#29243D] mb-1.5">
              3. When did you last use it?
            </label>
            <input
              id="mc-q-when"
              type="text"
              maxLength={200}
              value={lastUsedWhen}
              onChange={(e) => setLastUsedWhen(e.target.value)}
              placeholder="e.g., Today around 2:15 PM right after lunch"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="mc-q3" className="block text-xs font-semibold text-[#29243D] mb-1.5">
              4. {t.memoryClues.q3}
            </label>
            <input
              id="mc-q3"
              type="text"
              maxLength={200}
              value={wasTravelling}
              onChange={(e) => setWasTravelling(e.target.value)}
              placeholder="e.g., Took an auto-rickshaw to Hitech City metro, then Blue Line train"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="mc-q4" className="block text-xs font-semibold text-[#29243D] mb-1.5">
              5. {t.memoryClues.q4}
            </label>
            <textarea
              id="mc-q4"
              rows={3}
              maxLength={400}
              value={activityAtTime}
              onChange={(e) => setActivityAtTime(e.target.value)}
              placeholder="e.g., Answering a phone call while zipping my laptop sleeve"
              className="w-full p-4 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/60 placeholder:text-[#858095] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="candy-gradient-btn w-full h-12 rounded-full text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Mapping location clues…
              </>
            ) : (
              <>
                <Compass className="w-4 h-4" />
                {t.memoryClues.generate}
              </>
            )}
          </button>
        </form>

        {/* Clue Map Results Card */}
        <div className="lg:col-span-6">
          {!result ? (
            <div className="candy-card rounded-[26px] p-7 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#DCC5FA] to-[#A9D9F5] flex items-center justify-center text-[#29243D]">
                <Compass className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#29243D]">
                Your personalized clue map appears here
              </h2>
              <p className="text-sm text-[#6E6882] leading-relaxed">
                Most misplaced belongings slip out during micro-transitions: paying at a counter, switching bags, boarding transit, or standing up from a table. Answer the 5 questions to rank the likeliest places to check first.
              </p>
            </div>
          ) : (
            <div className="candy-card rounded-[26px] p-6 space-y-5">
              <div>
                <p className="text-xs font-bold text-[#9652D4]">
                  {mode === 'demo'
                    ? 'Demo Clues Mode (Heuristic Fallback — Not Live AI)'
                    : 'Gemini Memory Clues Analysis'}
                </p>
                <h2 className="font-display text-lg font-bold text-[#29243D] mt-0.5">
                  {result.summary}
                </h2>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#6E6882]">
                  Ranked Places to Check First
                </h3>
                {result.probableLocations.map((loc, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#29243D] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#EB65C5] shrink-0" />
                        {loc.place}
                      </p>
                      <span className="text-xs font-bold text-[#7C45C8] shrink-0">
                        {loc.likelihood}
                      </span>
                    </div>
                    <p className="text-xs text-[#6E6882] leading-relaxed">{loc.why}</p>
                    <p className="text-xs font-semibold text-[#29243D] pt-1">
                      Next step: {loc.actionToTake}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#6E6882]">
                  Quick Retracing Checklist
                </h3>
                <ul className="space-y-2">
                  {result.retracingSteps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#29243D]">
                      <CheckCircle2 className="w-4 h-4 text-[#9652D4] shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-[#DCC5FA]/40">
                <button
                  type="button"
                  onClick={() =>
                    onPrefillLostReport({
                      itemName,
                      location: result.suggestedReportLocation || lastSeenWhere,
                      description: result.suggestedReportNotes,
                    })
                  }
                  className="candy-gradient-btn w-full h-11 px-4 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  {t.memoryClues.useInReport}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
