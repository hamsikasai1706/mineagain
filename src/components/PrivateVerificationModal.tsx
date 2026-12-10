import React, { useEffect, useState } from 'react';
import { CheckCircle2, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import { User } from 'firebase/auth';
import { ItemReport, NavPage, RecoveryClaim } from '../types/mineagain';
import { evaluateVerificationReadiness } from '../services/aiService';
import { createRecoveryClaim } from '../services/firestoreService';
import { ItemPhoto } from './ItemPhoto';

interface PrivateVerificationModalProps {
  report: ItemReport | null;
  user: User | null;
  onClose: () => void;
  onNavigate: (page: NavPage) => void;
  onClaimSubmitted: (claim: RecoveryClaim) => void;
}

export const PrivateVerificationModal: React.FC<PrivateVerificationModalProps> = ({
  report,
  user,
  onClose,
  onNavigate,
  onClaimSubmitted,
}) => {
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [answer1, setAnswer1] = useState('');
  const [answer2, setAnswer2] = useState('');
  const [answer3, setAnswer3] = useState('');
  const [additionalProof, setAdditionalProof] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedClaim, setSubmittedClaim] = useState<RecoveryClaim | null>(null);

  // Reset form state whenever a different report is opened
  useEffect(() => {
    setShowClaimForm(false);
    setAnswer1('');
    setAnswer2('');
    setAnswer3('');
    setAdditionalProof('');
    setError(null);
    setSubmittedClaim(null);
  }, [report?.id]);

  // Close modal on Escape key for keyboard accessibility
  useEffect(() => {
    if (!report) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [report, onClose]);

  if (!report) return null;

  const questions =
    report.verificationQuestions.length > 0
      ? report.verificationQuestions
      : [
          'Describe a private mark, scratch, engraving, or accessory not mentioned in the public listing.',
          'What specific item, card, sticker, or personal detail is inside or attached to this belonging?',
          'Approximately what time of day and exact spot did you last have it?',
        ];

  const isOwnReport = Boolean(user && report.reporterId === user.uid);

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (answer1.trim().length < 3) {
      setError('Please answer at least the first private verification question clearly.');
      return;
    }

    if (!user && !report.isDemo) {
      setError('Please sign in with Google to submit a verified recovery request.');
      return;
    }

    setSubmitting(true);
    try {
      const readinessSummary = await evaluateVerificationReadiness({
        itemName: report.itemName,
        category: report.category,
        answers: [answer1, answer2, answer3, additionalProof].filter((a) => a.trim().length > 0),
      });

      if (report.isDemo) {
        const nowIso = new Date().toISOString();
        const demoClaim: RecoveryClaim = {
          id: `demo_claim_${Date.now()}`,
          reportId: report.id,
          reportTitle: `${report.itemName} (Sample Demo)`,
          reportType: report.type,
          finderId: report.reporterId,
          claimantId: user?.uid || 'demo_guest',
          claimantName: user?.displayName || 'You (Sample Preview)',
          status: 'request_sent',
          verificationReadiness: readinessSummary,
          handoverNote: '',
          timeline: [
            {
              step: 'request_sent',
              label: 'Demo recovery request created with sealed private answers',
              timestampIso: nowIso,
              actor: user?.displayName || 'You',
            },
          ],
          createdAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        setSubmittedClaim(demoClaim);
        onClaimSubmitted(demoClaim);
      } else {
        const created = await createRecoveryClaim({
          report,
          answers: {
            question1: questions[0] || '',
            answer1,
            question2: questions[1] || '',
            answer2,
            question3: questions[2] || '',
            answer3,
            additionalProof,
          },
          verificationReadiness: readinessSummary,
        });
        setSubmittedClaim(created);
        onClaimSubmitted(created);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit recovery request.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full h-10 px-3.5 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#29243D]/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-item-title"
    >
      <div className="bg-white border border-[#DCC5FA] rounded-[28px] max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-[#DCC5FA]/40 px-6 py-4 flex items-center justify-between gap-4 z-10">
          <div>
            <p className="text-[11px] font-medium text-[#6E6882]">
              <span
                className={
                  report.type === 'found'
                    ? 'text-[#7C45C8] font-bold'
                    : 'text-[#C23B9B] font-bold'
                }
              >
                {report.type === 'found' ? 'Found Item' : 'Lost Item'}
              </span>{' '}
              · {report.category} · {report.eventDate}
              {report.isDemo ? ' · Sample Demo' : ''}
            </p>
            <h2
              id="modal-item-title"
              className="font-display text-lg font-bold text-[#29243D]"
            >
              {report.itemName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="w-9 h-9 rounded-full bg-[#FAF7FE] border border-[#DCC5FA]/60 flex items-center justify-center text-[#29243D] hover:bg-[#F5A9D6]/30"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Photo + Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            <div className="sm:col-span-5 rounded-2xl overflow-hidden border border-[#DCC5FA]/50">
              <ItemPhoto
                src={report.imageUrl}
                alt={report.itemName}
                category={report.category}
                className="w-full h-44"
              />
            </div>
            <div className="sm:col-span-7 space-y-2 text-sm">
              <p className="text-[#29243D] leading-relaxed">{report.description}</p>
              <div className="pt-2 space-y-1 text-xs text-[#6E6882]">
                <p>
                  <strong className="text-[#29243D]">Approximate location:</strong> {report.location}
                </p>
                <p>
                  <strong className="text-[#29243D]">Colour & finish:</strong> {report.color}
                </p>
                {report.identifyingFeatures && (
                  <p>
                    <strong className="text-[#29243D]">Visible features:</strong>{' '}
                    {report.identifyingFeatures}
                  </p>
                )}
                <p>
                  <strong className="text-[#29243D]">Reported by:</strong> {report.reporterName} ·{' '}
                  <span className="text-[#7C45C8] font-semibold">Private contact protected</span>
                </p>
              </div>
            </div>
          </div>

          {/* Privacy Guarantee */}
          <div className="rounded-2xl p-4 bg-gradient-to-r from-[#FDF4FA] via-[#FAF7FE] to-[#EFF8FE] border border-[#DCC5FA]/50 flex items-start gap-3">
            <EyeOff className="w-4 h-4 text-[#9652D4] shrink-0 mt-0.5" />
            <p className="text-xs text-[#6E6882] leading-relaxed">
              <strong className="text-[#29243D]">Zero-Leak Privacy Guarantee:</strong> Neither private contact details nor private ownership verification answers are shown publicly. The finder never sees your private verification answers.
            </p>
          </div>

          {submittedClaim ? (
            <div className="rounded-2xl p-5 bg-[#FAF7FE] border border-[#B77BEA] space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#7C45C8] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold text-[#29243D]">
                    Recovery Request Sent (Status: Request Sent)
                  </h3>
                  <p className="text-xs text-[#6E6882] leading-relaxed">
                    Your private verification answers are sealed from the finder. Only this sanitized readiness note is visible:
                  </p>
                  <p className="text-xs font-semibold text-[#29243D] bg-white p-3 rounded-xl border border-[#DCC5FA]/50 mt-2">
                    {submittedClaim.verificationReadiness}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('my-reports');
                  }}
                  className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold"
                >
                  Track Recovery Timeline
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 px-4 rounded-full border border-[#DCC5FA] text-xs font-semibold text-[#29243D]"
                >
                  Close
                </button>
              </div>
            </div>
          ) : !showClaimForm ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCC5FA]/40">
              {isOwnReport ? (
                <p className="text-xs text-[#6E6882]">
                  This is your own report. Manage incoming recovery requests in <strong>My Reports</strong>.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowClaimForm(true)}
                  className="candy-gradient-btn h-11 px-5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {report.type === 'found'
                    ? 'Claim This Item (Private Ownership Verification)'
                    : 'I Found This Item — Start Recovery Request'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-full border border-[#DCC5FA] text-xs font-semibold text-[#29243D] hover:bg-[#FAF7FE]"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitVerification} className="space-y-4 pt-3 border-t border-[#DCC5FA]/40">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#9652D4]" />
                <h3 className="font-display text-base font-bold text-[#29243D]">
                  Private Ownership Verification Questions
                </h3>
              </div>
              <p className="text-xs text-[#6E6882]">
                Stored in an isolated Firestore subcollection (<code className="font-mono">privateAnswers</code>) that the finder cannot read.
              </p>

              {error && (
                <p role="alert" className="text-xs font-semibold text-[#C23B9B] bg-[#FDF4FA] p-3 rounded-xl border border-[#F5A9D6]">
                  {error}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#29243D] mb-1">
                  1. {questions[0]} <span className="text-[#C23B9B]">*</span>
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={answer1}
                  onChange={(e) => setAnswer1(e.target.value)}
                  placeholder="Enter your private identifying answer…"
                  className={inputCls}
                  required
                />
              </div>

              {questions[1] && (
                <div>
                  <label className="block text-xs font-semibold text-[#29243D] mb-1">
                    2. {questions[1]}
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={answer2}
                    onChange={(e) => setAnswer2(e.target.value)}
                    placeholder="Private identifying detail…"
                    className={inputCls}
                  />
                </div>
              )}

              {questions[2] && (
                <div>
                  <label className="block text-xs font-semibold text-[#29243D] mb-1">
                    3. {questions[2]}
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={answer3}
                    onChange={(e) => setAnswer3(e.target.value)}
                    placeholder="Private identifying detail…"
                    className={inputCls}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#29243D] mb-1">
                  Additional private ownership proof (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={additionalProof}
                  onChange={(e) => setAdditionalProof(e.target.value)}
                  placeholder="Purchase receipt date, serial suffix, or distinctive interior contents (kept private)"
                  className="w-full p-3.5 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {!user && !report.isDemo ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('auth');
                    }}
                    className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold"
                  >
                    Sign In with Google to Submit
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="candy-gradient-btn h-11 px-6 rounded-full text-xs sm:text-sm font-semibold disabled:opacity-50"
                  >
                    {submitting ? 'Sealing Answers & Submitting…' : 'Submit Private Verification Request'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowClaimForm(false)}
                  className="text-xs font-semibold text-[#6E6882] hover:text-[#29243D]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
