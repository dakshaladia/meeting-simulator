import type { NuanceInterfaceEvent, TranscriptStatus, TranscriptTurn } from "./types.ts";

export function completedTranscriptCount(turns: readonly TranscriptTurn[]): number {
  return turns.filter((turn) => turn.status === "completed").length;
}

export function createTranscriptAssembler(
  onPartial: (turn: { speaker: "user" | "assistant"; text: string }) => void,
  onComplete: (turn: TranscriptTurn) => void,
  eventIdPrefix = "",
) {
  const pending: Record<"user" | "assistant", string> = { user: "", assistant: "" };
  const seenEventIds = new Set<string>();
  let sequence = 0;

  function alreadySeen(event: NuanceInterfaceEvent): boolean {
    if (typeof event.event_id !== "string" || !event.event_id) return false;
    if (seenEventIds.has(event.event_id)) return true;
    seenEventIds.add(event.event_id);
    return false;
  }

  function clearSpeaker(speaker: "user" | "assistant"): void {
    pending[speaker] = "";
    onPartial({ speaker, text: "" });
  }

  function commit(speaker: "user" | "assistant", value: unknown, event: NuanceInterfaceEvent): void {
    const text = typeof value === "string" ? value : "";
    const correction = typeof event.replaces_event_id === "string" && event.replaces_event_id.length > 0;
    // A late correction replaces a prior completed user event; it must not erase
    // a newer partial utterance that may already be in the user buffer.
    if (!correction) clearSpeaker(speaker);
    if (!text) return;

    const reason = speaker === "user" ? "completed" : event.reason;
    const status: TranscriptStatus = reason === "completed" ? "completed" : reason === "interrupted" ? "interrupted" : reason === "revised" ? "revised" : "unfinished";
    const rawId = typeof event.event_id === "string" && event.event_id ? event.event_id : `local-${++sequence}`;
    const turn: TranscriptTurn = {
      id: `${eventIdPrefix}${rawId}`,
      speaker,
      text,
      status,
      completed: status === "completed",
      interrupted: status === "interrupted",
      completionReason: reason === "completed" || reason === "interrupted" || reason === "revised" ? reason : null,
      replacesEventId: correction ? `${eventIdPrefix}${event.replaces_event_id as string}` : null,
    };
    onComplete(turn);
  }

  return {
    handle(event: NuanceInterfaceEvent): void {
      if (alreadySeen(event)) return;
      if (event.type === "session.input_transcript.delta") {
        const delta = typeof event.delta === "string" ? event.delta : "";
        pending.user += delta;
        onPartial({ speaker: "user", text: pending.user });
      } else if (event.type === "session.input_transcript.done") {
        commit("user", event.transcript, event);
      } else if (event.type === "session.output_transcript.delta") {
        const delta = typeof event.delta === "string" ? event.delta : "";
        pending.assistant += delta;
        onPartial({ speaker: "assistant", text: pending.assistant });
      } else if (event.type === "session.output_audio.done") {
        commit("assistant", pending.assistant, event);
      }
    },
    clear(): void {
      clearSpeaker("user");
      clearSpeaker("assistant");
    },
  };
}
