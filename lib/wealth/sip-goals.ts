/**
 * The SIP goals a user picks from, in one place.
 *
 * The create screen owned this list privately, so the confirmation card had no
 * way to name what the user is saving for. Both screens read it from here now.
 *
 * The backend stores `goal` as free text, so what travels to it is the chip's
 * own label — emoji included — and the confirmation card renders that string
 * back verbatim. Ids stay local: they are only how the chip row tracks which
 * one is selected.
 */
export interface SipGoal {
  id: string;
  /** Emoji + name, exactly as the chip renders it and as the backend stores it. */
  label: string;
}

export const SIP_GOALS: SipGoal[] = [
  { id: 'freedom', label: '⛓️‍💥 Freedom' },
  { id: 'startup', label: '🚀 Startup' },
  { id: 'gadgets', label: '💻 Gadgets' },
  { id: 'emergencies', label: '🚨 Emergencies' },
  { id: 'car', label: '🚗 Car' },
  { id: 'vacation', label: '🌴 Vacation' },
];

export const DEFAULT_SIP_GOAL_ID = 'freedom';

/** The chip label for a goal id, or null when the id is unknown/absent. */
export function sipGoalLabel(id: string | null | undefined): string | null {
  if (!id) return null;
  return SIP_GOALS.find((goal) => goal.id === id)?.label ?? null;
}

/**
 * The chip id for a stored goal string, or null when it matches no chip —
 * free text from another client, or a goal that has since been renamed.
 */
export function sipGoalIdFromLabel(
  label: string | null | undefined,
): string | null {
  const value = label?.trim();
  if (!value) return null;
  return SIP_GOALS.find((goal) => goal.label === value)?.id ?? null;
}
