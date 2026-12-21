import type { ConversationStateValue } from "@nuancelabs/js-sdk";

export type ConnectionState = "ready" | "connecting" | "queued" | "connected" | "disconnected" | "failed";
export type MeetingPhase = "setup" | "initial-pitch" | "executive-objections" | "follow-up-discussion" | "closing-ask" | "completed" | "incomplete";
export type ConcernCategory = string;
export type MeetingObjective = string;
export type ClosingSyncState = "idle" | "sending" | "delivered" | "failed" | "confirmed";
export type ObjectionStatus = "open";
export type TranscriptStatus = "completed" | "interrupted" | "revised" | "unfinished";
export type EventSource = "sdk" | "executive-tool" | "presenter" | "application";
export type MeetingEventType =
  | "session-started" | "connection-state-changed" | "transcript-turn-completed"
  | "objective-changed" | "proposal-changed" | "focus-changed" | "closing-requested" | "closing-context-delivered" | "closing-context-failed" | "executive-objection-raised"
  | "discussion-topic-changed" | "follow-up-started" | "conclusion-signalled" | "meeting-completed"
  | "executive-feedback-received" | "executive-feedback-missing" | "executive-feedback-expired"
  | "session-ended" | "time-remaining" | "experience-expired" | "session-error";

export interface TranscriptTurn {
  id: string;
  speaker: "user" | "assistant";
  text: string;
  status: TranscriptStatus;
  completed: boolean;
  interrupted: boolean;
  completionReason: "completed" | "interrupted" | "revised" | null;
  replacesEventId: string | null;
}

export interface MeetingEvent {
  id: string;
  timestamp: string;
  speaker: "presenter" | "executive" | "system";
  source: EventSource;
  type: MeetingEventType;
  text?: string;
  details: Record<string, unknown>;
}

export interface DiagnosticEntry {
  id: string;
  timestamp: string;
  direction: "incoming" | "outgoing" | "state";
  category: string;
  summary: string;
  details?: Record<string, unknown>;
}

export interface ObjectionRecord {
  id: string;
  area: ConcernCategory;
  concern: string;
  status: ObjectionStatus;
  raisedBy: "executive";
  raisedAt: string;
  sourceEventId: string;
}

export interface ExecutiveFeedbackEvidence {
  eventId: string;
  turnId: string;
  speaker: "presenter" | "executive";
  quote: string;
}

export interface ExecutiveFeedbackPoint {
  text: string;
  evidence: ExecutiveFeedbackEvidence[];
}

export interface ExecutiveFeedbackDimension {
  assessment: string;
  evidence: ExecutiveFeedbackEvidence[];
}

export interface ExecutiveFeedbackConfidence {
  level: "low" | "medium" | "high";
  rationale: string;
  evidence: ExecutiveFeedbackEvidence[];
}

export type ExecutiveDecision = "approved" | "conditional" | "declined" | "no-decision";
export type ClosingAskClarity = "clear" | "partly-clear" | "unclear" | "not-stated";

export interface ExecutiveFeedback {
  confidence?: ExecutiveFeedbackConfidence;
  overallImpression?: ExecutiveFeedbackPoint;
  strongestArguments: ExecutiveFeedbackPoint[];
  weakOrUnsupportedArguments: ExecutiveFeedbackPoint[];
  unresolvedConcerns: ExecutiveFeedbackPoint[];
  dimensions: {
    directness?: ExecutiveFeedbackDimension;
    evidenceStrength?: ExecutiveFeedbackDimension;
    concision?: ExecutiveFeedbackDimension;
    responsiveness?: ExecutiveFeedbackDimension;
    closingAskClarity?: ExecutiveFeedbackDimension & { level: ClosingAskClarity };
  };
  decision?: { value: ExecutiveDecision; rationale: string; evidence: ExecutiveFeedbackEvidence[] };
  improvements: ExecutiveFeedbackPoint[];
  strongerClosingAsk?: { text: string; evidence: ExecutiveFeedbackEvidence[] };
}

export type FeedbackStatus = "not-requested" | "pending" | "available" | "partial" | "unavailable";

export interface FeedbackMetrics {
  receivedAt: number | null;
  validatedAt: number | null;
  latencyMs: number | null;
  submittedEvidenceCount: number;
  matchedEvidenceCount: number;
  evidenceMatchRate: number | null;
  fallbackReason: string | null;
}

export interface FeedbackState {
  status: FeedbackStatus;
  assessment: ExecutiveFeedback | null;
  candidate: unknown;
  deadlineAt: number | null;
  limitation: string | null;
  metrics: FeedbackMetrics;
}

export interface MeetingState {
  connection: ConnectionState;
  sdkState: ConversationStateValue;
  phase: MeetingPhase;
  objective: MeetingObjective;
  focus: ConcernCategory;
  proposalTitle: string;
  proposalContext: string;
  background: string;
  constraints: string;
  currentTopic: ConcernCategory | null;
  concerns: ObjectionRecord[];
  turns: TranscriptTurn[];
  activeTurn: { speaker: "user" | "assistant"; text: string } | null;
  eventLog: MeetingEvent[];
  eventIds: string[];
  sessionId: string | null;
  experienceStartedAt: number | null;
  experienceDeadlineAt: number | null;
  conversationDeadlineAt: number | null;
  elapsedSeconds: number;
  remainingSeconds: number;
  conversationRemainingSeconds: number;
  sdkSecondsRemaining: number | null;
  experienceExpired: boolean;
  closingUserTurnCount: number;
  closingAssistantTurnId: string | null;
  closingSync: ClosingSyncState;
  closingRequestId: string | null;
  conclusionPending: boolean;
  feedback: FeedbackState;
  endReason: string | null;
  message: string;
}

export type NuanceInterfaceEvent =
  | { type: "session.started"; event_id?: unknown; [key: string]: unknown }
  | { type: "session.input_transcript.delta"; delta?: unknown; event_id?: unknown; [key: string]: unknown }
  | { type: "session.input_transcript.done"; transcript?: unknown; event_id?: unknown; replaces_event_id?: unknown; [key: string]: unknown }
  | { type: "session.output_transcript.delta"; delta?: unknown; event_id?: unknown; [key: string]: unknown }
  | { type: "session.output_audio.done"; reason?: unknown; event_id?: unknown; [key: string]: unknown }
  | { type: "error"; error?: unknown; event_id?: unknown; [key: string]: unknown }
  | { type: string; event_id?: unknown; [key: string]: unknown };

export type MeetingSignal =
  | { kind: "objection"; area: ConcernCategory; concern: string }
  | { kind: "topic"; topic: ConcernCategory }
  | { kind: "follow-up" }
  | { kind: "closing" }
  | { kind: "conclusion"; takeaway: string };

export type MeetingAction =
  | { type: "START_REQUESTED"; sessionId: string; at: number }
  | { type: "SDK_STATE"; state: ConversationStateValue; event?: MeetingEvent }
  | { type: "SESSION_STARTED"; event: MeetingEvent; at: number }
  | { type: "FOCUS_CHANGED"; focus: ConcernCategory; event: MeetingEvent }
  | { type: "OBJECTIVE_CHANGED"; objective: MeetingObjective; event: MeetingEvent }
  | { type: "PROPOSAL_CHANGED"; title: string; description: string; objective: string; background: string; constraints: string; event: MeetingEvent }
  | { type: "MEETING_SIGNAL"; signal: MeetingSignal; event: MeetingEvent }
  | { type: "FEEDBACK_RECEIVED"; candidate: unknown; event: MeetingEvent; at: number }
  | { type: "FEEDBACK_GRACE_EXPIRED"; at: number; event?: MeetingEvent }
  | { type: "SET_MESSAGE"; message: string; event?: MeetingEvent }
  | { type: "TURN_PARTIAL"; turn: { speaker: "user" | "assistant"; text: string } }
  | { type: "CLEAR_PARTIAL" }
  | { type: "TURN_COMPLETED"; turn: TranscriptTurn; event: MeetingEvent }
  | { type: "CLOSING_REQUESTED"; requestId: string; event: MeetingEvent }
  | { type: "CLOSING_SYNC_SUCCEEDED"; requestId: string; event: MeetingEvent }
  | { type: "CLOSING_SYNC_FAILED"; requestId: string; message: string; event: MeetingEvent }
  | { type: "TIME_REMAINING"; seconds: number; event?: MeetingEvent }
  | { type: "CLOCK_TICK"; now: number }
  | { type: "SESSION_ENDED"; reason: string | null; userInitiated: boolean; event: MeetingEvent }
  | { type: "FAILED"; message: string; event?: MeetingEvent };
