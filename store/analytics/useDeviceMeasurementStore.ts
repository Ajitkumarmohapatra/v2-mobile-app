import { attributionStorage } from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type PersistedDeviceMeasurement = {
  onDeviceConversionInitiatedAt: string | null;
  skanFineValue: number | null;
  measurementStartedAt: string | null;
};

interface DeviceMeasurementState extends PersistedDeviceMeasurement {
  markOnDeviceConversionInitiated: () => void;
  setSkanFineValue: (fineValue: number) => void;
  ensureMeasurementStartedAt: () => string;
}

const initialMeasurement: PersistedDeviceMeasurement = {
  onDeviceConversionInitiatedAt: null,
  skanFineValue: null,
  measurementStartedAt: null,
};

function stringOrNull(storedValue: unknown): string | null {
  return typeof storedValue === 'string' ? storedValue : null;
}

function numberOrNull(storedValue: unknown): number | null {
  return typeof storedValue === 'number' ? storedValue : null;
}

function readPersistedMeasurement(
  persistedState: unknown,
): PersistedDeviceMeasurement {
  if (typeof persistedState !== 'object' || persistedState === null) {
    return initialMeasurement;
  }

  const storedFields: Partial<
    Record<keyof PersistedDeviceMeasurement, unknown>
  > = persistedState;

  return {
    onDeviceConversionInitiatedAt: stringOrNull(
      storedFields.onDeviceConversionInitiatedAt,
    ),
    skanFineValue: numberOrNull(storedFields.skanFineValue),
    measurementStartedAt: stringOrNull(storedFields.measurementStartedAt),
  };
}

function startMeasurementPeriodAfterUpgrade(
  persistedState: unknown,
): PersistedDeviceMeasurement {
  return {
    ...readPersistedMeasurement(persistedState),
    skanFineValue: null,
    measurementStartedAt: new Date().toISOString(),
  };
}

let markHydrationFinished: () => void = () => undefined;
const hydrationFinished = new Promise<void>((resolve) => {
  markHydrationFinished = resolve;
});

export const useDeviceMeasurementStore = create<DeviceMeasurementState>()(
  persist(
    (set, get) => ({
      ...initialMeasurement,

      markOnDeviceConversionInitiated: () =>
        set({ onDeviceConversionInitiatedAt: new Date().toISOString() }),

      setSkanFineValue: (fineValue) => set({ skanFineValue: fineValue }),

      ensureMeasurementStartedAt: () => {
        const existingStartedAt = get().measurementStartedAt;
        if (existingStartedAt) return existingStartedAt;

        const startedAt = new Date().toISOString();
        set({ measurementStartedAt: startedAt });
        return startedAt;
      },
    }),
    {
      name: 'device-measurement-storage-key',
      version: 1,
      storage: createJSONStorage(() => attributionStorage),
      migrate: startMeasurementPeriodAfterUpgrade,
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...readPersistedMeasurement(persistedState),
      }),
      partialize: (state): PersistedDeviceMeasurement => ({
        onDeviceConversionInitiatedAt: state.onDeviceConversionInitiatedAt,
        skanFineValue: state.skanFineValue,
        measurementStartedAt: state.measurementStartedAt,
      }),
      onRehydrateStorage: () => () => markHydrationFinished(),
    },
  ),
);

export function whenDeviceMeasurementHydrated(): Promise<void> {
  if (useDeviceMeasurementStore.persist.hasHydrated()) return Promise.resolve();
  return hydrationFinished;
}
