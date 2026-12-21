export const MEETING_TOOLS = [
  {
    type: "function",
    name: "raise_executive_objection",
    description: "Record a concern the executive explicitly raises in the meeting. Never call this for a concern the user merely mentions.",
    parameters: {
      type: "object",
      properties: {
        area: { type: "string", enum: ["productivity", "quality", "security", "cost", "success-criteria"] },
        concern: { type: "string", description: "A concise, faithful statement of the concern raised", maxLength: 240 },
      },
      required: ["area", "concern"],
    },
  },
  {
    type: "function",
    name: "set_discussion_topic",
    description: "Record the topic the executive is currently discussing when it materially changes.",
    parameters: {
      type: "object",
      properties: { topic: { type: "string", enum: ["productivity", "quality", "security", "cost", "success-criteria"] } },
      required: ["topic"],
    },
  },
  {
    type: "function",
    name: "begin_follow_up_discussion",
    description: "Record a transition from the opening pitch or objection into follow-up discussion based on the answers so far.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    type: "function",
    name: "request_closing_ask",
    description: "Record that the executive has asked the presenter for a clear decision or next-step ask.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    type: "function",
    name: "record_meeting_conclusion",
    description: "Record the executive's concise meeting conclusion after the presenter has stated a clear closing ask. This does not mean the pilot is approved.",
    parameters: {
      type: "object",
      properties: { takeaway: { type: "string", description: "Neutral summary of the executive's conclusion, without claiming approval unless explicitly stated", maxLength: 240 } },
      required: ["takeaway"],
    },
  },
];

export const TOOL_INSTRUCTIONS = `Use these tools as structured state signals, not as a script. Call raise_executive_objection only when you explicitly raise a concern, and report the concern faithfully. Call set_discussion_topic only when the current topic materially changes. Call begin_follow_up_discussion when your follow-up discussion starts; there is no required concern order. When you ask the presenter for a clear closing ask, call request_closing_ask. After the presenter gives that ask and you provide your final response, call record_meeting_conclusion with a neutral takeaway. Never mark a concern resolved just because the presenter answered. Never treat the meeting conclusion as pilot approval unless you explicitly said it was approved. Keep asking one focused question at a time, challenge vague claims, acknowledge strong evidence, and redirect long or irrelevant answers concisely.`;
