import type {
  ClosingAskClarity,
  ExecutiveDecision,
  ExecutiveFeedback,
  ExecutiveFeedbackEvidence,
  ExecutiveFeedbackPoint,
  FeedbackStatus,
  MeetingEvent,
  MeetingState,
  ConcernCategory,
  TranscriptTurn,
} from "./types.ts";

export const FEEDBACK_GRACE_MS = 8_000;

export interface DeterministicConcern {
  id: string;
  area: ConcernCategory;
  concern: string;
  raisedAt: string;
  presenterTurnIdsAfterRaised: string[];
  executiveTurnIdsAfterRaised: string[];
}
export interface DeterministicMeetingObservations {
  outcome: "completed" | "incomplete" | "not-started";
  durationSeconds: number;
  startedAt: number | null;
  endedAt: string | null;
  objectives: Array<{ objective: string; eventId: string; timestamp: string }>;
  finalObjective: string;
  proposalContext: string;
  concerns: DeterministicConcern[];
  closingAskRecorded: boolean;
  closingAskTurnIds: string[];
  transcript: {
    totalRecordedTurns: number;
    eligibleCompletedTurns: number;
    interruptedTurnIds: string[];
    unfinishedTurnIds: string[];
    activePartial: boolean;
    complete: boolean;
  };
}

export interface FeedbackValidation {
  status: FeedbackStatus;
  assessment: ExecutiveFeedback | null;
  submittedEvidenceCount: number;
  matchedEvidenceCount: number;
  pendingEvidenceCount: number;
  rejectedEvidenceCount: number;
  limitation: string | null;
}

const liveTurns = (state: MeetingState): TranscriptTurn[] => {
  const superseded = new Set(state.turns.flatMap((turn) => turn.replacesEventId ? [turn.replacesEventId] : []));
  return state.turns.filter((turn) => !superseded.has(turn.id));
};
const timestamp = (event: MeetingEvent): number => Date.parse(event.timestamp);

export function buildDeterministicObservations(state: MeetingState): DeterministicMeetingObservations {
  const currentTurns = liveTurns(state);
  const eventByTurn = new Map<string, MeetingEvent>();
  for (const event of state.eventLog) {
    const turnId = event.details.turnId;
    if (event.type === "transcript-turn-completed" && typeof turnId === "string" && event.details.supersededByTurnId === undefined) {
      eventByTurn.set(turnId, event);
    }
  }
  const objectives = state.eventLog
    .filter((event) => event.type === "objective-changed" && typeof event.details.objective === "string")
    .map((event) => ({ objective: String(event.details.objective), eventId: event.id, timestamp: event.timestamp }));
  const concernEvents = state.eventLog.filter((event) => event.type === "executive-objection-raised");
  const concerns = state.concerns.map((concern) => {
    const raisedEvent = concernEvents.find((event) => event.id === concern.sourceEventId);
    const raisedAt = raisedEvent ? timestamp(raisedEvent) : Date.parse(concern.raisedAt);
    const after = currentTurns.filter((turn) => {
      const event = eventByTurn.get(turn.id);
      return event && timestamp(event) > raisedAt;
    });
    return {
      id: concern.id, area: concern.area, concern: concern.concern, raisedAt: concern.raisedAt,
      // Chronological response observations do not assert that a response addressed or resolved a concern.
      presenterTurnIdsAfterRaised: after.filter((turn) => turn.speaker === "user").map((turn) => turn.id),
      executiveTurnIdsAfterRaised: after.filter((turn) => turn.speaker === "assistant").map((turn) => turn.id),
    };
  });
  const closingEvent = state.eventLog.find((item) => item.type === "closing-requested" || item.type === "closing-context-delivered");
  const closingAskTurnIds = currentTurns.filter((turn) => {
    if (turn.speaker !== "user" || turn.status !== "completed") return false;
    const event = eventByTurn.get(turn.id);
    return Boolean(event && closingEvent && timestamp(event) >= timestamp(closingEvent));
  }).map((turn) => turn.id);
  const interruptedTurnIds = currentTurns.filter((turn) => turn.status === "interrupted").map((turn) => turn.id);
  const unfinishedTurnIds = currentTurns.filter((turn) => turn.status === "unfinished").map((turn) => turn.id);
  const completion = [...state.eventLog].reverse().find((event) => event.type === "meeting-completed");
  const terminal = completion ?? [...state.eventLog].reverse().find((event) => event.type === "session-ended" || event.type === "experience-expired");
  const terminalAt = terminal ? Date.parse(terminal.timestamp) : Number.NaN;
  const durationSeconds = state.experienceStartedAt === null ? 0
    : Number.isFinite(terminalAt) ? Math.max(0, Math.floor((terminalAt - state.experienceStartedAt) / 1000))
      : state.elapsedSeconds;
  return {
    outcome: state.phase === "completed" ? "completed" : state.experienceStartedAt === null ? "not-started" : "incomplete",
    durationSeconds,
    startedAt: state.experienceStartedAt,
    endedAt: terminal?.timestamp ?? null,
    objectives,
    finalObjective: state.objective,
    proposalContext: state.proposalContext,
    concerns,
    closingAskRecorded: closingAskTurnIds.length > 0,
    closingAskTurnIds,
    transcript: {
      totalRecordedTurns: currentTurns.length,
      eligibleCompletedTurns: currentTurns.filter((turn) => turn.status === "completed").length,
      interruptedTurnIds,
      unfinishedTurnIds,
      activePartial: Boolean(state.activeTurn?.text),
      complete: !state.activeTurn?.text && interruptedTurnIds.length === 0 && unfinishedTurnIds.length === 0,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function text(value: unknown, max = 320): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}
function normalizeQuote(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[\p{P}]/gu, " ").replace(/\s+/gu, " ").trim();
}

function eventIndex(state: MeetingState): Map<string, MeetingEvent> {
  const result = new Map<string, MeetingEvent>();
  for (const event of state.eventLog) {
    if (event.type === "transcript-turn-completed" && typeof event.details.turnId === "string") result.set(event.details.turnId, event);
  }
  return result;
}

function matchQuote(
  quote: string,
  expectedSpeaker: "presenter" | "executive",
  state: MeetingState,
): { matched: ExecutiveFeedbackEvidence | null; pending: boolean; ambiguous: boolean } {
  const normalizedQuote = normalizeQuote(quote);
  if (!normalizedQuote) return { matched: null, pending: false, ambiguous: false };
  const eventForTurn = eventIndex(state);
  const live = liveTurns(state);
  const matches: Array<{ turn: TranscriptTurn; event: MeetingEvent }> = [];
  for (const turn of live) {
    if (turn.status !== "completed" || !turn.completed || turn.interrupted) continue;
    const event = eventForTurn.get(turn.id);
    if (!event || event.details.supersededByTurnId !== undefined) continue;
    const speaker = turn.speaker === "user" ? "presenter" : "executive";
    if (speaker === expectedSpeaker && normalizeQuote(turn.text).includes(normalizedQuote)) matches.push({ turn, event });
  }
  if (matches.length > 1) return { matched: null, pending: false, ambiguous: true };
  if (matches.length === 1) {
    const { turn, event } = matches[0];
    return {
      matched: { eventId: event.id, turnId: turn.id, speaker: expectedSpeaker, quote },
      pending: false,
      ambiguous: false,
    };
  }
  return { matched: null, pending: true, ambiguous: false };
}

function citations(value: unknown, state: MeetingState, count: { submitted: number; matched: number; pending: number; rejected: number }): ExecutiveFeedbackEvidence[] {
  if (!Array.isArray(value)) return [];
  const accepted: ExecutiveFeedbackEvidence[] = [];
  for (const item of value.slice(0, 5)) {
    if (!isRecord(item)) { count.rejected += 1; continue; }
    const quote = text(item.quote, 600);
    const speaker = item.speaker;
    if (!quote || (speaker !== "presenter" && speaker !== "executive")) { count.rejected += 1; continue; }
    count.submitted += 1;
    const match = matchQuote(quote, speaker, state);
    if (match.matched) { accepted.push(match.matched); count.matched += 1; }
    else if (match.ambiguous) count.rejected += 1;
    else count.pending += 1;
  }
  return accepted;
}

function parsePoint(value: unknown, state: MeetingState, counters: { submitted: number; matched: number; pending: number; rejected: number }): ExecutiveFeedbackPoint | null {
  if (!isRecord(value)) return null;
  const statement = text(value.text);
  const evidence = citations(value.evidence, state, counters);
  return statement && evidence.length ? { text: statement, evidence } : null;
}

function parseDimension(value: unknown, state: MeetingState, counters: { submitted: number; matched: number; pending: number; rejected: number }): { assessment: string; evidence: ExecutiveFeedbackEvidence[] } | null {
  if (!isRecord(value)) return null;
  const assessment = text(value.assessment, 240);
  const evidence = citations(value.evidence, state, counters);
  return assessment && evidence.length ? { assessment, evidence } : null;
}

function parsePoints(value: unknown, state: MeetingState, counters: { submitted: number; matched: number; pending: number; rejected: number }, maximum = 3, requiredSpeaker?: "presenter" | "executive"): ExecutiveFeedbackPoint[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, maximum).flatMap((item) => {
    const point = parsePoint(item, state, counters);
    if (point && requiredSpeaker && !point.evidence.some((evidence) => evidence.speaker === requiredSpeaker)) {
      counters.rejected += point.evidence.length;
      return [];
    }
    return point ? [point] : [];
  });
}

export function validateExecutiveFeedback(candidate: unknown, state: MeetingState, expired = false): FeedbackValidation {
  const counters = { submitted: 0, matched: 0, pending: 0, rejected: 0 };
  if (!isRecord(candidate)) {
    return { status: "unavailable", assessment: null, submittedEvidenceCount: 0, matchedEvidenceCount: 0, pendingEvidenceCount: 0, rejectedEvidenceCount: 0, limitation: "The executive did not return structured feedback." };
  }
  const overallImpression = parsePoint(candidate.overallImpression, state, counters) ?? undefined;
  const strongestArguments = parsePoints(candidate.strongestArguments, state, counters, 3, "presenter");
  const weakOrUnsupportedArguments = parsePoints(candidate.weakOrUnsupportedArguments, state, counters, 3, "presenter");
  const unresolvedConcerns = parsePoints(candidate.unresolvedConcerns, state, counters, 5, "executive");
  const rawDimensions = isRecord(candidate.dimensions) ? candidate.dimensions : {};
  const directness = parseDimension(rawDimensions.directness, state, counters) ?? undefined;
  const evidenceStrength = parseDimension(rawDimensions.evidenceStrength, state, counters) ?? undefined;
  const concision = parseDimension(rawDimensions.concision, state, counters) ?? undefined;
  const responsiveness = parseDimension(rawDimensions.responsiveness, state, counters) ?? undefined;
  const askDimension = parseDimension(rawDimensions.closingAskClarity, state, counters);
  const askLevel = isRecord(rawDimensions.closingAskClarity) ? rawDimensions.closingAskClarity.level : null;
  const closingAskClarity = askDimension && askDimension.evidence.some((evidence) => evidence.speaker === "presenter") && (askLevel === "clear" || askLevel === "partly-clear" || askLevel === "unclear" || askLevel === "not-stated")
    ? { ...askDimension, level: askLevel as ClosingAskClarity }
    : undefined;
  let decision: ExecutiveFeedback["decision"];
  if (isRecord(candidate.decision)) {
    const rawDecision = candidate.decision.value;
    const rationale = text(candidate.decision.rationale, 240);
    const validDecision: ExecutiveDecision | null = rawDecision === "approved" || rawDecision === "conditional" || rawDecision === "declined" || rawDecision === "no-decision" ? rawDecision : null;
    const evidence = citations(candidate.decision.evidence, state, counters);
    if (validDecision && rationale && evidence.some((item) => item.speaker === "executive")) decision = { value: validDecision, rationale, evidence };
  }
  const improvements = parsePoints(candidate.improvements, state, counters);
  let confidence: ExecutiveFeedback["confidence"];
  if (isRecord(candidate.confidence)) {
    const level = candidate.confidence.level;
    const rationale = text(candidate.confidence.rationale, 240);
    const evidence = citations(candidate.confidence.evidence, state, counters);
    if ((level === "low" || level === "medium" || level === "high") && rationale && evidence.length) confidence = { level, rationale, evidence };
  }
  let strongerClosingAsk: ExecutiveFeedback["strongerClosingAsk"];
  if (isRecord(candidate.strongerClosingAsk)) {
    const suggestion = text(candidate.strongerClosingAsk.text, 320);
    const evidence = citations(candidate.strongerClosingAsk.evidence, state, counters);
    if (suggestion && evidence.some((item) => item.speaker === "presenter")) strongerClosingAsk = { text: suggestion, evidence };
  }
  const dimensions: ExecutiveFeedback["dimensions"] = { directness, evidenceStrength, concision, responsiveness, closingAskClarity };
  const assessment: ExecutiveFeedback = {
    confidence,
    overallImpression,
    strongestArguments,
    weakOrUnsupportedArguments,
    unresolvedConcerns,
    dimensions,
    decision,
    improvements,
    strongerClosingAsk,
  };
  const hasContent = Boolean(confidence || overallImpression || strongestArguments.length || weakOrUnsupportedArguments.length || unresolvedConcerns.length || directness || evidenceStrength || concision || responsiveness || closingAskClarity || decision || improvements.length || strongerClosingAsk);
  const complete = Boolean(confidence && overallImpression && directness && evidenceStrength && concision && responsiveness && closingAskClarity && decision && improvements.length === 3 && strongerClosingAsk);
  const pending = counters.pending > 0 && !expired;
  const status: FeedbackStatus = pending ? "pending" : complete && counters.rejected === 0 && counters.pending === 0 ? "available" : hasContent ? "partial" : "unavailable";
  const limitation = status === "available" ? null
    : status === "pending" ? "Waiting briefly for matching completed transcript turns."
    : status === "partial" ? "Some feedback fields or evidence could not be verified; only supported sections are shown."
    : "Executive feedback was missing or could not be supported by the recorded transcript.";
  return {
    status,
    assessment: hasContent ? assessment : null,
    submittedEvidenceCount: counters.submitted,
    matchedEvidenceCount: counters.matched,
    pendingEvidenceCount: counters.pending,
    rejectedEvidenceCount: counters.rejected,
    limitation,
  };
}
