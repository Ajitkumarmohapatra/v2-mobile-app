import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

export function useNavigateOnce() {
  const isNavigatingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      isNavigatingRef.current = false;
    }, []),
  );

  const isNavigating = useCallback(() => isNavigatingRef.current, []);

  const navigateOnce = useCallback((navigate: () => void) => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigate();
  }, []);

  return { isNavigating, navigateOnce };
}
