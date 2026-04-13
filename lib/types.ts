export type TeamMember = {
  id: string;
  name: string;
  notesForNext: string;
};

export type TicketStatus =
  | "backlog"
  | "in_progress"
  | "review"
  | "done"
  | "blocked";

export type ManualTicket = {
  id: string;
  key: string;
  summary: string;
  url?: string;
  status: TicketStatus;
};

/** LLM output for Jira CSV analysis */
export type SprintInsights = {
  sprintHealthPercent: number;
  criticalBottlenecks: string;
  planningAccuracy: string;
  risks: string;
  managerialActionItems: string;
};

/** LLM output for pasted Slack thread */
export type SlackAnalysis = {
  summary: string;
  actionItemsForMe: string;
};

export type EccPersistedState = {
  version: 2;
  team: TeamMember[];
  jiraDashboardUrl: string;
  tickets: ManualTicket[];
};
