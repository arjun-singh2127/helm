// Allowed values for the string "enum" columns, validated at the app layer
// to keep the schema portable across databases.

export const WORKSPACE_TYPES = ['personal', 'corporate'];
export const ROLES = ['viewer', 'member', 'admin', 'owner'];
export const PROJECT_STATUSES = ['planning', 'active', 'on_hold', 'done'];
export const TASK_STATUSES = ['todo', 'doing', 'done'];
export const TASK_PRIORITIES = ['low', 'medium', 'high'];
export const MILESTONE_STATUSES = ['upcoming', 'at_risk', 'done'];
export const BUDGET_TYPES = ['expense', 'income'];
export const CAPITAL_KINDS = ['equity', 'loan', 'grant', 'cash'];
export const SUGGESTION_KINDS = ['next_steps', 'risks', 'budget', 'capital'];

// Rank used for role comparisons. Higher = more privileged.
export const ROLE_RANK = {
  viewer: 0,
  member: 1,
  admin: 2,
  owner: 3,
};

export function isValid(list, value) {
  return list.includes(value);
}
