import { buildDeterministicObservations } from "./evaluation.ts";
import type { ExecutiveFeedbackEvidence, ExecutiveFeedbackPoint, MeetingState } from "./types.ts";

const decisionLabels = { approved: "Approved", conditional: "Conditional", declined: "Declined", "no-decision": "No decision recorded" };
const clarityLabels = { clear: "Clear", "partly-clear": "Partly clear", unclear: "Unclear", "not-stated": "Not stated" };

function Evidence({ items }: { items: ExecutiveFeedbackEvidence[] }) {
  return <ul className="feedback-evidence">{items.map((item, index) => <li key={`${item.eventId}:${index}`}>
    <blockquote>“{item.quote}”</blockquote>
    <small>{item.speaker === "presenter" ? "Presenter" : "Executive"} · <a href={`#transcript-${encodeURIComponent(item.turnId)}`}>Recorded transcript event {item.eventId}</a></small>
  </li>)}</ul>;
}

function Points({ title, items }: { title: string; items: ExecutiveFeedbackPoint[] }) {
  if (!items.length) return null;
  return <section className="feedback-section"><h3>{title}</h3><ul>{items.map((item, index) => <li key={`${title}-${index}`}><p>{item.text}</p><Evidence items={item.evidence} /></li>)}</ul></section>;
}

export default function Debrief({ state }: { state: MeetingState }) {
  const observations = buildDeterministicObservations(state);
  const feedback = state.feedback.assessment;
  const conclusion = [...state.eventLog].reverse().find((event) => event.type === "conclusion-signalled");
  const duration = `${Math.floor(observations.durationSeconds / 60)}:${String(observations.durationSeconds % 60).padStart(2, "0")}`;

  return <section className="card debrief" aria-labelledby="debrief-title" aria-live="polite">
    <div className="section-heading"><div><p className="eyebrow">Meeting debrief</p><h2 id="debrief-title">{observations.outcome === "completed" ? "Meeting completed" : "Meeting incomplete"}</h2></div><span>{duration} elapsed</span></div>
    <div className="debrief-facts">
      <p><strong>Meeting objective</strong><br />{state.objective}</p>
      <p><strong>Proposal</strong><br /><b>{state.proposalTitle}</b><br />{state.proposalContext}</p>
      {state.background && <p><strong>Background</strong><br />{state.background}</p>}
      {state.constraints && <p><strong>Constraints</strong><br />{state.constraints}</p>}
      <p><strong>Structured executive takeaway</strong><br />{typeof conclusion?.details.takeaway === "string" ? conclusion.details.takeaway : "No valid executive conclusion was recorded."}</p>
    </div>
    <p className="diagnostics-note">Meeting completion means the closing exchange completed; it does not mean the proposal was approved.</p>

    <section className="feedback-card">
      <h3>Simulated executive’s assessment</h3>
      <p className="diagnostics-note">This is Alex’s subjective impression from the rehearsal, not an independent or objective assessment.</p>
      {state.feedback.status === "pending" && <p role="status">Checking quoted evidence against the completed transcript…</p>}
      {state.feedback.limitation && state.feedback.status !== "pending" && <p className="feedback-limitation" role="status">{state.feedback.limitation}</p>}
      <p className="debrief-metrics" aria-label="Feedback validation metrics">
        Feedback: {state.feedback.status.replaceAll("-", " ")}
        {state.feedback.metrics.latencyMs !== null && ` · ${(state.feedback.metrics.latencyMs / 1000).toFixed(2)}s after conclusion`}
        {state.feedback.metrics.submittedEvidenceCount > 0 && ` · ${state.feedback.metrics.matchedEvidenceCount}/${state.feedback.metrics.submittedEvidenceCount} quotations matched`}
      </p>
      {feedback?.overallImpression && <section className="feedback-section"><h3>Overall impression</h3><p>{feedback.overallImpression.text}</p><Evidence items={feedback.overallImpression.evidence} /></section>}
      {feedback && <>
        {feedback.confidence && <section className="feedback-section"><h3>Assessment confidence</h3><p><strong>{feedback.confidence.level}:</strong> {feedback.confidence.rationale}</p><Evidence items={feedback.confidence.evidence} /></section>}
        {feedback.decision && <section className="feedback-section feedback-priority"><h3>Executive decision</h3><p><strong>{decisionLabels[feedback.decision.value]}:</strong> {feedback.decision.rationale}</p><Evidence items={feedback.decision.evidence} /></section>}
        <Points title="Strongest moment" items={feedback.strongestArguments} />
        <Points title="Unresolved concerns" items={feedback.unresolvedConcerns} />
        <Points title="Next improvement" items={feedback.improvements.slice(0, 1)} />
        <Points title="Other actionable improvements" items={feedback.improvements.slice(1)} />
        <Points title="Weak or unsupported arguments" items={feedback.weakOrUnsupportedArguments} />
        <section className="feedback-section">
          <h3>How the pitch came across</h3>
          {feedback.dimensions.directness && <p><strong>Directness and clarity:</strong> {feedback.dimensions.directness.assessment}<Evidence items={feedback.dimensions.directness.evidence} /></p>}
          {feedback.dimensions.evidenceStrength && <p><strong>Strength of evidence:</strong> {feedback.dimensions.evidenceStrength.assessment}<Evidence items={feedback.dimensions.evidenceStrength.evidence} /></p>}
          {feedback.dimensions.concision && <p><strong>Concision:</strong> {feedback.dimensions.concision.assessment}<Evidence items={feedback.dimensions.concision.evidence} /></p>}
          {feedback.dimensions.responsiveness && <p><strong>Responsiveness:</strong> {feedback.dimensions.responsiveness.assessment}<Evidence items={feedback.dimensions.responsiveness.evidence} /></p>}
          {feedback.dimensions.closingAskClarity && <p><strong>Closing ask ({clarityLabels[feedback.dimensions.closingAskClarity.level]}):</strong> {feedback.dimensions.closingAskClarity.assessment}<Evidence items={feedback.dimensions.closingAskClarity.evidence} /></p>}
        </section>
        {feedback.strongerClosingAsk && <section className="feedback-section"><h3>A stronger closing ask</h3><blockquote>“{feedback.strongerClosingAsk.text}”</blockquote><Evidence items={feedback.strongerClosingAsk.evidence} /></section>}
      </>}
    </section>

    <section className="feedback-section deterministic-observations">
      <h3>Recorded meeting observations</h3>
      <p>{observations.transcript.eligibleCompletedTurns} completed transcript turns · {observations.transcript.interruptedTurnIds.length} interrupted · {observations.transcript.unfinishedTurnIds.length} unfinished</p>
      <h4>Executive concerns raised</h4>
      {observations.concerns.length ? <ul>{observations.concerns.map((concern) => <li key={concern.id}>{concern.concern} <small>· {concern.presenterTurnIdsAfterRaised.length} presenter turn(s) followed; this count does not indicate that the concern was answered or resolved.</small></li>)}</ul> : <p>No structured executive concerns were recorded.</p>}
    </section>
  </section>;
}
