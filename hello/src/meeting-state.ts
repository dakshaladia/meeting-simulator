import type { ConnectionState, MeetingAction, MeetingEvent, MeetingPhase, MeetingSignal, MeetingState } from "./types.ts";

export const MEETING_LIMIT_SECONDS = 255;
export const INITIAL_STATE: MeetingState = {
  connection: "ready",
  sdkState: "idle",
  phase: "setup",
  objective: "pilot-decision",
  focus: "productivity",
  proposalContext: "A proposed two-week AI coding assistant pilot with a small engineering cohort and explicit quality, security, cost, and success guardrails.",
  currentTopic: null,
  concerns: [],
  turns: [],
  activeTurn: null,
  eventLog: [],
  eventIds: [],
  sessionId: null,
  startedAt: null,
  elapsedSeconds: 0,
  remainingSeconds: MEETING_LIMIT_SECONDS,
  remainingAnchorSeconds: MEETING_LIMIT_SECONDS,
  remainingAnchorAt: null,
  closingUserTurnCount: 0,
  conclusionPending: false,
  endReason: null,
  message: "Ready to rehearse a two-week AI coding assistant pilot.",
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

export function canApplyMeetingSignal(state: MeetingState, signal: MeetingSignal): boolean {
  if (state.phase === "completed" || state.phase === "incomplete" || state.phase === "setup") return false;
  if (signal.kind === "conclusion") return state.phase === "closing-ask" && state.closingUserTurnCount > 0 && signal.takeaway.trim().length > 0;
  if (signal.kind === "closing") return ["initial-pitch", "executive-objections", "follow-up-discussion", "closing-ask"].includes(state.phase);
  if (signal.kind === "follow-up") return ["initial-pitch", "executive-objections", "follow-up-discussion"].includes(state.phase);
  return ["initial-pitch", "executive-objections", "follow-up-discussion"].includes(state.phase);
}

export function meetingReducer(state: MeetingState, action: MeetingAction): MeetingState {
  switch (action.type) {
    case "START_REQUESTED":
      if (state.phase !== "setup" && state.phase !== "completed" && state.phase !== "incomplete") return state;
      return {
        ...INITIAL_STATE,
        objective: state.objective,
        focus: state.focus,
        phase: "setup",
        connection: "connecting",
        sdkState: "connecting",
        sessionId: action.sessionId,
        message: "Connecting to the executive…",
      };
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
      return updated;
    }
    case "SESSION_STARTED": {
      if (state.phase !== "setup") return state;
      const updated = appendEvent({ ...state, phase: "initial-pitch", startedAt: action.at, connection: "connected", sdkState: "connected", remainingSeconds: MEETING_LIMIT_SECONDS, remainingAnchorSeconds: MEETING_LIMIT_SECONDS, remainingAnchorAt: action.at, message: "Initial pitch. Make your case for the two-week pilot." }, action.event);
      return updated;
    }
    case "OBJECTIVE_CHANGED":
      return appendEvent({ ...state, objective: action.objective }, action.event);
    case "FOCUS_CHANGED":
      return appendEvent({ ...state, focus: action.focus }, action.event);
    case "TURN_PARTIAL":
      return { ...state, activeTurn: action.turn };
    case "TURN_COMPLETED": {
      if (state.eventIds.includes(action.event.id)) return state;
      let turns = [...state.turns];
      const replaced = action.turn.replacesEventId ? turns.findIndex((turn) => turn.id === action.turn.replacesEventId) : -1;
      if (replaced >= 0) turns[replaced] = action.turn;
      else if (!turns.some((turn) => turn.id === action.turn.id)) turns.push(action.turn);
      let updated = appendEvent({ ...state, turns, activeTurn: null }, action.event);
      if (action.turn.speaker === "user" && updated.phase === "closing-ask") {
        updated = { ...updated, closingUserTurnCount: 1 };
      }
      if (action.turn.speaker === "assistant" && action.turn.completed && !action.turn.interrupted && updated.conclusionPending && updated.phase === "closing-ask") {
        const completeEvent: MeetingEvent = {
          id: `${action.event.id}:meeting-completed`, timestamp: action.event.timestamp, speaker: "system", source: "application",
          type: "meeting-completed", details: { conclusionSignalEventId: updated.eventLog.find((event) => event.type === "conclusion-signalled")?.id ?? null, finalTurnId: action.turn.id },
        };
        updated = appendEvent({ ...updated, phase: "completed", conclusionPending: false, message: "Meeting complete. The executive gave a closing response." }, completeEvent);
      }
      return updated;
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
      if (signal.kind === "closing") return { ...phase(updated, "closing-ask"), message: "Closing ask. State the decision or next step you want." };
      return { ...updated, conclusionPending: true, message: "The executive has signalled a conclusion and is giving its final response." };
    }
    case "REQUEST_CLOSING": {
      if (!canApplyMeetingSignal(state, { kind: "closing" })) return state;
      return { ...phase(appendEvent(state, action.event), "closing-ask"), closingUserTurnCount: 0, conclusionPending: false, message: "Closing ask. State the decision or next step you want." };
    }
    case "TIME_REMAINING": {
      const seconds = Math.max(0, Math.min(MEETING_LIMIT_SECONDS, Math.floor(action.seconds)));
      const updated = { ...state, remainingSeconds: seconds, remainingAnchorSeconds: seconds, remainingAnchorAt: action.at };
      return action.event ? appendEvent(updated, action.event) : updated;
    }
    case "CLOCK_TICK": {
      if (state.startedAt === null || ["completed", "incomplete", "setup"].includes(state.phase)) return state;
      const elapsedSeconds = Math.min(MEETING_LIMIT_SECONDS, Math.max(0, Math.floor((action.now - state.startedAt) / 1000)));
      const anchorRemaining = state.remainingAnchorAt === null ? MEETING_LIMIT_SECONDS : state.remainingAnchorSeconds - Math.floor((action.now - state.remainingAnchorAt) / 1000);
      return { ...state, elapsedSeconds, remainingSeconds: Math.max(0, Math.min(MEETING_LIMIT_SECONDS - elapsedSeconds, anchorRemaining)) };
    }
    case "SESSION_ENDED": {
      let updated = appendEvent({ ...state, connection: "disconnected", sdkState: "disconnected", endReason: action.reason, activeTurn: null }, action.event);
      if (state.phase === "completed") return { ...updated, message: "Meeting complete. Session ended." };
      updated = phase(updated, "incomplete");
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
      return { ...updated, message: action.message };
    }
  }
}
