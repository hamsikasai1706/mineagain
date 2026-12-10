import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ClaimStatus,
  ITEM_CATEGORIES,
  ItemCategory,
  ItemReport,
  NavPage,
  PrivateClaimAnswers,
  RecoveryClaim,
} from '../types/mineagain';
import { Translations } from '../i18n/translations';
import {
  advanceClaimStatus,
  deleteItemReport,
  fetchPrivateClaimAnswers,
  updateItemReport,
  updateReportStatus,
} from '../services/firestoreService';
import { uploadItemPhoto } from '../services/aiService';
import { runDemoHeuristicSmartMatch } from '../utils/matching';
import { ItemPhoto } from './ItemPhoto';

interface MyReportsPageProps {
  user: User | null;
  userReports: ItemReport[];
  allReports: ItemReport[];
  claims: RecoveryClaim[];
  loading: boolean;
  onNavigate: (page: NavPage) => void;
  onRunSmartMatchFor: (report: ItemReport) => void;
  onRefreshData: () => Promise<void>;
  onReportUpdated?: (msg: string) => void;
  onUpdateDemoClaim?: (
    claimId: string,
    nextStatus: ClaimStatus,
    label: string,
    handoverNote?: string
  ) => void;
  t: Translations;
}

const STAGES: ClaimStatus[] = [
  'request_sent',
  'verification_pending',
  'approved',
  'recovered',
];

export const MyReportsPage: React.FC<MyReportsPageProps> = ({
  user,
  userReports,
  allReports,
  claims,
  loading,
  onNavigate,
  onRunSmartMatchFor,
  onRefreshData,
  onReportUpdated,
  onUpdateDemoClaim,
  t,
}) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'claims'>('reports');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [handoverNotes, setHandoverNotes] = useState<Record<string, string>>({});
  const [revealedOwnAnswers, setRevealedOwnAnswers] = useState<
    Record<string, PrivateClaimAnswers | null>
  >({});

  // Edit Report Modal state
  const [editingReport, setEditingReport] = useState<ItemReport | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editCategory, setEditCategory] = useState<ItemCategory>('Electronics');
  const [editDescription, setEditDescription] = useState('');
  const [editEventDate, setEditEventDate] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editIdentifyingFeatures, setEditIdentifyingFeatures] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editUploading, setEditUploading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  // Close edit modal on Escape
  useEffect(() => {
    if (!editingReport) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingReport(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingReport]);

  // Compute possible match counts per user report against active opposite-type listings
  const possibleMatchesByReportId = useMemo(() => {
    const map = new Map<string, number>();
    const activePool = allReports.filter((r) => r.moderationStatus !== 'removed');
    for (const report of userReports) {
      const opposite = activePool.filter(
        (r) => r.id !== report.id && r.type !== report.type
      );
      const matches = runDemoHeuristicSmartMatch(report, opposite);
      map.set(report.id, matches.length);
    }
    return map;
  }, [userReports, allReports]);

  const openEditModal = (report: ItemReport) => {
    setEditingReport(report);
    setEditItemName(report.itemName);
    setEditCategory(report.category);
    setEditDescription(report.description);
    setEditEventDate(report.eventDate);
    setEditLocation(report.location);
    setEditColor(report.color);
    setEditIdentifyingFeatures(report.identifyingFeatures);
    setEditImageUrl(report.imageUrl);
    setEditError(null);
  };

  const handleEditPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditError(null);
    setEditUploading(true);
    try {
      const uploaded = await uploadItemPhoto(file);
      setEditImageUrl(uploaded.url);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setEditUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;
    setEditError(null);

    if (editItemName.trim().length < 2) {
      setEditError('Item name must be at least 2 characters.');
      return;
    }
    if (editDescription.trim().length < 10) {
      setEditError('Description must be at least 10 characters.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editEventDate)) {
      setEditError('Please pick a valid date.');
      return;
    }
    if (editLocation.trim().length < 2) {
      setEditError('Please specify an approximate location.');
      return;
    }
    if (editColor.trim().length < 2) {
      setEditError('Please specify the primary colour.');
      return;
    }

    setEditSaving(true);
    try {
      await updateItemReport(editingReport.id, {
        itemName: editItemName,
        category: editCategory,
        description: editDescription,
        eventDate: editEventDate,
        location: editLocation,
        color: editColor,
        identifyingFeatures: editIdentifyingFeatures,
        imageUrl: editImageUrl,
      });
      await onRefreshData();
      onReportUpdated?.(`Updated "${editItemName.trim()}" in Cloud Firestore.`);
      setEditingReport(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'Could not save report changes.'
      );
    } finally {
      setEditSaving(false);
    }
  };

  const handleMarkReportRecovered = async (reportId: string) => {
    setActionError(null);
    setBusyId(reportId);
    try {
      await updateReportStatus(reportId, 'recovered');
      await onRefreshData();
      onReportUpdated?.('Report marked as Recovered.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update report.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    setActionError(null);
    setBusyId(reportId);
    try {
      await deleteItemReport(reportId);
      setConfirmDeleteId(null);
      await onRefreshData();
      onReportUpdated?.('Report permanently deleted from Cloud Firestore.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete report.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvanceClaim = async (
    claim: RecoveryClaim,
    nextStatus: ClaimStatus,
    label: string
  ) => {
    setActionError(null);
    const note = handoverNotes[claim.id];
    if (claim.id.startsWith('demo_claim_')) {
      onUpdateDemoClaim?.(claim.id, nextStatus, label, note);
      return;
    }
    setBusyId(claim.id);
    try {
      await advanceClaimStatus({
        claim,
        nextStatus,
        label,
        handoverNote: note !== undefined ? note : claim.handoverNote,
      });
      if (nextStatus === 'recovered') {
        try {
          await updateReportStatus(claim.reportId, 'recovered');
        } catch {
          // Only report owner can update report status; ignore if claimant confirmed
        }
      }
      await onRefreshData();
      onReportUpdated?.(`Recovery status updated to ${t.statuses[nextStatus]}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update claim status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleViewMyOwnAnswers = async (claimId: string) => {
    if (revealedOwnAnswers[claimId]) {
      setRevealedOwnAnswers((prev) => {
        const next = { ...prev };
        delete next[claimId];
        return next;
      });
      return;
    }
    try {
      const answers = await fetchPrivateClaimAnswers(claimId);
      setRevealedOwnAnswers((prev) => ({ ...prev, [claimId]: answers }));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not fetch sealed answers.');
    }
  };

  const inputCls =
    'w-full h-10 px-3.5 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]';

  if (!user && claims.length === 0) {
    return (
      <div className="candy-card rounded-[28px] p-8 sm:p-10 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#29243D]">
          Sign in to view your reports & recovery timeline
        </h1>
        <p className="text-sm text-[#6E6882] max-w-md mx-auto">
          Your lost and found reports, private ownership verification claims, and recovery updates are persisted securely under your Google account in Cloud Firestore.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="candy-gradient-btn h-11 px-6 rounded-full text-sm font-semibold"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#9652D4]">
            Personal Workspace · Reports & Recovery Progress Timeline
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight mt-0.5">
            My Reports & Recoveries
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white/90 border border-[#DCC5FA]/60 rounded-full w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
              activeTab === 'reports'
                ? 'bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white shadow-xs'
                : 'text-[#6E6882] hover:text-[#29243D]'
            }`}
          >
            Published Reports ({userReports.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('claims')}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
              activeTab === 'claims'
                ? 'bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white shadow-xs'
                : 'text-[#6E6882] hover:text-[#29243D]'
            }`}
          >
            Recovery Requests ({claims.length})
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] text-xs font-semibold text-[#C23B9B]"
        >
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 rounded-[24px] candy-card animate-pulse" />
          ))}
        </div>
      ) : activeTab === 'reports' ? (
        userReports.length === 0 ? (
          <div className="candy-card rounded-[26px] p-10 text-center space-y-4">
            <h2 className="font-display text-xl font-bold text-[#29243D]">
              You have not submitted any reports yet
            </h2>
            <p className="text-sm text-[#6E6882] max-w-md mx-auto">
              Publish a Lost or Found report to save it permanently in Cloud Firestore and unlock Gemini SmartMatch alerts.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('report-lost')}
                className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold"
              >
                Report Lost Item
              </button>
              <button
                type="button"
                onClick={() => onNavigate('report-found')}
                className="h-10 px-5 rounded-full bg-white border border-[#DCC5FA] text-[#29243D] text-xs font-semibold hover:bg-[#FAF7FE]"
              >
                Report Found Item
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {userReports.map((report) => {
              const possibleCount = possibleMatchesByReportId.get(report.id) ?? 0;
              const isConfirmingDelete = confirmDeleteId === report.id;

              return (
                <div
                  key={report.id}
                  className="candy-card rounded-[24px] overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-4 flex gap-3.5">
                    <div className="w-24 h-24 rounded-2xl overflow-hidden border border-[#DCC5FA]/50 shrink-0">
                      <ItemPhoto
                        src={report.imageUrl}
                        alt={report.itemName}
                        category={report.category}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[11px] font-medium text-[#6E6882]">
                        <span
                          className={
                            report.type === 'lost'
                              ? 'text-[#C23B9B] font-bold'
                              : 'text-[#7C45C8] font-bold'
                          }
                        >
                          {report.type === 'lost' ? 'Lost' : 'Found'}
                        </span>{' '}
                        · {report.category} ·{' '}
                        <span className="capitalize font-semibold text-[#29243D]">
                          {report.status.replace('_', ' ')}
                        </span>
                      </p>
                      <h3 className="font-display text-base font-bold text-[#29243D] truncate">
                        {report.itemName}
                      </h3>
                      <p className="text-xs text-[#6E6882] truncate">{report.location}</p>
                      <div className="flex flex-wrap items-center gap-x-2.5 text-[11px] text-[#6E6882] pt-0.5">
                        <span className="tabular-nums">{report.eventDate}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#9652D4] tabular-nums">
                          {possibleCount} possible match{possibleCount === 1 ? '' : 'es'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-[#DCC5FA]/35 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onRunSmartMatchFor(report)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9652D4] hover:text-[#EB65C5]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {possibleCount > 0 ? `View Matches (${possibleCount})` : 'SmartMatch'}
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === report.id}
                          onClick={() => handleDeleteReport(report.id)}
                          className="h-7 px-3 rounded-full bg-[#C23B9B] text-white text-[11px] font-semibold disabled:opacity-50"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-7 px-2.5 rounded-full border border-[#DCC5FA] text-[11px] font-semibold text-[#6E6882]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        {report.status !== 'recovered' && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === report.id}
                              onClick={() => openEditModal(report)}
                              aria-label={`Edit ${report.itemName}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#29243D] hover:text-[#9652D4] disabled:opacity-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyId === report.id}
                              onClick={() => handleMarkReportRecovered(report.id)}
                              className="text-xs font-semibold text-[#7C45C8] hover:text-[#EB65C5] disabled:opacity-50"
                            >
                              Recovered
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busyId === report.id}
                          onClick={() => setConfirmDeleteId(report.id)}
                          aria-label={`Delete ${report.itemName}`}
                          className="text-[#858095] hover:text-[#C23B9B] disabled:opacity-50 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : claims.length === 0 ? (
        <div className="candy-card rounded-[26px] p-10 text-center space-y-3">
          <h2 className="font-display text-xl font-bold text-[#29243D]">
            No recovery requests yet
          </h2>
          <p className="text-sm text-[#6E6882] max-w-md mx-auto">
            When you claim a found item or someone submits private ownership verification on your listing, the recovery timeline appears here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold mt-1"
          >
            Browse Belongings
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {claims.map((claim) => {
            const isFinder = Boolean(user && claim.finderId === user.uid);
            const isClaimant = Boolean(
              (user && claim.claimantId === user.uid) || claim.id.startsWith('demo_claim_')
            );
            const currentStageIdx = STAGES.indexOf(claim.status);
            const isTerminal = claim.status === 'recovered' || claim.status === 'rejected';
            const ownAnswers = revealedOwnAnswers[claim.id];

            return (
              <div
                key={claim.id}
                className="candy-card rounded-[26px] p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#6E6882]">
                      {isFinder ? 'Incoming Claim on Your Report' : 'Your Recovery Request'} · Status:{' '}
                      <span className="font-bold text-[#9652D4]">
                        {t.statuses[claim.status]}
                      </span>
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#29243D] mt-0.5">
                      {claim.reportTitle}
                    </h3>
                    <p className="text-xs text-[#6E6882]">Claimant: {claim.claimantName}</p>
                  </div>
                  <p className="text-xs text-[#6E6882] tabular-nums">
                    Updated {new Date(claim.updatedAtIso).toLocaleDateString()}
                  </p>
                </div>

                {/* 4-Stage Visual Recovery Progress */}
                {claim.status !== 'rejected' ? (
                  <div className="space-y-2.5">
                    <div className="w-full h-2 rounded-full bg-[#F4ECFE] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] transition-all duration-500"
                        style={{ width: `${Math.max(15, ((currentStageIdx + 1) / 4) * 100)}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {STAGES.map((stage, idx) => {
                        const completed = currentStageIdx >= idx;
                        const current = currentStageIdx === idx;
                        return (
                          <div
                            key={stage}
                            className={`p-3 rounded-2xl border ${
                              completed
                                ? 'border-[#B77BEA]/60 bg-[#FAF7FE]'
                                : 'border-[#DCC5FA]/35 bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              {completed ? (
                                <CheckCircle2 className="w-4 h-4 text-[#9652D4] shrink-0" />
                              ) : (
                                <Clock className="w-4 h-4 text-[#858095]/55 shrink-0" />
                              )}
                              <span
                                className={`text-xs font-semibold ${
                                  current
                                    ? 'text-[#29243D]'
                                    : completed
                                    ? 'text-[#7C45C8]'
                                    : 'text-[#858095]'
                                }`}
                              >
                                {t.statuses[stage]}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-[#C23B9B]">
                    This recovery request was rejected after verification review.
                  </p>
                )}

                {/* Sealed Verification Summary */}
                <div className="rounded-2xl p-4 bg-[#FAF7FE] border border-[#DCC5FA]/50 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#29243D] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#9652D4]" />
                      Private Verification Summary (Answers Hidden from Public & Finder)
                    </p>
                    {isClaimant && !claim.id.startsWith('demo_claim_') && (
                      <button
                        type="button"
                        onClick={() => handleViewMyOwnAnswers(claim.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#9652D4] hover:underline"
                      >
                        {ownAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {ownAnswers ? 'Hide my answers' : 'View my sealed answers'}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#6E6882] leading-relaxed">
                    {claim.verificationReadiness}
                  </p>

                  {ownAnswers && (
                    <div className="mt-2 pt-2.5 border-t border-[#DCC5FA]/50 space-y-1 text-xs text-[#29243D]">
                      <p className="font-bold text-[#7C45C8]">
                        Your Private Sealed Answers (Only visible to you & admins):
                      </p>
                      <p>
                        <strong>Q1:</strong> {ownAnswers.question1} → {ownAnswers.answer1}
                      </p>
                      {ownAnswers.answer2 && (
                        <p>
                          <strong>Q2:</strong> {ownAnswers.question2} → {ownAnswers.answer2}
                        </p>
                      )}
                      {ownAnswers.answer3 && (
                        <p>
                          <strong>Q3:</strong> {ownAnswers.question3} → {ownAnswers.answer3}
                        </p>
                      )}
                      {ownAnswers.additionalProof && (
                        <p>
                          <strong>Extra Proof:</strong> {ownAnswers.additionalProof}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {claim.handoverNote && (
                  <p className="text-xs text-[#29243D] bg-[#EFF8FE] border border-[#A9D9F5] rounded-2xl p-3.5">
                    <strong className="text-[#2E73A6]">Safe Handover Note:</strong>{' '}
                    {claim.handoverNote}
                  </p>
                )}

                {/* Audit Timeline */}
                {claim.timeline.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-[#6E6882]">Recovery Timeline</p>
                    <ol className="space-y-1 text-xs text-[#6E6882]">
                      {claim.timeline.map((entry, idx) => (
                        <li key={idx} className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-[#29243D]">
                            • {entry.label} <span className="text-[#6E6882]">({entry.actor})</span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums">
                            {new Date(entry.timestampIso).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Action Controls */}
                {!isTerminal && (
                  <div className="pt-4 border-t border-[#DCC5FA]/40 space-y-3">
                    {(isFinder || claim.id.startsWith('demo_claim_')) &&
                      (claim.status === 'request_sent' ||
                        claim.status === 'verification_pending') && (
                        <div>
                          <label
                            htmlFor={`handover-${claim.id}`}
                            className="block text-xs font-semibold text-[#29243D] mb-1"
                          >
                            Safe public handover instructions (optional before approving)
                          </label>
                          <input
                            id={`handover-${claim.id}`}
                            type="text"
                            maxLength={300}
                            value={handoverNotes[claim.id] || ''}
                            onChange={(e) =>
                              setHandoverNotes((prev) => ({
                                ...prev,
                                [claim.id]: e.target.value,
                              }))
                            }
                            placeholder="e.g., Available at Central Metro Information Desk between 4 PM – 6 PM"
                            className="w-full h-10 px-3.5 rounded-2xl border border-[#DCC5FA]/70 text-xs text-[#29243D] bg-[#FAF7FE]/60"
                          />
                        </div>
                      )}

                    <div className="flex flex-wrap items-center gap-2.5">
                      {(isFinder || claim.id.startsWith('demo_claim_')) &&
                        claim.status === 'request_sent' && (
                          <button
                            type="button"
                            disabled={busyId === claim.id}
                            onClick={() =>
                              handleAdvanceClaim(
                                claim,
                                'verification_pending',
                                'Moved to Verification Pending for ownership review'
                              )
                            }
                            className="h-9 px-4 rounded-full bg-[#29243D] text-white text-xs font-semibold hover:bg-[#3A3454]"
                          >
                            Mark Verification Pending
                          </button>
                        )}

                      {(isFinder || claim.id.startsWith('demo_claim_')) &&
                        (claim.status === 'request_sent' ||
                          claim.status === 'verification_pending') && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === claim.id}
                              onClick={() =>
                                handleAdvanceClaim(
                                  claim,
                                  'approved',
                                  'Ownership verification approved for safe handover'
                                )
                              }
                              className="candy-gradient-btn h-9 px-4 rounded-full text-xs font-semibold"
                            >
                              Approve Recovery
                            </button>
                            <button
                              type="button"
                              disabled={busyId === claim.id}
                              onClick={() =>
                                handleAdvanceClaim(
                                  claim,
                                  'rejected',
                                  'Recovery request rejected after verification review'
                                )
                              }
                              className="h-9 px-4 rounded-full border border-[#F5A9D6] text-[#C23B9B] text-xs font-semibold hover:bg-[#FDF4FA]"
                            >
                              Reject Request
                            </button>
                          </>
                        )}

                      {claim.status === 'approved' && (
                        <button
                          type="button"
                          disabled={busyId === claim.id}
                          onClick={() =>
                            handleAdvanceClaim(
                              claim,
                              'recovered',
                              'Item handed over and confirmed Recovered'
                            )
                          }
                          className="candy-gradient-btn h-9 px-5 rounded-full text-xs font-semibold"
                        >
                          Confirm Item Recovered
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Report Modal */}
      {editingReport && (
        <div
          className="fixed inset-0 z-50 bg-[#29243D]/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-report-title"
        >
          <div className="bg-white border border-[#DCC5FA] rounded-[28px] max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-[#DCC5FA]/40 px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div>
                <p className="text-[11px] font-bold text-[#9652D4]">
                  Edit {editingReport.type === 'lost' ? 'Lost' : 'Found'} Report
                </p>
                <h2
                  id="edit-report-title"
                  className="font-display text-lg font-bold text-[#29243D]"
                >
                  {editingReport.itemName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                aria-label="Close edit report dialog"
                className="w-9 h-9 rounded-full bg-[#FAF7FE] border border-[#DCC5FA]/60 flex items-center justify-center text-[#29243D] hover:bg-[#F5A9D6]/30"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              {editError && (
                <div
                  role="alert"
                  className="p-3 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] text-xs font-semibold text-[#C23B9B]"
                >
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="edit-name" className="block text-xs font-semibold text-[#29243D] mb-1">
                    Item Name *
                  </label>
                  <input
                    id="edit-name"
                    type="text"
                    maxLength={120}
                    value={editItemName}
                    onChange={(e) => setEditItemName(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="edit-category" className="block text-xs font-semibold text-[#29243D] mb-1">
                    Category *
                  </label>
                  <select
                    id="edit-category"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ItemCategory)}
                    className={inputCls}
                  >
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="edit-desc" className="block text-xs font-semibold text-[#29243D] mb-1">
                  Description *
                </label>
                <textarea
                  id="edit-desc"
                  rows={3}
                  maxLength={1500}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full p-3.5 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="edit-date" className="block text-xs font-semibold text-[#29243D] mb-1">
                    Date *
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    max={todayStr}
                    value={editEventDate}
                    onChange={(e) => setEditEventDate(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="edit-location" className="block text-xs font-semibold text-[#29243D] mb-1">
                    Approximate Location *
                  </label>
                  <input
                    id="edit-location"
                    type="text"
                    maxLength={180}
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="edit-color" className="block text-xs font-semibold text-[#29243D] mb-1">
                    Colour *
                  </label>
                  <input
                    id="edit-color"
                    type="text"
                    maxLength={80}
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className={inputCls}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="edit-features" className="block text-xs font-semibold text-[#29243D] mb-1">
                    Identifying Features
                  </label>
                  <input
                    id="edit-features"
                    type="text"
                    maxLength={600}
                    value={editIdentifyingFeatures}
                    onChange={(e) => setEditIdentifyingFeatures(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold text-[#29243D]">Item Photograph</p>
                <div className="flex flex-wrap items-center gap-3">
                  {editImageUrl && (
                    <div className="w-20 h-16 rounded-xl overflow-hidden border border-[#DCC5FA]">
                      <ItemPhoto
                        src={editImageUrl}
                        alt={editItemName}
                        category={editCategory}
                        className="w-full h-full"
                      />
                    </div>
                  )}
                  <label className="h-9 px-4 rounded-full bg-[#FAF7FE] border border-[#DCC5FA] text-xs font-semibold text-[#29243D] hover:bg-[#F4ECFE] cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-[#9652D4]" />
                    {editUploading ? 'Uploading…' : editImageUrl ? 'Replace Photo' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleEditPhotoUpload}
                      disabled={editUploading}
                      className="sr-only"
                    />
                  </label>
                  {editImageUrl && (
                    <button
                      type="button"
                      onClick={() => setEditImageUrl('')}
                      className="text-xs font-semibold text-[#C23B9B] hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#DCC5FA]/40 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingReport(null)}
                  className="h-10 px-4 rounded-full border border-[#DCC5FA] text-xs font-semibold text-[#29243D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving || editUploading}
                  className="candy-gradient-btn h-10 px-6 rounded-full text-xs font-semibold disabled:opacity-50"
                >
                  {editSaving ? 'Saving Changes…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
