export interface SipGoal {
  id: string;
  label: string;
}

export const SIP_GOALS: SipGoal[] = [
  { id: 'home', label: '🏠 Home' },
  { id: 'children', label: '🧒 Children' },
  { id: 'emergency', label: '🚨 Emergency' },
  { id: 'travel', label: '✈️ Travel' },
  { id: 'wedding', label: '💍 Wedding' },
  { id: 'business', label: '💼 Business' },
  { id: 'education', label: '🎓 Education' },
];

/** First chip in {@link SIP_GOALS}; selected until a saved goal replaces it. */
export const DEFAULT_SIP_GOAL_ID = SIP_GOALS[0].id;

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
