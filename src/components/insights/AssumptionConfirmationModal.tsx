import { ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  VALIDATION_STATUSES,
  type AssumptionEvaluation,
  type InterviewEvidenceItem,
  type ValidationItem,
  type ValidationStatus,
} from '../../types/validator';

interface AssumptionConfirmationModalProps {
  open: boolean;
  validationItem: ValidationItem | null;
  evaluation: AssumptionEvaluation | null;
  evidenceById: Map<string, InterviewEvidenceItem>;
  confirmerLabel: string;
  initialTargetStatus?: ValidationStatus;
  onClose: () => void;
  onConfirm: (params: {
    newStatus: ValidationStatus;
    reason: string;
  }) => void;
}

export function AssumptionConfirmationModal({
  open,
  validationItem,
  evaluation,
  evidenceById,
  confirmerLabel,
  initialTargetStatus,
  onClose,
  onConfirm,
}: AssumptionConfirmationModalProps) {
  const [selectedStatus, setSelectedStatus] = useState<ValidationStatus>('Testing');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open || !validationItem) return;
    setSelectedStatus(
      initialTargetStatus ?? evaluation?.recommendedStatus ?? validationItem.status
    );
    setReason('');
  }, [open, validationItem, evaluation, initialTargetStatus]);

  if (!open || !validationItem) return null;

  const supportingEvs = (evaluation?.supportingEvidenceIds ?? [])
    .map((id) => evidenceById.get(id))
    .filter((ev): ev is InterviewEvidenceItem => Boolean(ev));

  const contradictoryEvs = (evaluation?.contradictoryEvidenceIds ?? [])
    .map((id) => evidenceById.get(id))
    .filter((ev): ev is InterviewEvidenceItem => Boolean(ev));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onConfirm({
      newStatus: selectedStatus,
      reason:
        reason.trim() ||
        `Human-confirmed status update from "${validationItem.status}" to "${selectedStatus}".`,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-assumption-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-[#25243A]/45 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 clay-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DCD9EE] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#7865D9]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Human-Confirmed Status Change · Audit Logged</span>
            </div>
            <h3
              id="confirm-assumption-title"
              className="font-display text-lg font-bold text-[#25243A]"
            >
              Confirm Validation Status Update
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="rounded-xl p-2 text-[#77758D] hover:bg-[#EBEAF5] hover:text-[#25243A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Preserved Original Assumption & Hypothesis */}
        <div className="clay-inset p-4 space-y-2 text-xs">
          <div>
            <span className="font-semibold text-[#77758D]">
              Original Assumption (Preserved Verbatim)
            </span>
            <p className="text-sm font-semibold text-[#25243A] mt-0.5">
              {validationItem.assumption}
            </p>
          </div>
          <div>
            <span className="font-semibold text-[#77758D]">
              Original Falsifiable Hypothesis (Preserved Verbatim)
            </span>
            <p className="text-[#25243A] mt-0.5 leading-relaxed">
              {validationItem.hypothesis}
            </p>
          </div>
        </div>

        {/* AI Recommendation & Evidence Summary */}
        {evaluation && (
          <div className="clay-panel p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#25243A]">
                AI Evidence Review (Recommendation Only)
              </span>
              <span className="font-semibold text-[#7865D9] tabular-nums">
                AI recommends: {evaluation.recommendedStatus} · {evaluation.supportingParticipants.length} supporting /{' '}
                {evaluation.contradictingParticipants.length} contradicting
              </span>
            </div>
            <p className="text-[#77758D] leading-relaxed">{evaluation.reasoning}</p>

            {(supportingEvs.length > 0 || contradictoryEvs.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="clay-inset p-3 space-y-1.5">
                  <span className="font-semibold text-[#1F6B4E]">
                    Supporting Excerpts ({supportingEvs.length})
                  </span>
                  {supportingEvs.length === 0 ? (
                    <p className="text-[#77758D]">None linked.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {supportingEvs.slice(0, 3).map((ev) => (
                        <li key={ev.evidenceId} className="text-[#25243A]">
                          <strong>{ev.participantLabel}:</strong> &ldquo;{ev.supportingQuotation}&rdquo;
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="clay-inset p-3 space-y-1.5">
                  <span className="font-semibold text-rose-700">
                    Contradicting Excerpts ({contradictoryEvs.length})
                  </span>
                  {contradictoryEvs.length === 0 ? (
                    <p className="text-[#77758D]">None linked.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {contradictoryEvs.slice(0, 3).map((ev) => (
                        <li key={ev.evidenceId} className="text-[#25243A]">
                          <strong>{ev.participantLabel}:</strong> &ldquo;{ev.supportingQuotation}&rdquo;
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="clay-inset px-4 py-3 flex items-start gap-2.5 text-xs text-[#25243A]">
          <ShieldAlert className="h-4 w-4 text-[#7865D9] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Current status is <strong>{validationItem.status}</strong>. Inspect the evidence above
            and choose the status you confirm as founder. This decision is recorded in the immutable
            audit trail under <strong>{confirmerLabel}</strong>.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="confirm-status-select"
              className="block text-xs font-semibold text-[#25243A]"
            >
              Confirmed Validation Status *
            </label>
            <select
              id="confirm-status-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as ValidationStatus)}
              className="clay-input w-full px-3.5 py-2.5 text-sm font-medium"
            >
              {VALIDATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#25243A]">
              Audit Sign-Off Identity
            </span>
            <div className="clay-inset px-3.5 py-2.5 text-xs text-[#77758D] truncate">
              {confirmerLabel}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirm-status-reason"
            className="block text-xs font-semibold text-[#25243A]"
          >
            Confirmation Rationale / Evidence Note
          </label>
          <textarea
            id="confirm-status-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Summarize why the interviewed evidence supports, challenges, or needs more testing..."
            className="clay-input w-full px-3.5 py-2 text-sm resize-y"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="clay-btn-secondary px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="clay-btn-primary px-5 py-2 text-xs font-semibold"
          >
            Confirm &amp; Record Audit Entry
          </button>
        </div>
      </form>
    </div>
  );
}
