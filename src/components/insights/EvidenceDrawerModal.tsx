import { MessageSquareQuote, UserCheck, X } from 'lucide-react';
import type { InterviewEvidenceItem, InterviewInsightsReport } from '../../types/validator';

interface EvidenceDrawerModalProps {
  evidence: InterviewEvidenceItem | null;
  report: InterviewInsightsReport | null;
  onClose: () => void;
  onSelectEvidence?: (ev: InterviewEvidenceItem) => void;
}

const CLASSIFICATION_COLOR: Record<InterviewEvidenceItem['classification'], string> = {
  'Supporting evidence': 'text-[#1F6B4E] bg-[#70B99A]/15',
  'Contradictory evidence': 'text-rose-700 bg-rose-100',
  'Neutral observation': 'text-[#5D5B74] bg-[#EBEAF5]',
  'Insufficient evidence': 'text-[#7A5210] bg-[#E9B96D]/25',
};

export function EvidenceDrawerModal({
  evidence,
  report,
  onClose,
}: EvidenceDrawerModalProps) {
  if (!evidence) return null;

  const linkedPainPoints = (report?.recurringPainPoints ?? []).filter((p) =>
    evidence.associatedPainPointIds.includes(p.painPointId) ||
    p.supportingEvidenceIds.includes(evidence.evidenceId) ||
    p.contradictoryEvidenceIds.includes(evidence.evidenceId)
  );

  const linkedAssumptions = (report?.assumptionEvaluations ?? []).filter((a) =>
    evidence.associatedAssumptionIds.includes(a.assumptionId) ||
    a.evidenceIds.includes(evidence.evidenceId)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-[#25243A]/45 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 clay-card w-full max-w-2xl max-h-[88vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[#DCD9EE] pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[#7865D9]">
                {evidence.evidenceId}
              </span>
              <span className="text-[#77758D]">·</span>
              <span
                className={`rounded-lg px-2 py-0.5 font-semibold ${
                  CLASSIFICATION_COLOR[evidence.classification]
                }`}
              >
                {evidence.classification}
              </span>
              <span className="text-[#77758D]">·</span>
              <span className="text-[#77758D]">
                {evidence.isExpressedEmotion ? 'Expressed customer emotion' : 'Behavioral signal'}:{' '}
                <strong className="text-[#25243A]">{evidence.sentimentOrSignal}</strong>
              </span>
            </div>
            <h3
              id="evidence-modal-title"
              className="font-display text-lg font-bold text-[#25243A]"
            >
              Traceable Interview Evidence Record
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evidence detail"
            className="rounded-xl p-2 text-[#77758D] hover:bg-[#EBEAF5] hover:text-[#25243A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="clay-inset p-3.5 space-y-1">
            <span className="font-semibold text-[#77758D] flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
              Participant &amp; Segment
            </span>
            <p className="font-semibold text-[#25243A] text-sm">{evidence.participantLabel}</p>
            <p className="text-[#77758D]">{evidence.participantSegment}</p>
          </div>
          <div className="clay-inset p-3.5 space-y-1">
            <span className="font-semibold text-[#77758D]">Source Reference</span>
            <p className="font-mono text-xs text-[#25243A] break-all">{evidence.sourceRefId}</p>
            <p className="text-[#77758D]">
              Interview ID: <span className="font-mono">{evidence.interviewId}</span>
            </p>
          </div>
        </div>

        <div className="clay-panel p-4 space-y-1.5">
          <span className="text-xs font-semibold text-[#7865D9]">Original Interview Question</span>
          <p className="text-sm font-medium text-[#25243A] leading-relaxed">
            {evidence.originalQuestion}
          </p>
        </div>

        <div className="clay-inset p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1F6B4E] flex items-center gap-1.5">
              <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
              Verbatim Supporting Quotation
            </span>
            <span className="text-[11px] text-[#77758D]">Verified directly from stored response</span>
          </div>
          <blockquote className="text-sm text-[#25243A] italic leading-relaxed">
            &ldquo;{evidence.supportingQuotation}&rdquo;
          </blockquote>
        </div>

        <div className="clay-inset p-4 space-y-1.5">
          <span className="text-xs font-semibold text-[#77758D]">
            Complete Exact Recorded Response
          </span>
          <p className="text-xs text-[#25243A] leading-relaxed whitespace-pre-wrap">
            {evidence.exactResponse}
          </p>
        </div>

        {(linkedPainPoints.length > 0 || linkedAssumptions.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="clay-inset p-3.5 space-y-1.5">
              <span className="font-semibold text-[#25243A]">Linked Pain Points</span>
              {linkedPainPoints.length === 0 ? (
                <p className="text-[#77758D]">None linked directly.</p>
              ) : (
                <ul className="space-y-1 text-[#77758D]">
                  {linkedPainPoints.map((p) => (
                    <li key={p.painPointId} className="text-[#25243A]">
                      • {p.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="clay-inset p-3.5 space-y-1.5">
              <span className="font-semibold text-[#25243A]">Linked Assumptions</span>
              {linkedAssumptions.length === 0 ? (
                <p className="text-[#77758D]">None linked directly.</p>
              ) : (
                <ul className="space-y-1 text-[#77758D]">
                  {linkedAssumptions.map((a) => (
                    <li key={a.assumptionId} className="text-[#25243A]">
                      • {a.originalAssumption}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="clay-btn-primary px-5 py-2 text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
