import type { ConversationStateValue } from "@nuancelabs/js-sdk";

export type ConnectionState = "ready" | "connecting" | "queued" | "connected" | "disconnected" | "failed";
export type MeetingPhase = "setup" | "initial-pitch" | "executive-objections" | "follow-up-discussion" | "closing-ask" | "completed" | "incomplete";
export type ObjectionArea = "productivity" | "quality" | "security" | "cost" | "success-criteria";
export type MeetingObjective = "pilot-decision" | "safe-scope" | "success-measure";
export type ClosingSyncState = "idle" | "sending" | "delivered" | "failed" | "confirmed";
export type ObjectionStatus = "open";
export type TranscriptStatus = "completed" | "interrupted" | "revised" | "unfinished";
export type EventSource = "sdk" | "executive-tool" | "presenter" | "application";
export type MeetingEventType =
  | "session-started" | "connection-state-changed" | "transcript-turn-completed"
  | "objective-changed" | "focus-changed" | "closing-requested" | "closing-context-delivered" | "closing-context-failed" | "executive-objection-raised"
  | "discussion-topic-changed" | "follow-up-started" | "conclusion-signalled" | "meeting-completed"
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
  area: ObjectionArea;
  concern: string;
  status: ObjectionStatus;
  raisedBy: "executive";
  raisedAt: string;
  sourceEventId: string;
}

export interface EvaluationCriterion {
  id: string;
  label: string;
  score: number | null;
  rationale: string;
  evidenceEventIds: string[];
}

export type EvaluationResult =
  | { status: "not-run"; criteria: [] }
  | { status: "insufficient-evidence"; criteria: EvaluationCriterion[]; missing: string[] }
  | { status: "complete"; criteria: EvaluationCriterion[]; generatedAt: string };

export interface MeetingState {
  connection: ConnectionState;
  sdkState: ConversationStateValue;
  phase: MeetingPhase;
  objective: MeetingObjective;
  focus: ObjectionArea;
  proposalContext: string;
  currentTopic: ObjectionArea | null;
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
  | { kind: "objection"; area: ObjectionArea; concern: string }
  | { kind: "topic"; topic: ObjectionArea }
  | { kind: "follow-up" }
  | { kind: "closing" }
  | { kind: "conclusion"; takeaway: string };

export type MeetingAction =
  | { type: "START_REQUESTED"; sessionId: string; at: number }
  | { type: "SDK_STATE"; state: ConversationStateValue; event?: MeetingEvent }
  | { type: "SESSION_STARTED"; event: MeetingEvent; at: number }
  | { type: "FOCUS_CHANGED"; focus: ObjectionArea; event: MeetingEvent }
  | { type: "OBJECTIVE_CHANGED"; objective: MeetingObjective; event: MeetingEvent }
  | { type: "MEETING_SIGNAL"; signal: MeetingSignal; event: MeetingEvent }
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
