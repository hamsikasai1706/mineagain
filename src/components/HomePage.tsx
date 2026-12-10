import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Clock,
  Compass,
  CreditCard,
  Glasses,
  KeyRound,
  MapPinOff,
  PackageCheck,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Watch,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ItemCategory,
  ItemReport,
  NavPage,
  RecoveryClaim,
} from '../types/mineagain';
import { Translations } from '../i18n/translations';
import { HERO_IMAGE_PATH } from '../data/sampleData';
import { runDemoHeuristicSmartMatch } from '../utils/matching';
import { ItemPhoto } from './ItemPhoto';

interface HomePageProps {
  user: User | null;
  reports: ItemReport[];
  liveReports: ItemReport[];
  claims: RecoveryClaim[];
  aiAvailable: boolean;
  onNavigate: (page: NavPage) => void;
  onSearchSubmit: (query: string) => void;
  onSelectCategory: (category: ItemCategory) => void;
  onInspectReport: (report: ItemReport) => void;
  onRunSmartMatchFor: (report: ItemReport) => void;
  t: Translations;
}

const QUICK_CATEGORIES: {
  category: ItemCategory;
  label: string;
  bg: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { category: 'Electronics', label: 'Electronics', bg: 'bg-[#F5A9D6]/35', icon: Smartphone },
  { category: 'Wallet & Cards', label: 'Wallets', bg: 'bg-[#DCC5FA]/45', icon: CreditCard },
  { category: 'Keys', label: 'Keys', bg: 'bg-[#A9D9F5]/45', icon: KeyRound },
  { category: 'Bags & Luggage', label: 'Bags', bg: 'bg-[#F5A9D6]/30', icon: Briefcase },
  { category: 'Jewelry & Watches', label: 'Watches', bg: 'bg-[#DCC5FA]/40', icon: Watch },
  { category: 'Eyewear', label: 'Eyewear', bg: 'bg-[#A9D9F5]/40', icon: Glasses },
];

export const HomePage: React.FC<HomePageProps> = ({
  user,
  reports,
  liveReports,
  claims,
  aiAvailable,
  onNavigate,
  onSearchSubmit,
  onSelectCategory,
  onInspectReport,
  onRunSmartMatchFor,
  t,
}) => {
  const [searchInput, setSearchInput] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchInput.trim());
  };

  const firstName = user?.displayName?.split(' ')[0];

  // Compute suggested matches: prioritize live Firestore pairs first, then fall back to combined list with clear Sample Demo label
  const suggestedMatches = useMemo(() => {
    const active = reports.filter((r) => r.moderationStatus !== 'removed');
    const lostItems = active.filter((r) => r.type === 'lost');
    const foundItems = active.filter((r) => r.type === 'found');
    const pairs: {
      source: ItemReport;
      candidate: ItemReport;
      percentage: number;
      reason: string;
    }[] = [];

    for (const lost of lostItems.slice(0, 6)) {
      const results = runDemoHeuristicSmartMatch(lost, foundItems);
      if (results[0]) {
        const cand = foundItems.find((f) => f.id === results[0].candidateId);
        if (cand) {
          pairs.push({
            source: lost,
            candidate: cand,
            percentage: results[0].matchPercentage,
            reason: results[0].reasons[0] || 'Category, colour, and timeline overlap',
          });
        }
      }
    }
    return pairs.slice(0, 3);
  }, [reports]);

  // Build genuine Recent Activity feed from real stored reports and claims
  const recentActivity = useMemo(() => {
    type ActivityItem = {
      id: string;
      kind: 'report' | 'claim';
      title: string;
      subtitle: string;
      timestampIso: string;
      actionLabel: string;
      onAction: () => void;
    };

    const items: ActivityItem[] = [];

    for (const c of claims.slice(0, 4)) {
      items.push({
        id: `claim_${c.id}`,
        kind: 'claim',
        title: c.reportTitle,
        subtitle: `Recovery status: ${t.statuses[c.status]}`,
        timestampIso: c.updatedAtIso,
        actionLabel: 'View timeline →',
        onAction: () => onNavigate('my-reports'),
      });
    }

    for (const r of liveReports.slice(0, 4)) {
      items.push({
        id: `report_${r.id}`,
        kind: 'report',
        title: `${r.type === 'lost' ? 'Lost' : 'Found'}: ${r.itemName}`,
        subtitle: `${r.category} · ${r.location} · Status: ${r.status}`,
        timestampIso: r.updatedAtIso || r.createdAtIso,
        actionLabel: 'Inspect →',
        onAction: () => onInspectReport(r),
      });
    }

    return items
      .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso))
      .slice(0, 5);
  }, [claims, liveReports, onInspectReport, onNavigate, t.statuses]);

  const recentReports = reports
    .filter((r) => r.moderationStatus !== 'removed')
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Greeting Header & Floating Search Bar */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#9652D4] tracking-tight">
              {t.tagline}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight mt-0.5">
              {firstName ? `Welcome back, ${firstName}` : t.hero.heading}
            </h1>
            <p className="text-sm text-[#6E6882] mt-1 max-w-xl">
              {firstName
                ? 'Track your lost and found reports, review SmartMatch suggestions, and verify recoveries privately.'
                : 'Report lost or found belongings, scan matches with Gemini SmartMatch, and verify ownership privately.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('how-it-works')}
            className="text-xs font-semibold text-[#6E6882] hover:text-[#29243D] transition-colors whitespace-nowrap self-start sm:self-end"
          >
            How verification works →
          </button>
        </div>

        {/* Floating Search Bar */}
        <form
          onSubmit={handleSearch}
          role="search"
          aria-label="Search lost and found belongings"
          className="candy-card rounded-full p-2 pl-5 flex items-center gap-3 focus-within:ring-2 focus-within:ring-[#B77BEA]"
        >
          <Search className="w-4 h-4 text-[#858095] shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t.hero.searchPlaceholder}
            className="flex-1 h-9 text-sm text-[#29243D] placeholder:text-[#858095] bg-transparent focus:outline-none min-w-0"
          />
          <button
            type="submit"
            className="candy-gradient-btn h-10 px-5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
          >
            {t.hero.searchButton}
          </button>
        </form>
      </section>

      {/* Quick Action Categories */}
      <section aria-label="Quick category filters" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-[#29243D]">
            Quick Categories
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="text-xs font-semibold text-[#9652D4] hover:text-[#EB65C5] transition-colors"
          >
            View all
          </button>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {QUICK_CATEGORIES.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.category}
                type="button"
                onClick={() => onSelectCategory(item.category)}
                className="candy-card rounded-2xl p-3 flex flex-col items-center gap-2 hover:-translate-y-0.5 hover:border-[#B77BEA]/60 transition-all group"
              >
                <div
                  className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center text-[#29243D] group-hover:scale-105 transition-transform`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-[#29243D] truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Report Lost & Report Found Prominent Action Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('report-lost')}
          className="candy-card rounded-[24px] p-5 text-left hover:-translate-y-0.5 hover:border-[#EB65C5]/60 transition-all group flex items-start gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F5A9D6] to-[#EB65C5] text-white flex items-center justify-center shrink-0 shadow-sm">
            <MapPinOff className="w-5 h-5" />
          </div>
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#29243D]">
                {t.hero.ctaLost}
              </h2>
              <ArrowRight className="w-4 h-4 text-[#EB65C5] group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>
            <p className="text-xs text-[#6E6882] leading-relaxed">
              Log visible details & photo to trigger Gemini SmartMatch while keeping contact info private.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('report-found')}
          className="candy-card rounded-[24px] p-5 text-left hover:-translate-y-0.5 hover:border-[#B77BEA]/60 transition-all group flex items-start gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#A9D9F5] to-[#B77BEA] text-white flex items-center justify-center shrink-0 shadow-sm">
            <PackageCheck className="w-5 h-5" />
          </div>
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#29243D]">
                {t.hero.ctaFound}
              </h2>
              <ArrowRight className="w-4 h-4 text-[#B77BEA] group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>
            <p className="text-xs text-[#6E6882] leading-relaxed">
              Post a found item safely with private ownership questions so only the rightful owner claims it.
            </p>
          </div>
        </button>
      </section>

      {/* AI SmartMatch Spotlight & Suggested Matches */}
      <section className="candy-card rounded-[26px] p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 space-y-3">
            <p className="text-xs font-semibold text-[#9652D4]">
              AI SmartMatch · {aiAvailable ? 'Gemini Multimodal Ready' : 'Fallback Mode Available'}
            </p>
            <h2 className="font-display text-xl font-bold text-[#29243D] leading-snug">
              Visual & contextual matching across every lost and found report
            </h2>
            <p className="text-xs sm:text-sm text-[#6E6882] leading-relaxed">
              Compare photos, colours, dates, and neighbourhoods to surface possible matches with transparent reasons—never false certainty.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('discover')}
                className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold inline-flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Open SmartMatch Studio
              </button>
              <button
                type="button"
                onClick={() => onNavigate('memory-clues')}
                className="h-10 px-4 rounded-full bg-[#F4ECFE] text-[#29243D] text-xs font-semibold hover:bg-[#DCC5FA]/50 transition-colors inline-flex items-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5 text-[#9652D4]" />
                Try Memory Clues
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border border-[#DCC5FA]/50 h-44 sm:h-48">
              <img
                src={HERO_IMAGE_PATH}
                alt="Personal belongings including wireless headphones, eyeglasses, navy leather pouch, and keys on a sunlit table"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#29243D]/75 via-[#29243D]/15 to-transparent"
                aria-hidden="true"
              />
              <p className="absolute bottom-3 left-3 right-3 text-[11px] font-medium text-white/95">
                {liveReports.length} stored Firestore report{liveReports.length === 1 ? '' : 's'} · Private verification sealed
              </p>
            </div>
          </div>
        </div>

        {/* Suggested Matches Preview */}
        {suggestedMatches.length > 0 && (
          <div className="pt-4 border-t border-[#DCC5FA]/40 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#29243D]">
                Suggested Matches
              </h3>
              <span className="text-[11px] text-[#6E6882]">
                Local similarity preview · Click Analyse for Gemini multimodal comparison
              </span>
            </div>

            <div className="space-y-2.5">
              {suggestedMatches.map(({ source, candidate, percentage, reason }) => (
                <div
                  key={`${source.id}-${candidate.id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/40 hover:border-[#B77BEA]/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-xl overflow-hidden border border-white shrink-0">
                      <ItemPhoto
                        src={candidate.imageUrl}
                        alt={candidate.itemName}
                        category={candidate.category}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#6E6882]">
                        Possible match for <span className="font-semibold text-[#29243D]">{source.itemName}</span>
                        {candidate.isDemo ? ' · Sample Demo' : ''}
                      </p>
                      <p className="text-sm font-bold text-[#29243D] truncate">
                        {candidate.itemName}
                      </p>
                      <p className="text-[11px] text-[#6E6882] truncate">
                        {reason} · {candidate.location}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="font-mono text-base font-bold text-[#9652D4] tabular-nums">
                        {percentage}%
                      </p>
                      <p className="text-[10px] font-medium text-[#6E6882]">
                        Preview score
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRunSmartMatchFor(source)}
                      className="h-9 px-3.5 rounded-full bg-white border border-[#DCC5FA] text-xs font-semibold text-[#29243D] hover:bg-gradient-to-r hover:from-[#B77BEA] hover:to-[#EB65C5] hover:text-white hover:border-transparent transition-all whitespace-nowrap"
                    >
                      Analyse
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Recently Reported Lost & Found Items */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#29243D]">
              {t.sections.recentTitle}
            </h2>
            <p className="text-xs text-[#6E6882] mt-0.5">
              {liveReports.length > 0
                ? `${liveReports.length} live stored report${liveReports.length === 1 ? '' : 's'} shown first, followed by clearly labelled Sample Demo listings.`
                : 'Showing clearly labelled Sample Demo listings until live reports are submitted.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="text-xs font-semibold text-[#9652D4] hover:text-[#EB65C5] transition-colors whitespace-nowrap"
          >
            See all items →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {recentReports.map((report) => (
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
                          : 'text-[#6F42C1] font-bold'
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

                  <h3 className="font-display text-base font-bold text-[#29243D] leading-snug">
                    {report.itemName}
                  </h3>

                  <p className="text-xs text-[#6E6882] line-clamp-2 leading-relaxed">
                    {report.description}
                  </p>

                  <p className="text-[11px] text-[#6E6882] truncate pt-0.5">
                    Near <span className="font-semibold text-[#29243D]">{report.location}</span>
                  </p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#DCC5FA]/35 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onInspectReport(report)}
                  className="text-xs font-semibold text-[#29243D] hover:text-[#9652D4] transition-colors"
                >
                  Request recovery
                </button>
                <button
                  type="button"
                  onClick={() => onRunSmartMatchFor(report)}
                  className="text-xs font-semibold text-[#9652D4] hover:text-[#EB65C5] transition-colors"
                >
                  SmartMatch →
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Genuine Recent Activity (Derived Strictly from Stored Reports & Claims) */}
      <section className="candy-card rounded-[26px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#29243D]">
              Recent Activity
            </h2>
            <p className="text-xs text-[#6E6882]">
              Live submissions and recovery verification updates from Cloud Firestore
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('my-reports')}
            className="text-xs font-semibold text-[#9652D4] hover:text-[#EB65C5]"
          >
            Open My Reports →
          </button>
        </div>

        {recentActivity.length > 0 ? (
          <div className="space-y-2.5">
            {recentActivity.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.kind === 'claim' ? (
                    <ShieldCheck className="w-4 h-4 text-[#9652D4] shrink-0 mt-0.5" />
                  ) : (
                    <Clock className="w-4 h-4 text-[#EB65C5] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#29243D] truncate">{item.title}</p>
                    <p className="text-xs text-[#6E6882]">
                      {item.subtitle} · {new Date(item.timestampIso).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={item.onAction}
                  className="text-xs font-semibold text-[#29243D] hover:text-[#EB65C5] whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  {item.actionLabel}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#29243D]">No live stored activity yet</p>
              <p className="text-xs text-[#6E6882]">
                Submit your first Lost or Found report or request recovery on an item to track real-time progress here.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('report-lost')}
              className="candy-gradient-btn h-9 px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              File First Report
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
