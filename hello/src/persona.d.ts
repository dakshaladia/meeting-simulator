import type { MeetingObjective, ObjectionArea } from "./types.ts";

export const FOCUS: Record<ObjectionArea, string>;
export const EXECUTIVE_PROMPT: string;
export function focusContext(focus: ObjectionArea): string;
export const OBJECTIVES: Record<MeetingObjective, string>;
export function objectiveContext(objective: MeetingObjective): string;
