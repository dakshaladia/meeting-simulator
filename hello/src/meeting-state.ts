import type { ConnectionState, MeetingAction, MeetingEvent, MeetingPhase, MeetingSignal, MeetingState } from "./types.ts";
import { FEEDBACK_GRACE_MS, validateExecutiveFeedback } from "./evaluation.ts";

export const EXPERIENCE_LIMIT_SECONDS = 300;
export const CONVERSATION_BUDGET_SECONDS = EXPERIENCE_LIMIT_SECONDS;
export const INITIAL_STATE: MeetingState = {
  connection: "ready",
  sdkState: "idle",
  phase: "setup",
  objective: "Decide whether to authorize a tightly scoped two-week pilot.",
  focus: "",
  proposalTitle: "Two-week AI coding assistant pilot",
  proposalContext: "A proposed two-week AI coding assistant pilot with a small engineering cohort and explicit quality, security, cost, and success guardrails.",
  background: "The presenter wants to test productivity claims while protecting code quality and company data.",
  constraints: "Two weeks; small cohort; security approval and measurable stop/go criteria.",
  currentTopic: null,
  concerns: [],
  turns: [],
  activeTurn: null,
  eventLog: [],
  eventIds: [],
  sessionId: null,
  experienceStartedAt: null,
  experienceDeadlineAt: null,
  conversationDeadlineAt: null,
  elapsedSeconds: 0,
  remainingSeconds: EXPERIENCE_LIMIT_SECONDS,
  conversationRemainingSeconds: CONVERSATION_BUDGET_SECONDS,
  sdkSecondsRemaining: null,
  experienceExpired: false,
  closingUserTurnCount: 0,
  closingAssistantTurnId: null,
  closingSync: "idle",
  closingRequestId: null,
  conclusionPending: false,
  feedback: {
    status: "not-requested", assessment: null, candidate: null, deadlineAt: null, limitation: null,
    metrics: { receivedAt: null, validatedAt: null, latencyMs: null, submittedEvidenceCount: 0, matchedEvidenceCount: 0, evidenceMatchRate: null, fallbackReason: null },
  },
  endReason: null,
  message: "Ready to rehearse your proposal.",
};

const allowed: Record<MeetingPhase, ReadonlySet<MeetingPhase>> = {
  setup: new Set(["initial-pitch", "incomplete"]),
  "initial-pitch": new Set(["executive-objections", "follow-up-discussion", "closing-ask", "incomplete"]),
  "executive-objections": new Set(["follow-up-discussion", "closing-ask", "incomplete"]),
  "follow-up-discussion": new Set(["closing-ask", "incomplete"]),
  "closing-ask": new Set(["completed", "incomplete"]),
  completed: new Set(),
  incomplete: new Set(),
};

function phase(state: MeetingState, next: MeetingPhase): MeetingState {
  return next === state.phase || allowed[state.phase].has(next) ? { ...state, phase: next } : state;
}

function appendEvent(state: MeetingState, event: MeetingEvent): MeetingState {
  if (state.eventIds.includes(event.id)) return state;
  return { ...state, eventLog: [...state.eventLog, event], eventIds: [...state.eventIds, event.id] };
}

function applyFeedbackCandidate(state: MeetingState, candidate: unknown, receivedAt: number, now = receivedAt): MeetingState {
  const deadlineAt = Math.min(receivedAt + FEEDBACK_GRACE_MS, state.experienceDeadlineAt ?? Number.POSITIVE_INFINITY);
  const result = validateExecutiveFeedback(candidate, state, now >= deadlineAt);
  const final = result.status !== "pending";
  const completionEvent = state.eventLog.find((event) => event.type === "meeting-completed");
  const latencyMs = final && completionEvent ? Math.max(0, now - Date.parse(completionEvent.timestamp)) : null;
  const feedback = {
    status: result.status,
    assessment: result.assessment,
    candidate: result.status === "pending" ? candidate : null,
    deadlineAt: final ? null : deadlineAt,
    limitation: result.limitation,
    metrics: {
      receivedAt: state.feedback.metrics.receivedAt ?? receivedAt,
      validatedAt: final ? now : null,
      latencyMs,
      submittedEvidenceCount: result.submittedEvidenceCount,
      matchedEvidenceCount: result.matchedEvidenceCount,
      evidenceMatchRate: result.submittedEvidenceCount ? result.matchedEvidenceCount / result.submittedEvidenceCount : null,
      fallbackReason: final && result.status !== "available" ? result.limitation : null,
    },
  } as const;
  return { ...state, feedback };
}

function refreshPendingFeedback(state: MeetingState, now: number): MeetingState {
  if (state.feedback.status !== "pending") return state;
  const updated = applyFeedbackCandidate(state, state.feedback.candidate, state.feedback.metrics.receivedAt ?? now, now);
  if (now < (state.feedback.deadlineAt ?? 0) && updated.feedback.status === "pending") return { ...updated, feedback: { ...updated.feedback, deadlineAt: state.feedback.deadlineAt } };
  if (updated.feedback.status === "pending") return expireFeedback(updated, now);
  return updated;
}

function expireFeedback(state: MeetingState, at: number): MeetingState {
  if (state.feedback.status !== "pending") return state;
  const updated = applyFeedbackCandidate(state, state.feedback.candidate, state.feedback.metrics.receivedAt ?? at, at);
  const status = updated.feedback.assessment ? "partial" : "unavailable";
  const limitation = updated.feedback.assessment
    ? "Feedback collection timed out. Only sections supported by the available transcript are shown."
    : "Executive feedback did not arrive or could not be matched to the transcript before the feedback window ended.";
  const event: MeetingEvent = {
    id: `${state.sessionId ?? "session"}:feedback-expired`, timestamp: new Date(at).toISOString(), speaker: "system", source: "application",
    type: "executive-feedback-expired", details: { matchedEvidenceCount: updated.feedback.metrics.matchedEvidenceCount, submittedEvidenceCount: updated.feedback.metrics.submittedEvidenceCount },
  };
  return appendEvent({ ...updated, feedback: { ...updated.feedback, status, candidate: null, deadlineAt: null, limitation, metrics: { ...updated.feedback.metrics, validatedAt: at, fallbackReason: limitation } } }, event);
}

function unavailableFeedback(state: MeetingState, limitation: string): MeetingState {
  if (state.feedback.status !== "not-requested") return state;
  return { ...state, feedback: { ...state.feedback, status: "unavailable", limitation, metrics: { ...state.feedback.metrics, fallbackReason: limitation } } };
}

function completeMeeting(state: MeetingState, signalEventId: string, finalTurnId: string, timestamp: string): MeetingState {
  const event: MeetingEvent = {
    id: `${signalEventId}:meeting-completed`, timestamp, speaker: "system", source: "application",
    type: "meeting-completed", details: { conclusionSignalEventId: signalEventId, finalTurnId },
  };
  const completed = appendEvent({ ...state, phase: "completed", conclusionPending: false, message: "Meeting complete. The executive gave a closing response." }, event);
  const feedback = completed.feedback.metrics.validatedAt === null ? completed.feedback : {
    ...completed.feedback,
    metrics: { ...completed.feedback.metrics, latencyMs: Math.max(0, completed.feedback.metrics.validatedAt - Date.parse(timestamp)) },
  };
  return refreshPendingFeedback({ ...completed, feedback }, Date.parse(timestamp));
}

export function canApplyMeetingSignal(state: MeetingState, signal: MeetingSignal): boolean {
  if (state.phase === "completed" || state.phase === "incomplete" || state.phase === "setup") return false;
  if (signal.kind === "conclusion") return state.phase === "closing-ask" && state.closingUserTurnCount > 0 && !state.conclusionPending && !state.eventLog.some((event) => event.type === "conclusion-signalled") && signal.takeaway.trim().length > 0;
  if (signal.kind === "closing") return ["initial-pitch", "executive-objections", "follow-up-discussion", "closing-ask"].includes(state.phase);
  if (signal.kind === "follow-up") return ["initial-pitch", "executive-objections", "follow-up-discussion"].includes(state.phase);
  return ["initial-pitch", "executive-objections", "follow-up-discussion"].includes(state.phase);
}

export function meetingReducer(state: MeetingState, action: MeetingAction): MeetingState {
  switch (action.type) {
    case "START_REQUESTED": {
      if (state.phase !== "setup" && state.phase !== "completed" && state.phase !== "incomplete") return state;
      return {
        ...INITIAL_STATE,
        objective: state.objective,
        focus: state.focus,
        proposalTitle: state.proposalTitle,
        proposalContext: state.proposalContext,
        background: state.background,
        constraints: state.constraints,
        phase: "setup",
        connection: "connecting",
        sdkState: "connecting",
        sessionId: action.sessionId,
        experienceStartedAt: action.at,
        experienceDeadlineAt: action.at + EXPERIENCE_LIMIT_SECONDS * 1000,
        conversationDeadlineAt: action.at + EXPERIENCE_LIMIT_SECONDS * 1000,
        message: "Connecting to the executive…",
      };
    }
    case "SDK_STATE": {
      const connection: ConnectionState = action.state === "idle" ? "ready" : action.state;
      let updated = { ...state, sdkState: action.state, connection };
      if (action.event) updated = appendEvent(updated, action.event);
      if (connection === "failed" && state.phase !== "completed" && state.phase !== "incomplete") {
        updated = phase(updated, "incomplete");
        updated.message = "The live connection failed. This meeting is incomplete; restart to try again.";
      } else if (connection === "disconnected" && state.phase !== "setup" && state.phase !== "completed" && state.phase !== "incomplete") {
        updated = phase(updated, "incomplete");
        updated.message = "The connection ended unexpectedly. This meeting is incomplete; restart to try again.";
      } else if (connection === "queued") updated.message = "Waiting for conversation capacity… You can end this attempt and retry later.";
      else if (connection === "connecting") updated.message = "Connecting to the executive…";
      else if (connection === "connected" && state.phase === "setup") updated.message = "Connected. Waiting for the executive to begin…";
      if ((connection === "failed" || connection === "disconnected") && updated.phase === "incomplete") {
        updated = updated.feedback.status === "pending"
          ? expireFeedback(updated, action.event ? Date.parse(action.event.timestamp) : Date.now())
          : unavailableFeedback(updated, "The connection ended before the executive returned structured feedback.");
      }
      return updated;
    }
    case "SESSION_STARTED": {
      if (state.phase !== "setup") return state;
      const updated = appendEvent({ ...state, phase: "initial-pitch", connection: "connected", sdkState: "connected", message: "Initial pitch. Make your case for the proposal." }, action.event);
      return updated;
    }
    case "OBJECTIVE_CHANGED":
      return appendEvent({ ...state, objective: action.objective }, action.event);
    case "PROPOSAL_CHANGED":
      return appendEvent({ ...state, proposalTitle: action.title, proposalContext: action.description, objective: action.objective, background: action.background, constraints: action.constraints }, action.event);
    case "FOCUS_CHANGED":
      return appendEvent({ ...state, focus: action.focus }, action.event);
    case "TURN_PARTIAL":
      return { ...state, activeTurn: action.turn, ...(action.turn.speaker === "assistant" && state.phase === "closing-ask" ? { closingAssistantTurnId: null } : {}) };
    case "CLEAR_PARTIAL":
      return state.activeTurn === null ? state : { ...state, activeTurn: null };
    case "TURN_COMPLETED": {
      if (state.eventIds.includes(action.event.id)) return state;
      let turns = [...state.turns];
      let eventLog = state.eventLog;
      const replaced = action.turn.replacesEventId ? turns.findIndex((turn) => turn.id === action.turn.replacesEventId) : -1;
      if (replaced >= 0) {
        const priorTurn = turns[replaced];
        turns[replaced] = action.turn;
        eventLog = eventLog.map((event) => event.type === "transcript-turn-completed" && event.details.turnId === priorTurn.id
          ? { ...event, details: { ...event.details, supersededByTurnId: action.turn.id } }
          : event);
      }
      else if (!turns.some((turn) => turn.id === action.turn.id)) turns.push(action.turn);
      const activeTurn = action.turn.replacesEventId && state.activeTurn?.speaker === action.turn.speaker ? state.activeTurn : null;
      let updated = appendEvent({ ...state, turns, eventLog, activeTurn }, action.event);
      if (action.turn.speaker === "user" && !action.turn.replacesEventId && updated.phase === "closing-ask") {
        updated = { ...updated, closingUserTurnCount: 1, closingAssistantTurnId: null };
      }
      if (action.turn.speaker === "assistant" && updated.phase === "closing-ask") {
        const isValidClosingResponse = action.turn.completed && !action.turn.interrupted;
        updated = { ...updated, closingAssistantTurnId: isValidClosingResponse ? action.turn.id : null };
        if (isValidClosingResponse && updated.conclusionPending) {
          const conclusion = updated.eventLog.find((event) => event.type === "conclusion-signalled");
          if (conclusion) updated = completeMeeting(updated, conclusion.id, action.turn.id, action.event.timestamp);
        }
      }
      return refreshPendingFeedback(updated, Date.parse(action.event.timestamp));
    }
    case "MEETING_SIGNAL": {
      if (state.eventIds.includes(action.event.id) || !canApplyMeetingSignal(state, action.signal)) return state;
      let updated = appendEvent(state, action.event);
      const signal = action.signal;
      if (signal.kind === "objection") {
        if (updated.phase === "initial-pitch") updated = phase(updated, "executive-objections");
        const concern = { id: action.event.id, area: signal.area, concern: signal.concern.trim(), status: "open" as const, raisedBy: "executive" as const, raisedAt: action.event.timestamp, sourceEventId: action.event.id };
        return { ...updated, currentTopic: signal.area, concerns: [...updated.concerns, concern], message: `Executive raised an open concern: ${signal.concern}` };
      }
      if (signal.kind === "topic") return { ...updated, currentTopic: signal.topic, message: `Discussion topic: ${signal.topic}. Executive concerns remain open until explicitly concluded.` };
      if (signal.kind === "follow-up") return { ...phase(updated, "follow-up-discussion"), message: "Follow-up discussion. The executive is probing the pitch and its evidence." };
      if (signal.kind === "closing") return { ...phase(updated, "closing-ask"), closingSync: "confirmed", message: "Alex confirmed the closing discussion. State the decision or next step you want." };
      const conclusion = updated.eventLog.find((event) => event.id === action.event.id);
      if (updated.closingAssistantTurnId !== null && conclusion) {
        return completeMeeting(updated, conclusion.id, updated.closingAssistantTurnId, action.event.timestamp);
      }
      return { ...updated, conclusionPending: true, message: "The executive has signalled a conclusion; waiting for its completed, uninterrupted final response." };
    }
    case "FEEDBACK_RECEIVED": {
      if (state.feedback.status !== "not-requested" || state.phase === "setup" || state.connection === "disconnected" || state.connection === "failed") return state;
      const eventState = appendEvent(state, action.event);
      const withCandidate = { ...eventState, feedback: { ...state.feedback, metrics: { ...state.feedback.metrics, receivedAt: action.at } } };
      return applyFeedbackCandidate(withCandidate, action.candidate, action.at);
    }
    case "FEEDBACK_GRACE_EXPIRED":
      return expireFeedback(state, action.at);
    case "CLOSING_REQUESTED":
      if (!canApplyMeetingSignal(state, { kind: "closing" }) || (state.closingSync !== "idle" && state.closingSync !== "failed")) return state;
      return appendEvent({ ...state, closingSync: "sending", closingRequestId: action.requestId, message: "Sending the request to Alex…" }, action.event);
    case "CLOSING_SYNC_SUCCEEDED": {
      if (state.closingRequestId !== action.requestId) return state;
      if (state.closingSync === "confirmed") return appendEvent(state, action.event);
      if (state.closingSync !== "sending") return state;
      return appendEvent({ ...state, closingSync: "delivered", message: "Request delivered. Waiting for Alex to confirm the closing discussion." }, action.event);
    }
    case "CLOSING_SYNC_FAILED": {
      if (state.closingRequestId !== action.requestId || state.closingSync !== "sending") return state;
      return appendEvent({ ...state, closingSync: "failed", message: action.message }, action.event);
    }
    case "TIME_REMAINING": {
      const updated = { ...state, sdkSecondsRemaining: Math.max(0, Math.floor(action.seconds)) };
      return action.event ? appendEvent(updated, action.event) : updated;
    }
    case "CLOCK_TICK": {
      if (state.experienceStartedAt === null || state.experienceExpired || state.experienceDeadlineAt === null || state.conversationDeadlineAt === null) return state;
      const elapsedSeconds = Math.min(EXPERIENCE_LIMIT_SECONDS, Math.max(0, Math.floor((action.now - state.experienceStartedAt) / 1000)));
      const remainingSeconds = Math.max(0, Math.ceil((state.experienceDeadlineAt - action.now) / 1000));
      const conversationRemainingSeconds = Math.max(0, Math.ceil((state.conversationDeadlineAt - action.now) / 1000));
      let updated: MeetingState = { ...state, elapsedSeconds, remainingSeconds, conversationRemainingSeconds };
      if (conversationRemainingSeconds === 0 && !["completed", "incomplete"].includes(state.phase)) {
        updated = { ...updated, phase: "incomplete", conclusionPending: false, message: "The five-minute experience ended before a valid conclusion. This meeting is incomplete." };
        updated = unavailableFeedback(updated, "The five-minute experience ended before the executive returned structured feedback.");
      }
      updated = refreshPendingFeedback(updated, action.now);
      if (remainingSeconds === 0) {
        const expiredEvent: MeetingEvent = {
          id: `${state.sessionId ?? "session"}:experience-expired`, timestamp: new Date(action.now).toISOString(), speaker: "system", source: "application", type: "experience-expired", details: { phase: updated.phase },
        };
        updated = appendEvent({ ...updated, experienceExpired: true, message: updated.phase === "completed" ? "The five-minute experience has ended. Meeting complete." : "The five-minute experience has ended. The meeting is incomplete; final results are unavailable." }, expiredEvent);
      }
      return updated;
    }
    case "SESSION_ENDED": {
      let updated = appendEvent({ ...state, connection: "disconnected", sdkState: "disconnected", endReason: action.reason, activeTurn: null }, action.event);
      if (state.phase === "completed") return { ...expireFeedback(updated, Date.parse(action.event.timestamp)), message: "Meeting complete. Session ended." };
      updated = phase(updated, "incomplete");
      if (updated.feedback.status === "pending") updated = expireFeedback(updated, Date.parse(action.event.timestamp));
      else if (updated.feedback.status === "not-requested") updated = unavailableFeedback(updated, "The meeting ended before the executive returned structured feedback.");
      return { ...updated, conclusionPending: false, message: `Meeting ended (${action.reason ?? "user ended"}). This run is incomplete; no successful outcome is recorded.` };
    }
    case "SET_MESSAGE": return { ...appendEvent(state, action.event ?? {
      id: `${state.sessionId ?? "session"}:message:${state.eventLog.length}`, timestamp: new Date().toISOString(), speaker: "system", source: "application", type: "session-error", text: action.message, details: {},
    }), message: action.message };
    case "FAILED": {
      let updated = appendEvent({ ...state, connection: "failed", sdkState: "failed", activeTurn: null }, action.event ?? {
        id: `${state.sessionId ?? "session"}:error:${state.eventLog.length}`, timestamp: new Date().toISOString(), speaker: "system", source: "application", type: "session-error", text: action.message, details: {},
      });
      if (updated.phase !== "completed") updated = phase(updated, "incomplete");
      if (updated.feedback.status === "pending") updated = expireFeedback(updated, action.event ? Date.parse(action.event.timestamp) : Date.now());
      return { ...unavailableFeedback(updated, "The live session failed before the executive returned structured feedback."), message: action.message };
    }
  }
}
