import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Flag,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  ITEM_CATEGORIES,
  ItemCategory,
  ItemReport,
  RecoveryClaim,
  SmartMatchResult,
} from '../types/mineagain';
import { runGeminiSmartMatch } from '../services/aiService';
import { runDemoHeuristicSmartMatch } from '../utils/matching';
import { ItemPhoto } from './ItemPhoto';

interface DiscoverSmartMatchPageProps {
  reports: ItemReport[];
  claims: RecoveryClaim[];
  initialSearchQuery: string;
  initialCategoryFilter?: ItemCategory | 'All';
  selectedTargetForMatch: ItemReport | null;
  aiAvailable: boolean;
  onSelectTargetForMatch: (report: ItemReport | null) => void;
  onInspectReport: (report: ItemReport) => void;
  onFlagReport: (report: ItemReport) => void;
}

export const DiscoverSmartMatchPage: React.FC<DiscoverSmartMatchPageProps> = ({
  reports,
  claims,
  initialSearchQuery,
  initialCategoryFilter = 'All',
  selectedTargetForMatch,
  aiAvailable,
  onSelectTargetForMatch,
  onInspectReport,
  onFlagReport,
}) => {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | 'All'>(
    initialCategoryFilter
  );
  const [includeSampleDemo, setIncludeSampleDemo] = useState(true);

  const [matchingLoading, setMatchingLoading] = useState(false);
  const [matchMode, setMatchMode] = useState<'idle' | 'gemini' | 'demo' | 'unconfigured' | 'error'>('idle');
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchResults, setMatchResults] = useState<SmartMatchResult[]>([]);

  useEffect(() => {
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  useEffect(() => {
    setCategoryFilter(initialCategoryFilter);
  }, [initialCategoryFilter]);

  const activeReports = useMemo(() => {
    return reports.filter((r) => {
      if (r.moderationStatus === 'removed') return false;
      if (!includeSampleDemo && r.isDemo) return false;
      return true;
    });
  }, [reports, includeSampleDemo]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeReports.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.itemName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.color.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.identifyingFeatures.toLowerCase().includes(q)
      );
    });
  }, [activeReports, searchQuery, typeFilter, categoryFilter]);

  const targetReport = selectedTargetForMatch || activeReports[0] || null;

  const oppositeCandidates = useMemo(() => {
    if (!targetReport) return [];
    return activeReports.filter(
      (r) => r.id !== targetReport.id && r.type !== targetReport.type
    );
  }, [activeReports, targetReport]);

  const handleRunSmartMatch = async (target: ItemReport) => {
    onSelectTargetForMatch(target);
    const candidates = activeReports.filter(
      (r) => r.id !== target.id && r.type !== target.type
    );
    if (candidates.length === 0) {
      setMatchMode('gemini');
      setMatchResults([]);
      setMatchError(null);
      return;
    }

    setMatchingLoading(true);
    setMatchError(null);
    const res = await runGeminiSmartMatch(target, candidates);
    setMatchingLoading(false);

    if (res.mode === 'gemini') {
      setMatchMode('gemini');
      setMatchResults(res.matches);
    } else if (res.mode === 'unconfigured') {
      setMatchMode('unconfigured');
      setMatchResults([]);
      setMatchError(res.error || 'Gemini AI is not configured on the server.');
    } else {
      setMatchMode('error');
      setMatchResults([]);
      setMatchError(res.error || 'SmartMatch could not complete right now.');
    }
  };

  const handleActivateDemoMatch = () => {
    if (!targetReport) return;
    const demoResults = runDemoHeuristicSmartMatch(targetReport, oppositeCandidates);
    setMatchMode('demo');
    setMatchError(null);
    setMatchResults(demoResults);
  };

  useEffect(() => {
    if (selectedTargetForMatch && matchMode === 'idle') {
      handleRunSmartMatch(selectedTargetForMatch);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTargetForMatch?.id]);

  const reportById = useMemo(() => {
    const map = new Map<string, ItemReport>();
    for (const r of activeReports) map.set(r.id, r);
    return map;
  }, [activeReports]);

  const claimByReportId = useMemo(() => {
    const map = new Map<string, RecoveryClaim>();
    for (const c of claims) {
      if (!map.has(c.reportId)) map.set(c.reportId, c);
    }
    return map;
  }, [claims]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#9652D4]">
            AI SmartMatch · Multimodal Text & Image Comparison
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight mt-0.5">
            Discover Belongings & SmartMatch
          </h1>
          <p className="text-sm text-[#6E6882] mt-1 max-w-2xl">
            Compare any Lost or Found report across photos, colours, dates, and locations. Match scores show similarity—never confirmed ownership.
          </p>
        </div>
        <p className="text-xs text-[#6E6882] shrink-0">
          Engine:{' '}
          <span className="font-bold text-[#29243D]">
            {aiAvailable ? 'Gemini AI (Server-Side)' : 'Demo Mode Available'}
          </span>
        </p>
      </div>

      {/* SmartMatch Studio Card */}
      <section className="candy-card rounded-[26px] p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-8">
            <label
              htmlFor="smartmatch-select"
              className="block text-xs font-semibold text-[#29243D] mb-1.5"
            >
              Select a report to find possible matches for
            </label>
            <select
              id="smartmatch-select"
              value={targetReport?.id || ''}
              onChange={(e) => {
                const found = activeReports.find((r) => r.id === e.target.value) || null;
                onSelectTargetForMatch(found);
                setMatchMode('idle');
                setMatchResults([]);
                setMatchError(null);
              }}
              className="w-full h-11 px-4 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]"
            >
              {activeReports.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.type.toUpperCase()}] {r.itemName} — {r.location} ({r.eventDate})
                  {r.isDemo ? ' [Sample Demo]' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <button
              type="button"
              disabled={!targetReport || matchingLoading}
              onClick={() => targetReport && handleRunSmartMatch(targetReport)}
              className="candy-gradient-btn w-full h-11 px-5 rounded-full text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {matchingLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analysing…
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Run Gemini SmartMatch
                </>
              )}
            </button>
          </div>
        </div>

        {/* Unconfigured / Error Notice */}
        {(matchMode === 'unconfigured' || matchMode === 'error') && matchError && (
          <div className="p-4 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#C23B9B] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs sm:text-sm font-bold text-[#29243D]">
                  {matchMode === 'unconfigured'
                    ? 'Live Gemini AI is not configured on the server'
                    : 'SmartMatch encountered a temporary error'}
                </p>
                <p className="text-xs text-[#6E6882]">{matchError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleActivateDemoMatch}
              className="h-9 px-4 rounded-full bg-[#29243D] text-white text-xs font-semibold hover:bg-[#3A3454] whitespace-nowrap shrink-0"
            >
              Use Demo Matching Mode
            </button>
          </div>
        )}

        {/* SmartMatch Results */}
        {(matchMode === 'gemini' || matchMode === 'demo') && !matchingLoading && (
          <div className="space-y-4 pt-4 border-t border-[#DCC5FA]/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#29243D]">
                {matchResults.length > 0
                  ? `${matchResults.length} Possible Match${matchResults.length > 1 ? 'es' : ''} Found`
                  : 'No close opposite-type matches found yet'}
              </h2>
              <p className="text-[11px] font-medium text-[#6E6882]">
                {matchMode === 'demo'
                  ? 'Demo Matching Mode (Local Heuristic — Not Live AI)'
                  : 'Gemini Multimodal SmartMatch · Similarity ≠ Confirmed Ownership'}
              </p>
            </div>

            {matchResults.length === 0 ? (
              <p className="text-sm text-[#6E6882] py-2">
                No current {targetReport?.type === 'lost' ? 'Found' : 'Lost'} reports scored high enough to suggest a possible match.
              </p>
            ) : (
              <div className="space-y-4">
                {matchResults.map((match) => {
                  const candidate = reportById.get(match.candidateId);
                  if (!candidate) return null;
                  return (
                    <div
                      key={match.candidateId}
                      className="rounded-2xl p-4 sm:p-5 bg-[#FAF7FE] border border-[#DCC5FA]/55 grid grid-cols-1 md:grid-cols-12 gap-5 items-start"
                    >
                      <div className="md:col-span-4">
                        <div className="rounded-2xl overflow-hidden border border-white">
                          <ItemPhoto
                            src={candidate.imageUrl}
                            alt={candidate.itemName}
                            category={candidate.category}
                            className="w-full h-36"
                          />
                        </div>
                      </div>

                      <div className="md:col-span-8 space-y-2.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-medium text-[#6E6882]">
                              <span
                                className={
                                  candidate.type === 'found'
                                    ? 'text-[#7C45C8] font-bold'
                                    : 'text-[#C23B9B] font-bold'
                                }
                              >
                                {candidate.type === 'found' ? 'Found Item' : 'Lost Item'}
                              </span>{' '}
                              · {candidate.category} · {candidate.eventDate}
                              {candidate.isDemo ? ' · Sample Demo' : ''}
                            </p>
                            <h3 className="font-display text-base font-bold text-[#29243D] mt-0.5">
                              {candidate.itemName}
                            </h3>
                          </div>
                          <div className="text-right">
                            <p className="font-mono text-2xl font-bold text-[#9652D4] tabular-nums">
                              {match.matchPercentage}%
                            </p>
                            <p className="text-[11px] font-semibold text-[#29243D]">
                              {match.confidenceLabel}
                            </p>
                          </div>
                        </div>

                        {/* Match Percentage Progress Bar */}
                        <div className="w-full h-2 rounded-full bg-white overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#B77BEA] to-[#EB65C5]"
                            style={{ width: `${match.matchPercentage}%` }}
                          />
                        </div>

                        <p className="text-xs sm:text-sm text-[#29243D]/90 leading-relaxed">
                          {match.explanation}
                        </p>

                        {match.visualComparisonNote && (
                          <p className="text-xs text-[#6E6882]">
                            <strong className="text-[#29243D]">Visual comparison:</strong>{' '}
                            {match.visualComparisonNote}
                          </p>
                        )}

                        {match.reasons.length > 0 && (
                          <ul className="list-disc pl-5 text-xs text-[#6E6882] space-y-0.5">
                            {match.reasons.map((reason, idx) => (
                              <li key={idx}>{reason}</li>
                            ))}
                          </ul>
                        )}

                        <p className="text-xs font-semibold text-[#C23B9B]">
                          Note: {match.cautionNote}
                        </p>

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
                          {(() => {
                            const existingClaim = claimByReportId.get(candidate.id);
                            const statusLabel = existingClaim
                              ? `Recovery: ${existingClaim.status.replace('_', ' ')}`
                              : candidate.status === 'recovered'
                              ? 'Status: Recovered'
                              : `Match status: ${match.confidenceLabel} (Unverified)`;
                            return (
                              <span className="text-[11px] font-semibold text-[#7C45C8] capitalize">
                                {statusLabel}
                              </span>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={() => onInspectReport(candidate)}
                            className="candy-gradient-btn h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Request Recovery (Private Verification)
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Filter & Search Bar */}
      <section className="space-y-4">
        <div className="candy-card rounded-[24px] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F4ECFE] rounded-full w-fit">
            {(
              [
                { key: 'all', label: 'All Reports' },
                { key: 'lost', label: 'Lost' },
                { key: 'found', label: 'Found' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                  typeFilter === tab.key
                    ? 'bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white shadow-xs'
                    : 'text-[#6E6882] hover:text-[#29243D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center bg-[#FAF7FE] border border-[#DCC5FA]/60 rounded-full px-3.5 h-10 flex-1 sm:flex-initial sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#858095] mr-2 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search keyword, area…"
                aria-label="Filter reports"
                className="w-full text-xs sm:text-sm text-[#29243D] bg-transparent focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ItemCategory | 'All')}
              className="h-10 px-3.5 rounded-full border border-[#DCC5FA]/60 bg-[#FAF7FE] text-xs font-semibold text-[#29243D]"
            >
              <option value="All">All Categories</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs text-[#6E6882] cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={includeSampleDemo}
                onChange={(e) => setIncludeSampleDemo(e.target.checked)}
                className="rounded accent-[#B77BEA]"
              />
              Sample Demo
            </label>
          </div>
        </div>

        {/* Item Grid */}
        {filteredReports.length === 0 ? (
          <div className="candy-card rounded-[24px] p-10 text-center space-y-2">
            <p className="font-display text-lg font-bold text-[#29243D]">
              No matching reports found
            </p>
            <p className="text-sm text-[#6E6882]">
              Clear your filters or enable Sample Demo items to explore SmartMatch.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredReports.map((report) => (
              <article
                key={report.id}
                className="candy-card rounded-[24px] overflow-hidden flex flex-col justify-between hover:-translate-y-0.5 hover:border-[#B77BEA]/55 transition-all"
              >
                <div>
                  <div className="p-3 pb-0">
                    <div className="rounded-[18px] overflow-hidden">
                      <ItemPhoto
                        src={report.imageUrl}
                        alt={report.itemName}
                        category={report.category}
                        className="w-full h-44"
                      />
                    </div>
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-[#6E6882]">
                      <span
                        className={
                          report.type === 'lost'
                            ? 'text-[#C23B9B] font-bold'
                            : 'text-[#7C45C8] font-bold'
                        }
                      >
                        {report.type === 'lost' ? 'Lost Item' : 'Found Item'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{report.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{report.eventDate}</span>
                      {report.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Sample Demo</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#29243D]">
                      {report.itemName}
                    </h3>
                    <p className="text-xs text-[#6E6882] line-clamp-2 leading-relaxed">
                      {report.description}
                    </p>
                    <p className="text-[11px] text-[#6E6882]">
                      <span className="font-semibold text-[#29243D]">{report.location}</span> ·{' '}
                      {report.color}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-[#DCC5FA]/35 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectReport(report)}
                    className="text-xs font-semibold text-[#29243D] hover:text-[#9652D4]"
                  >
                    Details & Verify
                  </button>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleRunSmartMatch(report)}
                      className="text-xs font-semibold text-[#9652D4] hover:text-[#EB65C5]"
                    >
                      SmartMatch →
                    </button>
                    {!report.isDemo && (
                      <button
                        type="button"
                        onClick={() => onFlagReport(report)}
                        aria-label={`Flag ${report.itemName} for moderation`}
                        title="Flag suspicious or duplicate report"
                        className="text-[#858095] hover:text-[#C23B9B] p-1"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
