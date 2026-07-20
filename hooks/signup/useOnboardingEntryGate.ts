import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import type { OnboardingStep } from '@/lib/signup/onboarding-flow';
import type { Href } from 'expo-router';

export interface UseOnboardingEntryGate {
  checking: boolean;
  redirect: Href | null;
  error: string | undefined;
  retry: () => Promise<void>;
}

export function useOnboardingEntryGate(
  step: OnboardingStep,
): UseOnboardingEntryGate {
  const gate = useOnboardingGate();

  const settled = !gate.loading && !gate.error && gate.step !== null;
  const belongsElsewhere = settled && gate.step !== step;

  return {
    checking: gate.loading,
    redirect: belongsElsewhere ? gate.route : null,
    error: gate.error,
    retry: gate.retry,
  };
}
