import {
  resolveStepperPosition,
  type StepperPosition,
} from '@/lib/navigation/flow-steps';
import { useLocalSearchParams, usePathname } from 'expo-router';

export function useFlowStepper(): StepperPosition | null {
  const pathname = usePathname();
  const params = useLocalSearchParams();

  return resolveStepperPosition(pathname, params);
}
