import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, ShieldAlert, Trash2 } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ItemReport,
  ModerationFlag,
  PrivateClaimAnswers,
  RecoveryClaim,
} from '../types/mineagain';
import {
  fetchAllClaimsForAdmin,
  fetchAllReportsForAdmin,
  fetchModerationFlags,
  fetchPrivateClaimAnswers,
  moderateReportAndFlag,
} from '../services/firestoreService';

interface AdminModerationPageProps {
  user: User | null;
  isAdmin: boolean;
  onRefreshPublicReports: () => Promise<void>;
}

export const AdminModerationPage: React.FC<AdminModerationPageProps> = ({
  user,
  isAdmin,
  onRefreshPublicReports,
}) => {
  const [flags, setFlags] = useState<ModerationFlag[]>([]);
  const [allReports, setAllReports] = useState<ItemReport[]>([]);
  const [allClaims, setAllClaims] = useState<RecoveryClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inspectedAnswers, setInspectedAnswers] = useState<
    Record<string, PrivateClaimAnswers | null>
  >({});

  const loadModerationData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const f = await fetchModerationFlags();
      setFlags(f);
      if (isAdmin) {
        const [reps, cls] = await Promise.all([
          fetchAllReportsForAdmin(),
          fetchAllClaimsForAdmin(),
        ]);
        setAllReports(reps);
        setAllClaims(cls);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load moderation queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadModerationData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, isAdmin]);

  const handleModerate = async (
    reportId: string,
    moderationStatus: 'clean' | 'duplicate' | 'removed',
    flagId?: string,
    flagResolution?: 'resolved' | 'dismissed'
  ) => {
    setBusyId(flagId || reportId);
    setError(null);
    try {
      await moderateReportAndFlag({
        flagId,
        reportId,
        moderationStatus,
        isPublic: moderationStatus !== 'removed',
        flagResolution,
      });
      await Promise.all([loadModerationData(), onRefreshPublicReports()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleInspectPrivateAnswers = async (claimId: string) => {
    try {
      const data = await fetchPrivateClaimAnswers(claimId);
      setInspectedAnswers((prev) => ({ ...prev, [claimId]: data }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sealed answers.');
    }
  };

  const duplicateMarkedReports = allReports.filter(
    (r) => r.moderationStatus === 'duplicate' || r.duplicateOfId
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-bold text-[#C23B9B]">
          Trust & Safety · Admin Moderation Queue
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight">
          Suspicious & Duplicate Report Moderation
        </h1>
        <p className="text-sm text-[#6E6882] max-w-2xl">
          Review community flags, resolve duplicate listings, remove exposed private info, and audit disputed ownership verifications.
        </p>
      </div>

      {!user ? (
        <div className="candy-card rounded-[24px] p-7 text-sm text-[#6E6882]">
          Sign in with an authorized administrator Google account to manage the moderation queue.
        </div>
      ) : !isAdmin ? (
        <div className="candy-card rounded-[26px] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F5A9D6]/40 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-[#C23B9B]" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#29243D]">
                Standard Member View
              </h2>
              <p className="text-xs sm:text-sm text-[#6E6882]">
                Signed in as <strong>{user.email}</strong>. Full moderation controls are enforced by Firestore security rules for verified platform administrators. Below are flags you submitted.
              </p>
            </div>
          </div>

          {flags.length === 0 ? (
            <p className="text-xs text-[#6E6882]">
              You have not flagged any listings yet. You can flag suspicious or duplicate reports from Discover Matches.
            </p>
          ) : (
            <div className="space-y-2.5">
              {flags.map((f) => (
                <div
                  key={f.id}
                  className="p-4 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/50 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-bold text-[#29243D]">{f.reportTitle}</p>
                    <p className="text-xs text-[#6E6882]">
                      Reason: {f.reason} · {f.details}
                    </p>
                  </div>
                  <span className="text-xs font-bold capitalize text-[#7C45C8]">
                    {f.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <div role="alert" className="p-4 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] text-xs font-semibold text-[#C23B9B]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="h-40 rounded-[24px] candy-card animate-pulse" />
          ) : (
            <>
              {/* Community Flags */}
              <section className="space-y-3">
                <h2 className="font-display text-lg font-bold text-[#29243D]">
                  Flagged Reports ({flags.length})
                </h2>
                {flags.length === 0 ? (
                  <div className="candy-card rounded-[24px] p-6 text-sm text-[#6E6882]">
                    No open community flags. Everything looks clean.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {flags.map((flag) => (
                      <div
                        key={flag.id}
                        className="candy-card rounded-[22px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <p className="text-[11px] font-medium text-[#6E6882]">
                            <span className="font-bold text-[#C23B9B] uppercase">
                              {flag.reason.replace('_', ' ')}
                            </span>{' '}
                            · Status: <span className="capitalize font-bold">{flag.status}</span>
                          </p>
                          <h3 className="font-display text-base font-bold text-[#29243D]">
                            {flag.reportTitle}
                          </h3>
                          <p className="text-xs text-[#6E6882]">{flag.details}</p>
                        </div>
                        {flag.status === 'open' && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyId === flag.id}
                              onClick={() =>
                                handleModerate(flag.reportId, 'clean', flag.id, 'dismissed')
                              }
                              className="h-9 px-3.5 rounded-full border border-[#DCC5FA] text-xs font-semibold text-[#29243D] hover:bg-[#FAF7FE] inline-flex items-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#7C45C8]" />
                              Dismiss
                            </button>
                            <button
                              type="button"
                              disabled={busyId === flag.id}
                              onClick={() =>
                                handleModerate(flag.reportId, 'duplicate', flag.id, 'resolved')
                              }
                              className="h-9 px-3.5 rounded-full bg-[#F4ECFE] text-xs font-semibold text-[#29243D]"
                            >
                              Mark Duplicate
                            </button>
                            <button
                              type="button"
                              disabled={busyId === flag.id}
                              onClick={() =>
                                handleModerate(flag.reportId, 'removed', flag.id, 'resolved')
                              }
                              className="h-9 px-3.5 rounded-full bg-[#C23B9B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Duplicates */}
              <section className="space-y-3">
                <h2 className="font-display text-lg font-bold text-[#29243D]">
                  Duplicate Detection Review ({duplicateMarkedReports.length})
                </h2>
                {duplicateMarkedReports.length === 0 ? (
                  <div className="candy-card rounded-[24px] p-6 text-sm text-[#6E6882]">
                    No duplicate reports awaiting review.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {duplicateMarkedReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="candy-card rounded-[22px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-xs text-[#6E6882]">
                            {rep.type.toUpperCase()} · {rep.location} · Similar to:{' '}
                            <span className="font-mono">{rep.duplicateOfId || 'flagged'}</span>
                          </p>
                          <p className="text-sm font-bold text-[#29243D] mt-0.5">{rep.itemName}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === rep.id}
                            onClick={() => handleModerate(rep.id, 'clean')}
                            className="h-9 px-3.5 rounded-full border border-[#DCC5FA] text-xs font-semibold text-[#29243D]"
                          >
                            Keep Distinct
                          </button>
                          <button
                            type="button"
                            disabled={busyId === rep.id}
                            onClick={() => handleModerate(rep.id, 'removed')}
                            className="h-9 px-3.5 rounded-full bg-[#C23B9B] text-white text-xs font-semibold"
                          >
                            Remove Duplicate
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Admin Private Verification Audit */}
              <section className="space-y-3">
                <h2 className="font-display text-lg font-bold text-[#29243D]">
                  Private Ownership Verification Audit ({allClaims.length})
                </h2>
                {allClaims.length === 0 ? (
                  <div className="candy-card rounded-[24px] p-6 text-sm text-[#6E6882]">
                    No recovery claims in Firestore yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {allClaims.map((c) => {
                      const ans = inspectedAnswers[c.id];
                      return (
                        <div
                          key={c.id}
                          className="candy-card rounded-[22px] p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-xs text-[#6E6882]">
                                Claimant: {c.claimantName} · Status:{' '}
                                <strong className="text-[#7C45C8]">{c.status}</strong>
                              </p>
                              <p className="text-sm font-bold text-[#29243D]">{c.reportTitle}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleInspectPrivateAnswers(c.id)}
                              className="h-9 px-4 rounded-full bg-[#FAF7FE] border border-[#DCC5FA] text-xs font-semibold text-[#29243D] inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#9652D4]" />
                              Inspect Sealed Answers
                            </button>
                          </div>
                          {ans && (
                            <div className="p-3.5 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/50 text-xs space-y-1 text-[#29243D]">
                              <p>
                                <strong>Q1:</strong> {ans.question1} → {ans.answer1}
                              </p>
                              {ans.answer2 && (
                                <p>
                                  <strong>Q2:</strong> {ans.question2} → {ans.answer2}
                                </p>
                              )}
                              {ans.answer3 && (
                                <p>
                                  <strong>Q3:</strong> {ans.question3} → {ans.answer3}
                                </p>
                              )}
                              {ans.additionalProof && (
                                <p>
                                  <strong>Additional proof:</strong> {ans.additionalProof}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
};
