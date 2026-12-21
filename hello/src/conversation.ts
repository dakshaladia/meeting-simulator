import {
  ActiveSessionError,
  ApiError,
  createNuanceConversation,
  GuestLimitError,
  LegalRequiredError,
  MaintenanceError,
  MediaAccessError,
  PolicyCurfewError,
  type AudioTrack,
  type Conversation,
  type ConversationEvent,
  type ToolCall,
  type VideoTrack,
} from "@nuancelabs/js-sdk";
import { focusContext, objectiveContext } from "./persona.js";
import { createTranscriptAssembler } from "./transcript.ts";
import { canApplyMeetingSignal, MEETING_LIMIT_SECONDS } from "./meeting-state.ts";
import type { DiagnosticEntry, MeetingAction, MeetingEvent, MeetingObjective, MeetingSignal, MeetingState, NuanceInterfaceEvent, ObjectionArea } from "./types.ts";

type Dispatch = (action: MeetingAction) => void;
type ConversationFactory = typeof createNuanceConversation;
type DiagnosticSink = (entry: DiagnosticEntry) => void;
let fallbackId = 0;

function uuid(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${++fallbackId}`;
}

export function friendlyError(error: unknown): string {
  if (error instanceof Error && error.message.includes("Nuance excluded a required meeting tool")) return "Nuance did not accept a required meeting action. Check the server logs before retrying.";
  if (error instanceof MediaAccessError) return error.device === "microphone" ? "Microphone access is needed. Allow it in browser settings, then try again." : "A required media device is unavailable. Check browser permissions and try again.";
  if (error instanceof PolicyCurfewError) return "New meetings are temporarily paused. Please try again later.";
  if (error instanceof MaintenanceError) return "The conversation service is under maintenance. Please try again later.";
  if (error instanceof LegalRequiredError) return "The Nuance account must accept the required developer terms before a meeting can start.";
  if (error instanceof GuestLimitError) return "This browser has reached its session limit. Please try again later or use another browser.";
  if (error instanceof ActiveSessionError) return "A previous meeting is still active. End it before starting another.";
  if (error instanceof ApiError) return error.status === 503 ? "The service is busy. Try starting again in a moment." : "The conversation could not start. Check the service setup and try again.";
  return "The conversation could not start. Check your connection and try again.";
}

const sensitiveKey = /(token|secret|authorization|api.?key|credential|password|cookie)/i;
function safeDetails(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(safeDetails);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sensitiveKey.test(key) ? "[redacted]" : safeDetails(item)]));
  }
  return value;
}

export class ConversationManager {
  private current: Conversation | null = null;
  private unsubscribeChange: (() => void) | null = null;
  private unsubscribeInterface: (() => void) | null = null;
  private unsubscribeTools: (() => void) | null = null;
  private starting = false;
  private endRequested = false;
  private endReasonOverride: string | null = null;
  private sessionStarted = false;
  private disposed = false;
  private video: HTMLVideoElement | null = null;
  private audio: HTMLAudioElement | null = null;
  private videoTrack: VideoTrack | null = null;
  private audioTrack: AudioTrack | null = null;
  private focus: ObjectionArea;
  private runId = "unstarted";
  private eventSequence = 0;
  private readonly processedToolCallIds = new Set<string>();
  private readonly sentTimeCues = new Set<number>();
  private transcript: ReturnType<typeof createTranscriptAssembler>;
  private readonly dispatch: Dispatch;
  private readonly getState: () => MeetingState;
  private readonly factory: ConversationFactory;
  private readonly diagnostic: DiagnosticSink;

  constructor(dispatch: Dispatch, getState: () => MeetingState, factory: ConversationFactory = createNuanceConversation, diagnostic: DiagnosticSink = () => {}) {
    this.dispatch = dispatch;
    this.getState = getState;
    this.factory = factory;
    this.diagnostic = diagnostic;
    this.focus = getState().focus;
    this.transcript = createTranscriptAssembler(() => {}, () => {});
  }

  activate(): void { this.disposed = false; }

  setMediaElements(video: HTMLVideoElement | null, audio: HTMLAudioElement | null): void {
    if (video !== this.video || audio !== this.audio) this.detachTracks();
    this.video = video;
    this.audio = audio;
    if (this.current) this.attachTracks(this.current);
  }

  async start(): Promise<void> {
    if (this.disposed || this.starting) return;
    this.starting = true;
    const previous = this.current;
    if (previous && ["connecting", "connected", "queued"].includes(previous.state)) {
      if (!["completed", "incomplete"].includes(this.getState().phase)) {
        this.starting = false;
        return;
      }
      try { await previous.disconnect(); }
      catch {
        this.starting = false;
        this.dispatch({ type: "FAILED", message: "The previous meeting did not close cleanly. Please try again." });
        return;
      }
    }
    this.runId = `run-${uuid()}`;
    this.eventSequence = 0;
    this.endRequested = false;
    this.endReasonOverride = null;
    this.sessionStarted = false;
    this.processedToolCallIds.clear();
    this.sentTimeCues.clear();
    this.focus = this.getState().focus;
    this.transcript = createTranscriptAssembler(
      (turn) => this.dispatch({ type: "TURN_PARTIAL", turn }),
      (turn) => {
        const event: MeetingEvent = this.makeEvent(turn.speaker === "user" ? "presenter" : "executive", "sdk", "transcript-turn-completed", { interrupted: turn.interrupted, completed: turn.completed }, turn.text, turn.id);
        this.dispatch({ type: "TURN_COMPLETED", turn, event });
      },
      `${this.runId}:transcript:`,
    );
    this.clearSubscriptions();
    this.dispatch({ type: "START_REQUESTED", sessionId: this.runId });

    try {
      const conversation = this.factory({
        token: async () => {
          const response = await fetch("/api/nuance-token", { method: "POST" });
          if (!response.ok) throw new Error(`Token request failed (${response.status})`);
          const payload: unknown = await response.json();
          if (typeof payload !== "object" || payload === null || typeof (payload as { token?: unknown }).token !== "string") {
            throw new Error("Token endpoint returned an invalid response");
          }
          const warnings = (payload as { warnings?: unknown }).warnings;
          if (Array.isArray(warnings) && warnings.length) throw new Error("Nuance excluded a required meeting tool. Check the server logs before retrying.");
          return (payload as { token: string }).token;
        },
        mediaDevices: { cameraEnabled: false },
        maxSessionSeconds: MEETING_LIMIT_SECONDS,
      });
      this.current = conversation;
      this.unsubscribeChange = conversation.onChange((event) => this.onChange(conversation, event));
      this.unsubscribeInterface = conversation.onInterfaceEvent((event) => this.onInterfaceEvent(conversation, event as NuanceInterfaceEvent));
      this.unsubscribeTools = conversation.onToolCall((call) => this.handleToolCall(conversation, call));
      await conversation.connect();
      if (conversation.state === "disconnected" && !this.sessionStarted && this.getState().phase !== "incomplete") {
        this.dispatch({ type: "FAILED", message: "The service ended before the meeting started. This run is incomplete; try again." });
      }
    } catch (error) {
      if (!this.disposed) this.dispatch({ type: "FAILED", message: friendlyError(error) });
    } finally {
      this.starting = false;
    }
  }

  async changeFocus(focus: ObjectionArea): Promise<boolean> {
    this.focus = focus;
    const event = this.makeEvent("presenter", "presenter", "focus-changed", { focus });
    this.dispatch({ type: "FOCUS_CHANGED", focus, event });
    return this.sendAppContext(focusContext(focus));
  }

  async changeObjective(objective: MeetingObjective): Promise<boolean> {
    const event = this.makeEvent("presenter", "presenter", "objective-changed", { objective });
    this.dispatch({ type: "OBJECTIVE_CHANGED", objective, event });
    return this.sendAppContext(objectiveContext(objective));
  }

  async requestClosing(): Promise<boolean> {
    if (!canApplyMeetingSignal(this.getState(), { kind: "closing" })) return false;
    const event = this.makeEvent("presenter", "presenter", "closing-requested", {});
    this.dispatch({ type: "REQUEST_CLOSING", event });
    const conversation = this.current;
    if (!conversation || conversation.state !== "connected") return false;
    try {
      const content = "The presenter asks to move toward the closing discussion. Acknowledge this and request their clear decision or next-step ask; do not end the meeting yet.";
      this.recordDiagnostic("outgoing", "persona-context", "Closing request sent to Nuance", { channel: "instructions", content });
      await conversation.append("instructions", content);
      return true;
    } catch { return false; }
  }

  async end(reason: "close_requested" | "time-limit" = "close_requested"): Promise<void> {
    const conversation = this.current;
    if (!conversation || !["connecting", "connected", "queued"].includes(conversation.state)) return;
    this.endRequested = reason === "close_requested";
    this.endReasonOverride = reason;
    this.detachTracks();
    try { await conversation.disconnect(); }
    catch {
      if (!this.disposed) this.dispatch({ type: "FAILED", message: "The meeting could not close cleanly. Restart before trying again." });
    }
    if (!this.disposed && this.getState().connection !== "disconnected") {
      const event = this.makeEvent("system", "application", "session-ended", { reason });
      this.dispatch({ type: "SESSION_ENDED", reason, userInitiated: this.endRequested, event });
    }
  }

  dispose(): void {
    this.disposed = true;
    this.clearSubscriptions();
    const old = this.current;
    this.current = null;
    this.detachTracks();
    if (old) void old.disconnect().catch(() => {});
  }

  private async sendAppContext(content: string): Promise<boolean> {
    const conversation = this.current;
    if (!conversation || conversation.state !== "connected" || !this.sessionStarted) return false;
    try {
      this.recordDiagnostic("outgoing", "persona-context", "Application context sent to Nuance", { channel: "instructions", content });
      await conversation.append("instructions", content, { whileSpeaking: "finish" });
      return true;
    }
    catch { return false; }
  }

  private onChange(conversation: Conversation, event: ConversationEvent): void {
    if (this.disposed || this.current !== conversation) return;
    this.recordDiagnostic("incoming", "sdk-lifecycle", `Nuance lifecycle event: ${event.type}`, { eventType: event.type, ...(event.type === "state-changed" ? { state: event.state } : {}), ...(event.type === "session-ended" ? { reason: event.reason, endReason: event.endReason } : {}), ...(event.type === "time-remaining" ? { secondsRemaining: event.secondsRemaining } : {}) });
    if (event.type === "tracks-changed") this.attachTracks(conversation);
    if (event.type === "state-changed") {
      const log = this.makeEvent("system", "sdk", "connection-state-changed", { sdkState: event.state });
      this.dispatch({ type: "SDK_STATE", state: event.state, event: log });
    } else if (event.type === "session-ended") {
      this.detachTracks();
      const reason = this.endReasonOverride ?? event.reason;
      const log = this.makeEvent("system", "sdk", "session-ended", { reason, endReason: event.endReason, message: event.message });
      this.dispatch({ type: "SESSION_ENDED", reason, userInitiated: this.endRequested, event: log });
    } else if (event.type === "time-remaining") {
      const log = this.makeEvent("system", "sdk", "time-remaining", { seconds: event.secondsRemaining });
      this.dispatch({ type: "TIME_REMAINING", seconds: event.secondsRemaining, at: Date.now(), event: log });
      for (const threshold of [120, 60, 30, 15]) {
        if (event.secondsRemaining <= threshold && !this.sentTimeCues.has(threshold)) {
          this.sentTimeCues.add(threshold);
          void conversation.append("thinking", `About ${threshold} seconds remain in the meeting. Keep the next response concise and protect time for a clear closing ask.`).catch(() => {});
          break;
        }
      }
    }
  }

  private onInterfaceEvent(conversation: Conversation, event: NuanceInterfaceEvent): void {
    if (this.disposed || this.current !== conversation) return;
    const eventType = String(event.type);
    this.recordDiagnostic("incoming", "sdk-interface", `Nuance interface event: ${eventType}`, {
      eventType,
      ...(typeof event.event_id === "string" ? { eventId: event.event_id } : {}),
      ...(typeof event.reason === "string" ? { reason: event.reason } : {}),
      ...(typeof event.delta === "string" ? { textCharacters: event.delta.length } : {}),
      ...(typeof event.transcript === "string" ? { textCharacters: event.transcript.length } : {}),
      ...(event.error && typeof event.error === "object" ? { errorCode: (event.error as { code?: unknown }).code ?? null } : {}),
    });
    this.transcript.handle(event);
    if (event.type === "session.started") {
      this.sessionStarted = true;
      const started = this.makeEvent("system", "sdk", "session-started", { proposalContext: this.getState().proposalContext });
      this.dispatch({ type: "SESSION_STARTED", event: started, at: Date.now() });
      void (async () => {
        try {
          const state = this.getState();
          await conversation.append("thinking", `${objectiveContext(state.objective)} Proposal: ${state.proposalContext} Initial focus: ${focusContext(this.focus)} The meeting must conclude within ${Math.ceil(MEETING_LIMIT_SECONDS / 60)} minutes.`);
          await conversation.sendInterfaceEvent({ type: "response.create", response: { instructions: "Open in one concise sentence by inviting the presenter to pitch the two-week AI coding assistant pilot and its expected benefit." } });
        } catch (error) {
          if (!this.disposed) this.dispatch({ type: "SET_MESSAGE", message: `Connected, but the executive could not be prompted: ${friendlyError(error)}` });
        }
      })();
    }
    if (event.type === "error" && this.getState().phase !== "completed" && this.getState().phase !== "incomplete") {
      const log = this.makeEvent("system", "sdk", "session-error", { code: (event.error as { code?: unknown } | undefined)?.code ?? null });
      this.dispatch({ type: "SET_MESSAGE", message: "The conversation reported a service error. You can continue or end this meeting; check the transcript before restarting.", event: log });
    }
  }

  private async handleToolCall(conversation: Conversation, call: ToolCall): Promise<void> {
    if (this.disposed || this.current !== conversation || this.processedToolCallIds.has(call.callId)) return;
    this.processedToolCallIds.add(call.callId);
    const args = call.arguments ?? {};
    this.recordDiagnostic("incoming", "persona-tool-call", `Executive called ${call.name}`, { callId: call.callId, tool: call.name, arguments: safeDetails(args) as Record<string, unknown> });
    let signal: MeetingSignal | null = null;
    if (call.name === "raise_executive_objection" && this.isObjectionArea(args.area) && typeof args.concern === "string" && args.concern.trim()) {
      signal = { kind: "objection", area: args.area, concern: args.concern.slice(0, 240) };
    } else if (call.name === "set_discussion_topic" && this.isObjectionArea(args.topic)) {
      signal = { kind: "topic", topic: args.topic };
    } else if (call.name === "begin_follow_up_discussion") {
      signal = { kind: "follow-up" };
    } else if (call.name === "request_closing_ask") {
      signal = { kind: "closing" };
    } else if (call.name === "record_meeting_conclusion" && typeof args.takeaway === "string" && args.takeaway.trim()) {
      signal = { kind: "conclusion", takeaway: args.takeaway.slice(0, 240) };
    }
    if (!signal || !canApplyMeetingSignal(this.getState(), signal)) {
      await conversation.sendToolResult(call.callId, { error: { message: "This meeting signal is not valid in the current phase. Continue the discussion or ask for the closing ask when appropriate." } }).catch(() => {});
      return;
    }
    const event = this.eventForSignal(call.callId, signal);
    this.dispatch({ type: "MEETING_SIGNAL", signal, event });
    try {
      this.recordDiagnostic("outgoing", "persona-tool-result", `Acknowledged ${call.name}`, { callId: call.callId, accepted: true });
      await conversation.sendToolResult(call.callId, { accepted: true });
    }
    catch { this.dispatch({ type: "SET_MESSAGE", message: "A structured meeting update was recorded, but its acknowledgement to the executive failed." }); }
  }

  private eventForSignal(callId: string, signal: MeetingSignal): MeetingEvent {
    const type = ({ objection: "executive-objection-raised", topic: "discussion-topic-changed", "follow-up": "follow-up-started", closing: "closing-requested", conclusion: "conclusion-signalled" } as const)[signal.kind];
    const details = signal.kind === "objection" ? { area: signal.area, concern: signal.concern }
      : signal.kind === "topic" ? { topic: signal.topic }
      : signal.kind === "conclusion" ? { takeaway: signal.takeaway }
      : {};
    return this.makeEvent("executive", "executive-tool", type, details, undefined, `tool:${callId}`);
  }

  private makeEvent(speaker: MeetingEvent["speaker"], source: MeetingEvent["source"], type: MeetingEvent["type"], details: Record<string, unknown>, text?: string, stableId?: string): MeetingEvent {
    const event: MeetingEvent = {
      id: `${this.runId}:${stableId ?? `${source}:${++this.eventSequence}`}`,
      timestamp: new Date().toISOString(), speaker, source, type, details,
    };
    if (text !== undefined) event.text = text;
    return event;
  }

  private recordDiagnostic(direction: DiagnosticEntry["direction"], category: string, summary: string, details?: Record<string, unknown>): void {
    this.diagnostic({ id: `${this.runId}:diagnostic:${++this.eventSequence}`, timestamp: new Date().toISOString(), direction, category, summary, ...(details ? { details: safeDetails(details) as Record<string, unknown> } : {}) });
  }

  private isObjectionArea(value: unknown): value is ObjectionArea {
    return value === "productivity" || value === "quality" || value === "security" || value === "cost" || value === "success-criteria";
  }

  private attachTracks(conversation: Conversation): void {
    try {
      const videoTrack = conversation.avatar.videoTrack;
      const audioTrack = conversation.avatar.audioTrack;
      if (videoTrack !== this.videoTrack) {
        this.videoTrack?.detach(); this.videoTrack = videoTrack;
        if (videoTrack && this.video) videoTrack.attach(this.video);
      }
      if (audioTrack !== this.audioTrack) {
        this.audioTrack?.detach(); this.audioTrack = audioTrack;
        if (audioTrack && this.audio) audioTrack.attach(this.audio);
      }
    } catch { /* Tracks may not be ready yet. */ }
  }

  private detachTracks(): void {
    this.videoTrack?.detach(); this.audioTrack?.detach();
    this.videoTrack = null; this.audioTrack = null;
  }

  private clearSubscriptions(): void {
    this.unsubscribeChange?.(); this.unsubscribeInterface?.(); this.unsubscribeTools?.();
    this.unsubscribeChange = null; this.unsubscribeInterface = null; this.unsubscribeTools = null;
  }
}
