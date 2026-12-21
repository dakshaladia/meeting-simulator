import type { MeetingEvent, MeetingState, ObjectionArea, TranscriptTurn } from "./types.ts";

export type ConcernAssessmentStatus = "addressed" | "partially-addressed" | "unresolved" | "insufficient-evidence";
export type EvaluationScore = 1 | 2 | 3 | null;
export type EvaluationCriterionId = "directness" | "evidence" | "concision" | "responsiveness" | "closing-ask";

export interface EvaluationEvidence {
  eventId: string;
  quote: string;
}

export interface CriterionAssessment {
  id: EvaluationCriterionId;
  score: EvaluationScore;
  rationale: string;
  evidence: EvaluationEvidence[];
  confidence: number;
  improvement: string;
}

export interface ConcernAssessment {
  concernId: string;
  status: ConcernAssessmentStatus;
  rationale: string;
  evidence: EvaluationEvidence[];
}

export interface SemanticEvaluation {
  criteria: CriterionAssessment[];
  concerns: ConcernAssessment[];
  strengths: string[];
  prioritizedImprovements: string[];
  executiveTakeaway: string;
  strongerClosingAsk: string | null;
}

export interface DeterministicConcern {
  id: string;
  area: ObjectionArea;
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

export interface ValidatedEvaluation {
  evaluation: SemanticEvaluation;
  rejectedEvidence: Array<{ path: string; eventId: string; reason: string }>;
  invalidAssessmentPaths: string[];
}

const liveTurns = (state: MeetingState): TranscriptTurn[] => {
  const superseded = new Set(state.turns.flatMap((turn) => turn.replacesEventId ? [turn.replacesEventId] : []));
  return state.turns.filter((turn) => !superseded.has(turn.id));
};

const turnTimestamp = (event: MeetingEvent): number => Date.parse(event.timestamp);

export function buildDeterministicObservations(state: MeetingState): DeterministicMeetingObservations {
  const currentTurns = liveTurns(state);
  const turnEvents = state.eventLog.filter((event) => event.type === "transcript-turn-completed");
  const eventByTurn = new Map<string, MeetingEvent>();
  for (const event of turnEvents) {
    const turnId = event.details.turnId;
    if (typeof turnId === "string" && event.details.supersededByTurnId === undefined) eventByTurn.set(turnId, event);
  }
  const objectives = state.eventLog
    .filter((event) => event.type === "objective-changed" && typeof event.details.objective === "string")
    .map((event) => ({ objective: String(event.details.objective), eventId: event.id, timestamp: event.timestamp }));
  const startedAt = state.experienceStartedAt;
  const durationSeconds = startedAt === null ? 0 : state.elapsedSeconds;
  const concernEvents = state.eventLog.filter((event) => event.type === "executive-objection-raised");
  const concerns = state.concerns.map((concern) => {
    const raisedEvent = concernEvents.find((event) => event.id === concern.sourceEventId);
    const raisedMs = raisedEvent ? turnTimestamp(raisedEvent) : Date.parse(concern.raisedAt);
    const after = currentTurns.filter((turn) => {
      const event = eventByTurn.get(turn.id);
      return event && turnTimestamp(event) > raisedMs;
    });
    return {
      id: concern.id,
      area: concern.area,
      concern: concern.concern,
      raisedAt: concern.raisedAt,
      // These are chronological observations only. They do not indicate relevance or resolution.
      presenterTurnIdsAfterRaised: after.filter((turn) => turn.speaker === "user").map((turn) => turn.id),
      executiveTurnIdsAfterRaised: after.filter((turn) => turn.speaker === "assistant").map((turn) => turn.id),
    };
  });
  const closingAskTurnIds = currentTurns.filter((turn) => {
    if (turn.speaker !== "user" || turn.status !== "completed") return false;
    const event = eventByTurn.get(turn.id);
    if (!event) return false;
    const closingEvent = state.eventLog.find((item) => item.type === "closing-requested" || item.type === "closing-context-delivered");
    return Boolean(closingEvent && turnTimestamp(event) >= turnTimestamp(closingEvent));
  }).map((turn) => turn.id);
  const interruptedTurnIds = currentTurns.filter((turn) => turn.status === "interrupted").map((turn) => turn.id);
  const unfinishedTurnIds = currentTurns.filter((turn) => turn.status === "unfinished").map((turn) => turn.id);
  const eligibleCompletedTurns = currentTurns.filter((turn) => turn.status === "completed").length;
  const terminalEvent = [...state.eventLog].reverse().find((event) => event.type === "session-ended" || event.type === "experience-expired");
  return {
    outcome: state.phase === "completed" ? "completed" : state.experienceStartedAt === null ? "not-started" : "incomplete",
    durationSeconds,
    startedAt,
    endedAt: terminalEvent?.timestamp ?? null,
    objectives,
    finalObjective: state.objective,
    concerns,
    closingAskRecorded: closingAskTurnIds.length > 0,
    closingAskTurnIds,
    transcript: {
      totalRecordedTurns: currentTurns.length,
      eligibleCompletedTurns,
      interruptedTurnIds,
      unfinishedTurnIds,
      activePartial: Boolean(state.activeTurn?.text),
      complete: !state.activeTurn?.text && interruptedTurnIds.length === 0 && unfinishedTurnIds.length === 0,
    },
  };
}

function citationIsValid(citation: EvaluationEvidence, byId: Map<string, TranscriptTurn>, allowedSpeakers?: Set<TranscriptTurn["speaker"]>): string | null {
  const turn = byId.get(citation.eventId);
  if (!turn) return "unknown-or-superseded-event";
  if (turn.status !== "completed" || !turn.completed || turn.interrupted) return "turn-is-not-completed";
  if (allowedSpeakers && !allowedSpeakers.has(turn.speaker)) return "wrong-speaker";
  if (!citation.quote.trim() || !turn.text.includes(citation.quote)) return "quote-does-not-match-recorded-text";
  return null;
}

/** Drops invalid citations and nulls assessments that have no remaining transcript evidence. */
export function validateEvaluation(state: MeetingState, input: SemanticEvaluation): ValidatedEvaluation {
  const active = liveTurns(state).filter((turn) => turn.status === "completed" && turn.completed && !turn.interrupted);
  const byId = new Map(active.map((turn) => [turn.id, turn]));
  const rejectedEvidence: ValidatedEvaluation["rejectedEvidence"] = [];
  const invalidAssessmentPaths: string[] = [];
  const clean = (items: EvaluationEvidence[], path: string, allowed?: Set<TranscriptTurn["speaker"]>): EvaluationEvidence[] => {
    const accepted: EvaluationEvidence[] = [];
    const seen = new Set<string>();
    items.forEach((citation, index) => {
      const reason = citationIsValid(citation, byId, allowed);
      if (reason) rejectedEvidence.push({ path: `${path}[${index}]`, eventId: citation.eventId, reason });
      else if (!seen.has(`${citation.eventId}\u0000${citation.quote}`)) {
        seen.add(`${citation.eventId}\u0000${citation.quote}`);
        accepted.push(citation);
      }
    });
    return accepted;
  };
  const criteria = input.criteria.map((criterion, index) => {
    const path = `criteria[${index}]`;
    const evidence = clean(criterion.evidence, `${path}.evidence`);
    const valid = evidence.length > 0 && criterion.score !== null;
    if (!valid) invalidAssessmentPaths.push(path);
    return { ...criterion, score: valid ? criterion.score : null, evidence, confidence: valid ? criterion.confidence : 0 };
  });
  const concerns = input.concerns.map((concern, index) => {
    const path = `concerns[${index}]`;
    const evidence = clean(concern.evidence, `${path}.evidence`);
    const hasPresenterEvidence = evidence.some((item) => byId.get(item.eventId)?.speaker === "user");
    const valid = evidence.length > 0 && (concern.status === "unresolved" || concern.status === "insufficient-evidence" || hasPresenterEvidence);
    if (!valid) invalidAssessmentPaths.push(path);
    return { ...concern, status: valid ? concern.status : "insufficient-evidence" as const, evidence };
  });
  return { evaluation: { ...input, criteria, concerns }, rejectedEvidence, invalidAssessmentPaths };
}
