export interface SipGoal {
  id: string;
  label: string;
}

export const SIP_GOALS: SipGoal[] = [
  { id: 'freedom', label: '⛓️‍💥 Freedom' },
  { id: 'startup', label: '🚀 Startup' },
  { id: 'gadgets', label: '💻 Gadgets' },
  { id: 'emergencies', label: '🚨 Emergencies' },
  { id: 'car', label: '🚗 Car' },
  { id: 'vacation', label: '🌴 Vacation' },
  { id: 'first-crore', label: '💰 My 1st Crore' },
  { id: 'diversification', label: '🧺 Diversification' },
];

export const DEFAULT_SIP_GOAL_ID = 'freedom';

export function sipGoalLabel(id: string | null | undefined): string | null {
  if (!id) return null;
  return SIP_GOALS.find((goal) => goal.id === id)?.label ?? null;
}

export function sipGoalIdFromLabel(
  label: string | null | undefined,
): string | null {
  const value = label?.trim();
  if (!value) return null;
  return SIP_GOALS.find((goal) => goal.label === value)?.id ?? null;
}
