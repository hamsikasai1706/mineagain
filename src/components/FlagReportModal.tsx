import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { ItemReport, ModerationFlag } from '../types/mineagain';
import { flagReportForModeration } from '../services/firestoreService';

interface FlagReportModalProps {
  report: ItemReport | null;
  onClose: () => void;
  onFlagged: () => void;
}

export const FlagReportModal: React.FC<FlagReportModalProps> = ({
  report,
  onClose,
  onFlagged,
}) => {
  const [reason, setReason] = useState<ModerationFlag['reason']>('duplicate');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!report) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (details.trim().length < 5) {
      setError('Please enter a short explanation (at least 5 characters).');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await flagReportForModeration({
        reportId: report.id,
        reportTitle: report.itemName,
        reason,
        details,
      });
      onFlagged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit moderation flag.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#29243D]/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flag-modal-title"
    >
      <div className="bg-white border border-[#DCC5FA] rounded-[26px] max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2
            id="flag-modal-title"
            className="font-display text-lg font-bold text-[#29243D] flex items-center gap-2"
          >
            <Flag className="w-4 h-4 text-[#C23B9B]" />
            Flag Listing for Review
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#FAF7FE] flex items-center justify-center hover:bg-[#F5A9D6]/30 text-[#29243D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#6E6882]">
          Report: <strong className="text-[#29243D]">{report.itemName}</strong>
        </p>

        {error && (
          <p role="alert" className="text-xs font-semibold text-[#C23B9B] bg-[#FDF4FA] p-3 rounded-xl border border-[#F5A9D6]">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="flag-reason" className="block text-xs font-semibold text-[#29243D] mb-1">
              Reason
            </label>
            <select
              id="flag-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ModerationFlag['reason'])}
              className="w-full h-10 px-3.5 rounded-2xl border border-[#DCC5FA]/70 bg-[#FAF7FE]/60 text-sm text-[#29243D]"
            >
              <option value="duplicate">Duplicate report</option>
              <option value="suspicious">Suspicious or misleading claim</option>
              <option value="personal_info_exposed">Private contact / ID info exposed publicly</option>
              <option value="spam">Spam or off-topic listing</option>
            </select>
          </div>

          <div>
            <label htmlFor="flag-details" className="block text-xs font-semibold text-[#29243D] mb-1">
              Details for moderators
            </label>
            <textarea
              id="flag-details"
              rows={3}
              maxLength={600}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain why this listing should be reviewed…"
              className="w-full p-3.5 rounded-2xl border border-[#DCC5FA]/70 bg-[#FAF7FE]/60 text-sm text-[#29243D]"
              required
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-full border border-[#DCC5FA] text-xs font-semibold text-[#29243D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? 'Submitting…' : 'Submit Flag'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
