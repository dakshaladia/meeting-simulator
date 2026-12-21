import type { NuanceInterfaceEvent, TranscriptTurn } from "./types.ts";

export function createTranscriptAssembler(
  onPartial: (turn: { speaker: "user" | "assistant"; text: string }) => void,
  onComplete: (turn: TranscriptTurn) => void,
  eventIdPrefix = "",
) {
  const pending: Record<"user" | "assistant", string> = { user: "", assistant: "" };
  let sequence = 0;

  function commit(speaker: "user" | "assistant", value: unknown, event: NuanceInterfaceEvent): void {
    const text = String(value ?? "");
    if (!text.trim()) return;
    const turn: TranscriptTurn = {
      id: `${eventIdPrefix}${typeof event.event_id === "string" ? event.event_id : `local-${++sequence}`}`,
      speaker,
      text,
      completed: speaker === "user" || event.reason === "completed",
      interrupted: event.reason === "interrupted",
      replacesEventId: typeof event.replaces_event_id === "string" ? `${eventIdPrefix}${event.replaces_event_id}` : null,
    };
    pending[speaker] = "";
    onComplete(turn);
  }

  return {
    handle(event: NuanceInterfaceEvent): void {
      if (event.type === "session.input_transcript.delta") {
        pending.user += String(event.delta ?? "");
        onPartial({ speaker: "user", text: pending.user });
      } else if (event.type === "session.input_transcript.done") {
        commit("user", event.transcript ?? event.text ?? pending.user, event);
      } else if (event.type === "session.output_transcript.delta") {
        pending.assistant += String(event.delta ?? "");
        onPartial({ speaker: "assistant", text: pending.assistant });
      } else if (event.type === "session.output_audio.done") {
        commit("assistant", pending.assistant, event);
      }
    },
    clear(): void { pending.user = ""; pending.assistant = ""; },
  };
}
