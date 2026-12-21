import type { MeetingState } from "./types.ts";

export const EXECUTIVE_PROMPT: string;
export function focusContext(focus: string): string;
export function objectiveContext(objective: string): string;
export function proposalContextMessage(proposal: { title: string; description: string; objective: string; background: string; constraints: string }): string;
