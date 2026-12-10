import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  MapPinOff,
  PackageCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AppNotification, ItemReport, NavPage, RecoveryClaim } from '../types/mineagain';
import { runDemoHeuristicSmartMatch } from '../utils/matching';

type TimeRange = 'day' | 'week' | 'month';

interface RightInsightsPanelProps {
  liveReports: ItemReport[];
  liveClaims: RecoveryClaim[];
  notifications: AppNotification[];
  aiAvailable: boolean;
  onOpenNotifications: () => void;
  onMarkNotificationRead: (id: string) => void;
  onNavigate: (page: NavPage) => void;
}

interface ChartBucket {
  label: string;
  lost: number;
  found: number;
}

function parseReportTimestamp(report: ItemReport): Date | null {
  const created = Date.parse(report.createdAtIso);
  if (!Number.isNaN(created)) return new Date(created);
  const ev = Date.parse(report.eventDate);
  if (!Number.isNaN(ev)) return new Date(ev);
  return null;
}

function buildRealActivityBuckets(
  liveReports: ItemReport[],
  range: TimeRange
): ChartBucket[] {
  const now = new Date();
  const activeReports = liveReports.filter((r) => r.moderationStatus !== 'removed');

  if (range === 'day') {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const labels = ['12a', '4a', '8a', '12p', '4p', '8p'];
    const buckets: ChartBucket[] = labels.map((label) => ({ label, lost: 0, found: 0 }));

    for (const r of activeReports) {
      const dt = parseReportTimestamp(r);
      if (!dt) continue;
      const diffMs = dt.getTime() - startOfToday;
      if (diffMs >= 0 && diffMs < 24 * 60 * 60 * 1000) {
        const idx = Math.min(5, Math.floor(dt.getHours() / 4));
        if (r.type === 'lost') buckets[idx].lost += 1;
        else buckets[idx].found += 1;
      }
    }
    return buckets;
  }

  if (range === 'week') {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const buckets: ChartBucket[] = [];
    const dayKeys: string[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      dayKeys.push(key);
      buckets.push({ label: dayNames[d.getDay()], lost: 0, found: 0 });
    }

    for (const r of activeReports) {
      const dt = parseReportTimestamp(r);
      if (!dt) continue;
      const key = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`;
      const idx = dayKeys.indexOf(key);
      if (idx !== -1) {
        if (r.type === 'lost') buckets[idx].lost += 1;
        else buckets[idx].found += 1;
      }
    }
    return buckets;
  }

  // Month: 4 rolling 7-day weeks ending today
  const buckets: ChartBucket[] = [
    { label: 'W1', lost: 0, found: 0 },
    { label: 'W2', lost: 0, found: 0 },
    { label: 'W3', lost: 0, found: 0 },
    { label: 'W4', lost: 0, found: 0 },
  ];
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  ).getTime();
  const weekMs = 7 * 24 * 60 * 60 * 1000;

  for (const r of activeReports) {
    const dt = parseReportTimestamp(r);
    if (!dt) continue;
    const ageMs = endOfToday - dt.getTime();
    if (ageMs >= 0 && ageMs < 4 * weekMs) {
      const weeksAgo = Math.floor(ageMs / weekMs); // 0 = W4 (most recent), 3 = W1
      const idx = Math.max(0, Math.min(3, 3 - weeksAgo));
      if (r.type === 'lost') buckets[idx].lost += 1;
      else buckets[idx].found += 1;
    }
  }
  return buckets;
}

export const RightInsightsPanel: React.FC<RightInsightsPanelProps> = ({
  liveReports,
  liveClaims,
  notifications,
  aiAvailable,
  onOpenNotifications,
  onMarkNotificationRead,
  onNavigate,
}) => {
  const [range, setRange] = useState<TimeRange>('week');

  // 100% real statistics computed strictly from stored Firestore reports & claims (zero invented numbers)
  const stats = useMemo(() => {
    const visible = liveReports.filter((r) => r.moderationStatus !== 'removed');
    const lostReports = visible.filter((r) => r.type === 'lost');
    const foundReports = visible.filter((r) => r.type === 'found');

    // Count unique possible match pairs across stored Lost & Found reports
    const matchedPairs = new Set<string>();
    for (const lost of lostReports) {
      const results = runDemoHeuristicSmartMatch(lost, foundReports);
      for (const match of results) {
        matchedPairs.add(`${lost.id}::${match.candidateId}`);
      }
    }

    const recoveredReportIds = new Set<string>(
      visible.filter((r) => r.status === 'recovered').map((r) => r.id)
    );
    for (const claim of liveClaims) {
      if (claim.status === 'recovered') {
        recoveredReportIds.add(claim.reportId);
      }
    }

    const activeClaims = liveClaims.filter(
      (c) => c.status !== 'recovered' && c.status !== 'rejected'
    ).length;

    let progressPct = 0;
    if (liveClaims.length > 0) {
      progressPct = Math.min(
        100,
        Math.round(
          liveClaims.reduce((acc, c) => {
            if (c.status === 'recovered') return acc + 100;
            if (c.status === 'approved') return acc + 75;
            if (c.status === 'verification_pending') return acc + 50;
            if (c.status === 'request_sent') return acc + 25;
            return acc;
          }, 0) / liveClaims.length
        )
      );
    } else if (visible.length > 0) {
      progressPct = Math.round((recoveredReportIds.size / visible.length) * 100);
    }

    return {
      totalLost: lostReports.length,
      totalFound: foundReports.length,
      possibleMatches: matchedPairs.size,
      recoveredCount: recoveredReportIds.size,
      activeClaims,
      totalStored: visible.length,
      progressPct,
    };
  }, [liveReports, liveClaims]);

  const buckets = useMemo(
    () => buildRealActivityBuckets(liveReports, range),
    [liveReports, range]
  );

  const periodTotal = useMemo(
    () => buckets.reduce((sum, b) => sum + b.lost + b.found, 0),
    [buckets]
  );
  const maxVal = Math.max(1, ...buckets.map((b) => Math.max(b.lost, b.found)));

  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (stats.progressPct / 100) * ringCircumference;

  const recentNotifications = notifications.slice(0, 3);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <aside className="w-full xl:w-[310px] shrink-0 space-y-5">
      {/* Statistics & Real Stored Activity Chart Card */}
      <div className="candy-card rounded-[26px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#29243D]">
            Statistics
          </h2>
          <div
            role="tablist"
            aria-label="Statistics timeframe"
            className="flex items-center p-1 rounded-full bg-[#F4ECFE] border border-[#DCC5FA]/50"
          >
            {(['day', 'week', 'month'] as TimeRange[]).map((r) => {
              const active = range === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRange(r)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize transition-all whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white shadow-xs'
                      : 'text-[#6E6882] hover:text-[#29243D]'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-[#6E6882]">
          {periodTotal > 0
            ? `${periodTotal} stored report${periodTotal === 1 ? '' : 's'} logged in this ${range}`
            : `0 stored reports logged in this ${range} yet`}
        </p>

        {/* Live Stored Data Bar Chart */}
        <div className="pt-1">
          <div className="h-32 flex items-end justify-between gap-2 px-1">
            {buckets.map((bar) => {
              const lostH = bar.lost === 0 ? 4 : Math.max(14, Math.round((bar.lost / maxVal) * 100));
              const foundH = bar.found === 0 ? 4 : Math.max(14, Math.round((bar.found / maxVal) * 100));
              return (
                <div
                  key={bar.label}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                >
                  <div className="w-full flex items-end justify-center gap-1 h-[96px]">
                    <div
                      title={`Lost (${bar.label}): ${bar.lost}`}
                      className="w-2.5 rounded-full transition-all duration-300"
                      style={{
                        height: `${lostH}%`,
                        background:
                          bar.lost > 0
                            ? 'linear-gradient(180deg, #EB65C5 0%, #F5A9D6 100%)'
                            : '#F2EBFC',
                      }}
                    />
                    <div
                      title={`Found (${bar.label}): ${bar.found}`}
                      className="w-2.5 rounded-full transition-all duration-300"
                      style={{
                        height: `${foundH}%`,
                        background:
                          bar.found > 0
                            ? 'linear-gradient(180deg, #B77BEA 0%, #A9D9F5 100%)'
                            : '#EAF5FD',
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-[#6E6882] tabular-nums">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-center gap-4 pt-3 text-[11px] text-[#6E6882]">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EB65C5]" aria-hidden="true" />
              Lost ({stats.totalLost})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A9D9F5]" aria-hidden="true" />
              Found ({stats.totalFound})
            </span>
          </div>
        </div>
      </div>

      {/* Live Stored Metrics & Recovery Progress Card */}
      <div className="candy-card rounded-[26px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-display text-base font-bold text-[#29243D]">
              Recovery Progress
            </h3>
            <p className="text-xs text-[#6E6882]">
              {liveClaims.length > 0
                ? `${stats.activeClaims} active claim${stats.activeClaims === 1 ? '' : 's'} in verification`
                : stats.totalStored > 0
                ? `${stats.recoveredCount} of ${stats.totalStored} stored items recovered`
                : 'No stored reports or claims yet'}
            </p>
          </div>
          <div className="relative w-[72px] h-[72px] shrink-0 flex items-center justify-center">
            <svg width="72" height="72" viewBox="0 0 72 72" className="-rotate-90" aria-hidden="true">
              <defs>
                <linearGradient id="progressRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#B77BEA" />
                  <stop offset="100%" stopColor="#EB65C5" />
                </linearGradient>
              </defs>
              <circle
                cx="36"
                cy="36"
                r={ringRadius}
                fill="none"
                stroke="#F2EBFC"
                strokeWidth="7"
              />
              <circle
                cx="36"
                cy="36"
                r={ringRadius}
                fill="none"
                stroke="url(#progressRingGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="absolute font-mono text-sm font-bold text-[#29243D] tabular-nums">
              {stats.progressPct}%
            </span>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-[#F2EBFC] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] transition-all duration-500"
            style={{ width: `${stats.progressPct}%` }}
          />
        </div>

        {/* 4 Exact Stored Data Metric Rows */}
        <div className="grid grid-cols-1 gap-2.5 pt-1">
          <div className="flex items-center justify-between p-3 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6]/40">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#F5A9D6]/45 flex items-center justify-center shrink-0">
                <MapPinOff className="w-4 h-4 text-[#29243D]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#29243D] truncate">
                  Total Lost Reports
                </p>
                <p className="text-[11px] text-[#6E6882] truncate">
                  Stored in Cloud Firestore
                </p>
              </div>
            </div>
            <span className="font-mono text-sm font-bold text-[#29243D] tabular-nums shrink-0">
              {stats.totalLost}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl bg-[#EFF8FE] border border-[#A9D9F5]/45">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#A9D9F5]/55 flex items-center justify-center shrink-0">
                <PackageCheck className="w-4 h-4 text-[#29243D]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#29243D] truncate">
                  Total Found Reports
                </p>
                <p className="text-[11px] text-[#6E6882] truncate">
                  Stored in Cloud Firestore
                </p>
              </div>
            </div>
            <span className="font-mono text-sm font-bold text-[#29243D] tabular-nums shrink-0">
              {stats.totalFound}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl bg-[#F4F0FD] border border-[#DCC5FA]/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#DCC5FA]/55 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[#29243D]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#29243D] truncate">
                  Possible Matches
                </p>
                <p className="text-[11px] text-[#6E6882] truncate">
                  {aiAvailable ? 'Gemini SmartMatch ready' : 'Fallback matcher ready'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-sm font-bold text-[#29243D] tabular-nums">
                {stats.possibleMatches}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('discover')}
                className="text-[11px] font-bold text-[#9A55DC] hover:text-[#EB65C5] transition-colors"
              >
                Scan
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-[#DCC5FA]/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F5A9D6]/45 to-[#A9D9F5]/45 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 text-[#29243D]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#29243D] truncate">
                  Successfully Recovered
                </p>
                <p className="text-[11px] text-[#6E6882] truncate">
                  Verified handovers completed
                </p>
              </div>
            </div>
            <span className="font-mono text-sm font-bold text-[#29243D] tabular-nums shrink-0">
              {stats.recoveredCount}
            </span>
          </div>
        </div>
      </div>

      {/* Recent Notifications Card */}
      <div className="candy-card rounded-[26px] p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#F5A9D6]/35 flex items-center justify-center">
              <Bell className="w-4 h-4 text-[#29243D]" />
            </div>
            <h3 className="font-display text-base font-bold text-[#29243D]">
              Notifications
            </h3>
          </div>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="text-xs font-semibold text-[#9A55DC] hover:text-[#EB65C5] transition-colors"
          >
            {unreadCount > 0 ? `View all (${unreadCount})` : 'View all'}
          </button>
        </div>

        {recentNotifications.length === 0 ? (
          <div className="p-3.5 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/35 space-y-1">
            <p className="text-xs font-semibold text-[#29243D] flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#B77BEA]" />
              No notifications yet
            </p>
            <p className="text-[11px] text-[#6E6882] leading-relaxed">
              Recovery requests, status updates, and match alerts will appear here when triggered.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentNotifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (!n.read) onMarkNotificationRead(n.id);
                  onNavigate(n.type === 'claim_update' ? 'my-reports' : 'discover');
                }}
                className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                  n.read
                    ? 'bg-white border-[#DCC5FA]/35 hover:bg-[#FAF7FE]'
                    : 'bg-[#FDF4FA] border-[#F5A9D6]/70 hover:bg-[#FCE9F6]'
                }`}
              >
                <p className="text-xs font-bold text-[#29243D] truncate">{n.title}</p>
                <p className="text-[11px] text-[#6E6882] line-clamp-2 mt-0.5 leading-snug">
                  {n.message}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
