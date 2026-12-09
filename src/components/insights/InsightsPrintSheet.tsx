import { ShieldAlert } from 'lucide-react';
import type { InterviewEvidenceItem, InterviewInsightsReport } from '../../types/validator';

interface InsightsPrintSheetProps {
  report: InterviewInsightsReport;
  evidenceById: Map<string, InterviewEvidenceItem>;
  className?: string;
}

export function InsightsPrintSheet({
  report,
  evidenceById,
  className = '',
}: InsightsPrintSheetProps) {
  return (
    <article className={`clay-card print-only-sheet p-6 sm:p-10 space-y-8 ${className}`}>
      <header className="border-b border-[#7865D9]/15 pb-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#77758D]">
          <span className="font-semibold text-[#7865D9]">
            Startup Idea Validator · Customer Interview Insights Report
          </span>
          <span>Generated {new Date(report.generatedAt).toLocaleString()}</span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#25243A]">
          {report.ideaName} — {report.scopeLabel}
        </h2>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#77758D] tabular-nums">
          <span>{report.dataset.eligibleInterviewsAnalyzed} Eligible Completed Interviews</span>
          <span aria-hidden="true">·</span>
          <span>{report.dataset.uniqueParticipantsAnalyzed} Unique Participants</span>
          <span aria-hidden="true">·</span>
          <span>{report.dataset.segmentsRepresented.length} Customer Segments</span>
          <span aria-hidden="true">·</span>
          <span>{report.verificationReport.verifiedEvidenceCount} Verified Quotes</span>
        </div>
        <div className="clay-inset px-4 py-3 flex items-start gap-2.5 text-xs text-[#25243A]">
          <ShieldAlert className="h-4 w-4 text-[#7865D9] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{report.methodologyNote}</span>
        </div>
      </header>

      {/* 1. Dataset & Methodology */}
      <section className="space-y-2">
        <h3 className="font-display text-base font-bold text-[#25243A]">
          1. Dataset Summary &amp; Limitations
        </h3>
        <div className="clay-inset p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
          <div>
            <span className="text-[#77758D] block">Completed in Scope</span>
            <strong className="text-sm text-[#25243A]">
              {report.dataset.totalCompletedInterviews}
            </strong>
          </div>
          <div>
            <span className="text-[#77758D] block">Analyzed</span>
            <strong className="text-sm text-[#25243A]">
              {report.dataset.eligibleInterviewsAnalyzed}
            </strong>
          </div>
          <div>
            <span className="text-[#77758D] block">Questions Answered</span>
            <strong className="text-sm text-[#25243A]">
              {report.dataset.answeredResponsesCount} / {report.dataset.totalQuestionsCount}
            </strong>
          </div>
          <div>
            <span className="text-[#77758D] block">Duplicates / Unverified Filtered</span>
            <strong className="text-sm text-[#25243A]">
              {report.verificationReport.duplicateSubmissionsRemoved} /{' '}
              {report.verificationReport.droppedUnverifiedReferencesCount}
            </strong>
          </div>
        </div>
        {report.dataset.sampleSizeWarning && (
          <p className="text-xs font-medium text-[#7A5210] clay-inset px-4 py-2.5">
            Sample Size Caveat: {report.dataset.sampleSizeWarning}
          </p>
        )}
      </section>

      {/* 2. Key Findings */}
      <section className="space-y-2">
        <h3 className="font-display text-base font-bold text-[#25243A]">
          2. Executive Synthesis (AI Interpretation Grounded in Stored Interviews)
        </h3>
        <p className="clay-inset p-4 text-sm text-[#25243A] leading-relaxed">
          {report.analysisSummary}
        </p>
      </section>

      {/* 3. Recurring Pain Points & Quotations */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-bold text-[#25243A]">
          3. Recurring Pain Points &amp; Supporting Evidence
        </h3>
        {report.recurringPainPoints.length === 0 ? (
          <p className="clay-inset p-4 text-xs text-[#77758D]">
            No recurring pain points detected across completed interviews in this scope.
          </p>
        ) : (
          <div className="space-y-3">
            {report.recurringPainPoints.map((pp, idx) => (
              <div key={pp.painPointId} className="clay-inset p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm text-[#25243A]">
                    {idx + 1}. {pp.title}
                  </strong>
                  <span className="font-semibold text-[#7865D9] tabular-nums">
                    {pp.participantCount}/{pp.relevantParticipantsTotal} participants ({pp.percentage}%) · Confidence: {pp.confidence}
                  </span>
                </div>
                <p className="text-[#25243A] leading-relaxed">{pp.description}</p>
                <p className="text-[#77758D]">
                  <strong>AI Interpretation:</strong> {pp.aiInterpretation}
                </p>
                <div className="space-y-1 pt-1">
                  {pp.supportingEvidenceIds.map((evId) => {
                    const ev = evidenceById.get(evId);
                    if (!ev) return null;
                    return (
                      <p key={evId} className="text-[#25243A]">
                        • <strong>{ev.participantLabel}</strong> ({ev.participantSegment}): &ldquo;{ev.supportingQuotation}&rdquo; [{ev.evidenceId}]
                      </p>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Participant Comparisons */}
      <section className="space-y-2">
        <h3 className="font-display text-base font-bold text-[#25243A]">
          4. Participant Comparison Overview
        </h3>
        {report.participantComparisons.length === 0 ? (
          <p className="clay-inset p-4 text-xs text-[#77758D]">No participants analyzed.</p>
        ) : (
          <div className="overflow-x-auto clay-inset p-3">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCD9EE] text-[#77758D]">
                  <th className="py-2 pr-3 font-semibold">Participant</th>
                  <th className="py-2 pr-3 font-semibold">Segment</th>
                  <th className="py-2 pr-3 font-semibold">Problems</th>
                  <th className="py-2 pr-3 font-semibold">Existing Tools &amp; Workarounds</th>
                  <th className="py-2 font-semibold">Adoption Signal</th>
                </tr>
              </thead>
              <tbody>
                {report.participantComparisons.map((row) => (
                  <tr key={row.interviewId} className="border-b border-[#DCD9EE]/50 align-top">
                    <td className="py-2 pr-3 font-semibold text-[#25243A]">
                      {row.participantLabel}
                    </td>
                    <td className="py-2 pr-3 text-[#77758D]">{row.customerSegment}</td>
                    <td className="py-2 pr-3 text-[#25243A]">
                      {row.problemsExperienced.join('; ') || 'None logged'}
                    </td>
                    <td className="py-2 pr-3 text-[#25243A]">
                      {[...row.existingToolsUsed, ...row.currentWorkarounds].join('; ') || '—'}
                    </td>
                    <td className="py-2 text-[#77758D]">{row.adoptionWillingness}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5. Contradictions */}
      <section className="space-y-2">
        <h3 className="font-display text-base font-bold text-[#25243A]">
          5. Contradictory Evidence &amp; Divergences
        </h3>
        {report.contradictions.length === 0 ? (
          <p className="clay-inset p-4 text-xs text-[#77758D]">
            No direct participant contradictions flagged.
          </p>
        ) : (
          <div className="space-y-2">
            {report.contradictions.map((c) => (
              <div key={c.id} className="clay-inset p-3.5 text-xs space-y-1">
                <strong className="text-[#25243A]">{c.topic}</strong>
                <p className="text-[#25243A]">
                  <strong>{c.sideA.participantLabel}:</strong> &ldquo;{c.sideA.statement}&rdquo;
                </p>
                <p className="text-[#25243A]">
                  <strong>{c.sideB.participantLabel}:</strong> &ldquo;{c.sideB.statement}&rdquo;
                </p>
                <p className="text-[#77758D]">Implication: {c.implication}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. Assumption Evaluations */}
      <section className="space-y-2">
        <h3 className="font-display text-base font-bold text-[#25243A]">
          6. Assumption Evaluations &amp; Recommended Next Steps
        </h3>
        {report.assumptionEvaluations.map((ae) => (
          <div key={ae.assumptionId} className="clay-inset p-3.5 text-xs space-y-1">
            <div className="flex flex-wrap justify-between gap-2">
              <strong className="text-[#25243A]">{ae.originalAssumption}</strong>
              <span className="font-semibold text-[#7865D9]">
                AI Recommendation: {ae.recommendedStatus} ({ae.supportingParticipants.length} support / {ae.contradictingParticipants.length} contradict)
              </span>
            </div>
            <p className="text-[#77758D]">Hypothesis: {ae.originalHypothesis}</p>
            <p className="text-[#25243A]">{ae.reasoning}</p>
          </div>
        ))}
        <ul className="clay-inset p-4 space-y-1.5 text-xs text-[#25243A]">
          {report.recommendedNextSteps.map((step, idx) => (
            <li key={idx}>
              <strong>{step.title}</strong> ({step.experimentType} · {step.targetSegment}): {step.reason}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
