import { useCallback } from 'react';

/**
 * Hook to provide haptic feedback across the application.
 * Utilizes navigator.vibrate if available and permitted by state.
 */
export function useHaptics(enabled?: boolean) {
  const trigger = useCallback((pattern: number | number[] = 50) => {
    if (enabled && typeof window !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch (e) {
        // Ignore vibration errors as some browsers block it
      }
    }
  }, [enabled]);

  return {
    light: () => trigger(10),
    medium: () => trigger(40),
    heavy: () => trigger([30, 50, 30]),
    error: () => trigger([50, 100, 50, 100, 50]),
    success: () => trigger([30, 60, 30, 60, 50])
  };
}
