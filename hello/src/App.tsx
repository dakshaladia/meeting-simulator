import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ConversationManager } from "./conversation.ts";
import { completedTranscriptCount } from "./transcript.ts";
import { CONVERSATION_BUDGET_SECONDS, EVALUATION_RESERVE_SECONDS, EXPERIENCE_LIMIT_SECONDS, INITIAL_STATE, meetingReducer } from "./meeting-state.ts";
import type { DiagnosticEntry, MeetingObjective, MeetingPhase, ObjectionArea } from "./types.ts";

const focusLabels: Record<ObjectionArea, string> = { productivity: "Productivity", quality: "Code quality", security: "Security", cost: "Cost", "success-criteria": "Success criteria" };
const objectiveLabels: Record<MeetingObjective, string> = { "pilot-decision": "Decide whether to authorize the pilot", "safe-scope": "Agree a safe, limited pilot scope", "success-measure": "Agree measurable success criteria" };
const phaseLabels: Record<MeetingPhase, string> = {
  setup: "Setup", "initial-pitch": "Initial pitch", "executive-objections": "Executive objections",
  "follow-up-discussion": "Follow-up discussion", "closing-ask": "Closing ask", completed: "Completed", incomplete: "Incomplete",
};
const connectionLabels = { ready: "Ready", connecting: "Connecting", queued: "Waiting for capacity", connected: "Connected", disconnected: "Disconnected", failed: "Connection failed" };

function clock(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60).toString().padStart(2, "0")}:${(safe % 60).toString().padStart(2, "0")}`;
}

export default function App() {
  const [state, dispatch] = useReducer(meetingReducer, INITIAL_STATE);
  const [diagnostics, setDiagnostics] = useState<DiagnosticEntry[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;
  const contextSyncSequence = useRef(0);
  const [manager] = useState(() => new ConversationManager(dispatch, () => stateRef.current, undefined, (entry) => {
    if (import.meta.env.DEV) setDiagnostics((current) => [...current.slice(-249), entry]);
  }));
  const lastState = useRef({ connection: state.connection, phase: state.phase, objective: state.objective, focus: state.focus, topic: state.currentTopic, concerns: state.concerns.length, turns: state.turns.length });
  const videoElement = useRef<HTMLVideoElement | null>(null);
  const audioElement = useRef<HTMLAudioElement | null>(null);
  const conversationEndSent = useRef(false);

  useEffect(() => {
    manager.activate();
    return () => manager.dispose();
  }, [manager]);
  useEffect(() => { conversationEndSent.current = false; }, [state.sessionId]);
  useEffect(() => {
    const next = { connection: state.connection, phase: state.phase, objective: state.objective, focus: state.focus, topic: state.currentTopic, concerns: state.concerns.length, turns: state.turns.length };
    const previous = lastState.current;
    if (Object.keys(next).some((key) => next[key as keyof typeof next] !== previous[key as keyof typeof previous])) {
      setDiagnostics((current) => [...current.slice(-249), {
        id: `state:${Date.now()}:${current.length}`, timestamp: new Date().toISOString(), direction: "state", category: "meeting-state",
        summary: "Application state changed", details: { from: previous, to: next },
      }]);
      lastState.current = next;
    }
  }, [state.connection, state.phase, state.objective, state.focus, state.currentTopic, state.concerns.length, state.turns.length]);
  useEffect(() => {
    if (state.experienceStartedAt === null || state.experienceExpired) return;
    const timer = window.setInterval(() => dispatch({ type: "CLOCK_TICK", now: Date.now() }), 1000);
    return () => window.clearInterval(timer);
  }, [manager, state.experienceStartedAt, state.experienceExpired]);
  useEffect(() => {
    if (state.conversationRemainingSeconds === 0 && !conversationEndSent.current && state.phase !== "completed" && state.connection !== "disconnected" && state.connection !== "failed") {
      conversationEndSent.current = true;
      void manager.end("time-limit");
    }
  }, [manager, state.phase, state.connection, state.conversationRemainingSeconds]);
  useEffect(() => { void manager.updateTimeBudget(state.conversationRemainingSeconds); }, [manager, state.conversationRemainingSeconds]);
  useEffect(() => {
    if (state.phase === "completed" && ["connected", "connecting", "queued"].includes(state.connection)) {
      void manager.end();
    }
  }, [manager, state.phase, state.connection]);

  const videoRef = useCallback((element: HTMLVideoElement | null) => {
    videoElement.current = element;
    manager.setMediaElements(element, audioElement.current);
  }, [manager]);
  const audioRef = useCallback((element: HTMLAudioElement | null) => {
    audioElement.current = element;
    manager.setMediaElements(videoElement.current, element);
  }, [manager]);

  const setFocus = (focus: ObjectionArea) => {
    const sequence = ++contextSyncSequence.current;
    void manager.changeFocus(focus).then((synced) => {
      if (!synced && sequence === contextSyncSequence.current && stateRef.current.connection === "connected") {
        dispatch({ type: "SET_MESSAGE", message: "Focus changed on screen, but its update did not reach the executive. Try selecting it again." });
      }
    });
  };
  const setObjective = (objective: MeetingObjective) => {
    const sequence = ++contextSyncSequence.current;
    void manager.changeObjective(objective).then((synced) => {
      if (!synced && sequence === contextSyncSequence.current && stateRef.current.connection === "connected") {
        dispatch({ type: "SET_MESSAGE", message: "Objective changed on screen, but its update did not reach the executive. Try changing it again." });
      }
    });
  };

  const remaining = state.experienceStartedAt === null ? EXPERIENCE_LIMIT_SECONDS : state.remainingSeconds;
  const completedTurnCount = completedTranscriptCount(state.turns);
  const active = state.connection === "connected" || state.connection === "connecting" || state.connection === "queued";
  const canClose = ["initial-pitch", "executive-objections", "follow-up-discussion"].includes(state.phase) && state.connection === "connected" && (state.closingSync === "idle" || state.closingSync === "failed");

  return (
    <main className="page-shell">
      <header className="page-header">
        <div><p className="eyebrow">Five-minute experience · {Math.floor(CONVERSATION_BUDGET_SECONDS / 60)}:{String(CONVERSATION_BUDGET_SECONDS % 60).padStart(2, "0")} conversation / {String(EVALUATION_RESERVE_SECONDS).padStart(2, "0")}s results reserve</p><h1>Two-week AI coding assistant pilot</h1>
          <p className="intro">Pitch a limited engineering pilot to Alex, a busy executive. The discussion follows your evidence and the concerns Alex actually raises.</p></div>
        <div className="timer" aria-label={`${clock(state.elapsedSeconds)} elapsed, ${clock(remaining)} experience time remaining`}><span>Experience remaining</span><strong>{clock(remaining)}</strong><small>{clock(state.elapsedSeconds)} elapsed · {state.phase === "completed" || state.phase === "incomplete" ? `results reserve ${clock(remaining)}` : `conversation ${clock(state.conversationRemainingSeconds)}`}</small></div>
      </header>

      <div className="meeting-grid">
        <section className="card conversation-card" aria-label="Executive meeting">
          <div className="video-frame"><video ref={videoRef} className="avatar" autoPlay playsInline aria-label="Alex, executive persona" /><span className={`connection-badge connection-${state.connection}`}><i />{connectionLabels[state.connection]}</span></div>
          <audio ref={audioRef} autoPlay />
          <div className="controls">
            <button type="button" onClick={() => void manager.start()} disabled={active || state.phase === "closing-ask"}>
              {state.phase === "setup" ? "Start meeting" : "Start a new meeting"}
            </button>
            <button type="button" className="secondary" onClick={() => void manager.requestClosing()} disabled={!canClose}>
              {state.closingSync === "sending" ? "Sending closing request…" : state.closingSync === "failed" ? "Retry closing request" : state.closingSync === "delivered" ? "Waiting for Alex to confirm…" : state.closingSync === "confirmed" ? "Closing discussion confirmed" : "Move to closing ask"}
            </button>
            <button type="button" className="quiet" onClick={() => void manager.end()} disabled={!active}>End meeting</button>
          </div>
          <p className="status" role="status" aria-live="polite">{state.message}</p>
          <div className="phase-row"><span className="label">Meeting phase</span><strong>{phaseLabels[state.phase]}</strong><span className="phase-dots" aria-label={`Phase ${phaseLabels[state.phase]}`}>{["initial-pitch", "executive-objections", "follow-up-discussion", "closing-ask"].map((phase) => <i key={phase} className={state.phase === phase ? "current" : phaseLabels[state.phase] === "Completed" ? "done" : ""} />)}</span></div>
        </section>

        <aside className="side-stack">
          <section className="card setup-card">
            <h2>Meeting objective</h2>
            <label htmlFor="objective">What do you want from this meeting?</label>
            <select id="objective" value={state.objective} onChange={(event) => setObjective(event.target.value as MeetingObjective)} disabled={state.phase === "completed" || state.phase === "incomplete"}>
              {(Object.keys(objectiveLabels) as MeetingObjective[]).map((objective) => <option key={objective} value={objective}>{objectiveLabels[objective]}</option>)}
            </select>
            <p className="proposal"><strong>Proposal context</strong><br />{state.proposalContext}</p>
            <label htmlFor="focus">Ask Alex to examine next</label>
            <select id="focus" value={state.focus} onChange={(event) => setFocus(event.target.value as ObjectionArea)} disabled={state.phase === "completed" || state.phase === "incomplete"}>
              {(Object.keys(focusLabels) as ObjectionArea[]).map((focus) => <option key={focus} value={focus}>{focusLabels[focus]}</option>)}
            </select>
          </section>
          <section className="card concern-card">
            <div className="section-heading"><h2>Executive concerns</h2><span>{state.concerns.length} raised</span></div>
            {state.concerns.length ? <ul className="concern-list">{state.concerns.map((concern) => <li key={concern.id}>
              <div><strong>{focusLabels[concern.area]}</strong><span className="open-tag">Open</span></div><p>{concern.concern}</p><small>Raised by Alex · remains open</small>
            </li>)}</ul> : <p className="empty">Alex has not raised a concern yet. Concerns stay open until the executive explicitly changes that state.</p>}
            {state.currentTopic && <p className="current-topic">Current discussion: <strong>{focusLabels[state.currentTopic]}</strong></p>}
          </section>
        </aside>
      </div>

      <section className="card transcript-card" aria-label="Conversation transcript">
        <div className="section-heading"><h2>Live transcript</h2><span>{completedTurnCount} completed · {state.turns.length - completedTurnCount} interrupted/revised/unfinished</span></div>
        {state.activeTurn?.text && <p className={`turn turn-${state.activeTurn.speaker} partial`}><strong>{state.activeTurn.speaker === "assistant" ? "Alex" : "You"}</strong>: {state.activeTurn.text} <small>Listening…</small></p>}
        {state.turns.length ? <div className="transcript">{state.turns.map((turn) => <p key={turn.id} className={`turn turn-${turn.speaker}`}>
          <strong>{turn.speaker === "assistant" ? "Alex" : "You"}</strong>{turn.status !== "completed" ? ` (${turn.status})` : ""}: {turn.text}
        </p>)}</div> : !state.activeTurn?.text && <p className="empty">Completed transcript turns will appear here. Partial speech is shown separately and is not treated as a completed turn.</p>}
      </section>

      <details className="event-log">
        <summary>Meeting event log · {state.eventLog.length} events</summary>
        <ol>{state.eventLog.slice().reverse().map((event) => <li key={event.id}>
          <time dateTime={event.timestamp}>{new Date(event.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
          <span className="event-type">{event.type}</span><span>{event.speaker} · {event.source}</span>
          {Object.keys(event.details).length > 0 && <small className="event-details">{JSON.stringify(event.details)}</small>}
          {event.text && <blockquote>{event.text}</blockquote>}
        </li>)}</ol>
      </details>
      {import.meta.env.DEV && <details className="event-log diagnostics" open>
        <summary>Development diagnostics · {diagnostics.length} entries</summary>
        <p className="diagnostics-note">SDK event payload text is omitted. Context and structured tool metadata are shown. Credentials and session tokens are never added to this panel.</p>
        <button type="button" className="quiet" onClick={() => setDiagnostics([])}>Clear diagnostics</button>
        <ol>{diagnostics.slice().reverse().map((entry) => <li key={entry.id}>
          <time dateTime={entry.timestamp}>{new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
          <span className="event-type">{entry.direction} · {entry.category}</span><span>{entry.summary}</span>
          {entry.details && Object.keys(entry.details).length > 0 && <small className="event-details">{JSON.stringify(entry.details)}</small>}
        </li>)}</ol>
      </details>}
    </main>
  );
}
