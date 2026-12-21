export interface MeetingScenario {
  id: string;
  label: string;
  title: string;
  description: string;
  objective: string;
  background: string;
  constraints: string;
}

export const MAX_PROPOSAL_TITLE = 100;
export const MAX_PROPOSAL_DESCRIPTION = 1200;
export const MAX_OBJECTIVE_LENGTH = 300;
export const MAX_BACKGROUND_LENGTH = 800;
export const MAX_CONSTRAINTS_LENGTH = 500;

export const MEETING_SCENARIOS: MeetingScenario[] = [
  {
    id: "coding-pilot", label: "AI coding assistant pilot (example)",
    title: "Two-week AI coding assistant pilot",
    description: "A proposed two-week AI coding assistant pilot with a small engineering cohort and explicit quality, security, cost, and success guardrails.",
    objective: "Decide whether to authorize a tightly scoped two-week pilot.",
    background: "The presenter wants to test productivity claims while protecting code quality and company data.",
    constraints: "Two weeks; small cohort; security approval and measurable stop/go criteria.",
  },
  {
    id: "startup-pitch", label: "Startup idea pitch",
    title: "Startup idea pitch",
    description: "A new startup concept seeking executive feedback and a decision on whether to fund a small validation effort.",
    objective: "Get approval for a focused market validation step.",
    background: "The idea is early and customer demand needs to be demonstrated.", constraints: "Limited validation budget and a short decision window.",
  },
  {
    id: "product-feature", label: "New product feature proposal",
    title: "New product feature proposal",
    description: "A proposal to add a customer-facing feature and validate its value before broader rollout.",
    objective: "Agree whether and how to validate the feature with customers.",
    background: "The presenter has an initial product hypothesis and wants a clear next step.", constraints: "Protect delivery commitments and define a measurable customer outcome.",
  },
  {
    id: "engineering-resource", label: "Engineering resource request",
    title: "Engineering resource request",
    description: "A request for engineering capacity to address a strategic initiative or operational need.",
    objective: "Get a decision on the requested capacity and its priority.",
    background: "The presenter should explain impact, tradeoffs, and the cost of delay.", constraints: "Make ownership, timing, and displaced work explicit.",
  },
  {
    id: "custom", label: "Custom proposal", title: "", description: "", objective: "", background: "", constraints: "",
  },
];

export function validateProposalInput(input: Pick<MeetingScenario, "title" | "description" | "objective" | "background" | "constraints">): string | null {
  if (!input.title.trim()) return "Add a proposal title before starting.";
  if (!input.description.trim()) return "Add a short proposal description before starting.";
  if (!input.objective.trim()) return "Add the outcome you want from this meeting.";
  if (input.title.length > MAX_PROPOSAL_TITLE) return `Proposal title must be ${MAX_PROPOSAL_TITLE} characters or fewer.`;
  if (input.description.length > MAX_PROPOSAL_DESCRIPTION) return `Proposal description must be ${MAX_PROPOSAL_DESCRIPTION} characters or fewer.`;
  if (input.objective.length > MAX_OBJECTIVE_LENGTH) return `Meeting outcome must be ${MAX_OBJECTIVE_LENGTH} characters or fewer.`;
  if (input.background.length > MAX_BACKGROUND_LENGTH) return `Background must be ${MAX_BACKGROUND_LENGTH} characters or fewer.`;
  if (input.constraints.length > MAX_CONSTRAINTS_LENGTH) return `Constraints must be ${MAX_CONSTRAINTS_LENGTH} characters or fewer.`;
  return null;
}
