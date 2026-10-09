import type {
  DeviceAttributionPayload,
  DeviceAttributionPlatform,
  DeviceAttributionResponse,
  TrackingPermissionStatus,
} from '@/api/types/user.types';
import type { TrackingConsentState } from './tracking-consent';

export interface DeviceAttributionContext {
  platform: DeviceAttributionPlatform;
  appVersion?: string;
  buildVersion?: string;
  osName?: string;
  osVersion?: string;
  deviceModel?: string;
  brand?: string;
  manufacturer?: string;
  deviceType?: string;
  isPhysicalDevice?: boolean;
  locale?: string;
  timezone?: string;
  networkType?: string;
  carrier?: string;
  screenWidth?: number;
  screenHeight?: number;
  screenDensity?: number;
}

export interface DeviceAttributionDependencies {
  getConsent: () => Promise<TrackingConsentState>;
  getAnonymousId: () => Promise<string | null | undefined>;
  getAdvertisingId: () => Promise<string | null | undefined>;
  getActiveAuthToken: () => string | null;
  registerDevice: (
    payload: DeviceAttributionPayload,
    authToken: string,
  ) => Promise<DeviceAttributionResponse>;
  logFailure: (error: unknown) => void;
  now?: () => number;
}

export interface DeviceAttributionReporter {
  report: (
    authToken: string,
    context: DeviceAttributionContext,
  ) => Promise<void>;
}

type PendingReport = {
  authToken: string;
  context: DeviceAttributionContext;
};

type DeliveredReport = {
  reportKey: string;
  deliveredAt: number;
};

const ZEROED_ADVERTISING_ID = '00000000-0000-0000-0000-000000000000';
const DUPLICATE_REPORT_WINDOW_MS = 5 * 60_000;

const UNAVAILABLE_CONSENT: TrackingConsentState = {
  status: 'unavailable',
  isTrackingAllowed: false,
};

function trimmedOrUndefined(
  text: string | null | undefined,
): string | undefined {
  return text?.trim() || undefined;
}

function toIdentifierOrNull(
  identifier: string | null | undefined,
): string | null {
  const trimmedIdentifier = trimmedOrUndefined(identifier);
  if (!trimmedIdentifier) return null;
  if (trimmedIdentifier === ZEROED_ADVERTISING_ID) return null;
  return trimmedIdentifier;
}

function toAttStatus(
  platform: DeviceAttributionPlatform,
  consent: TrackingConsentState,
): TrackingPermissionStatus | null {
  if (platform !== 'ios') return null;
  if (consent.status === 'unavailable') return null;
  if (consent.status === 'not_applicable') return null;
  return consent.status;
}

function getDescriptors(
  context: DeviceAttributionContext,
): Partial<DeviceAttributionPayload> {
  const appVersion = trimmedOrUndefined(context.appVersion);
  const buildVersion = trimmedOrUndefined(context.buildVersion);
  const osName = trimmedOrUndefined(context.osName);
  const osVersion = trimmedOrUndefined(context.osVersion);
  const deviceModel = trimmedOrUndefined(context.deviceModel);
  const brand = trimmedOrUndefined(context.brand);
  const manufacturer = trimmedOrUndefined(context.manufacturer);
  const deviceType = trimmedOrUndefined(context.deviceType);
  const locale = trimmedOrUndefined(context.locale);
  const timezone = trimmedOrUndefined(context.timezone);
  const networkType = trimmedOrUndefined(context.networkType);
  const carrier = trimmedOrUndefined(context.carrier);

  return {
    ...(appVersion ? { appVersion } : {}),
    ...(buildVersion ? { buildVersion } : {}),
    ...(osName ? { osName } : {}),
    ...(osVersion ? { osVersion } : {}),
    ...(deviceModel ? { deviceModel } : {}),
    ...(brand ? { brand } : {}),
    ...(manufacturer ? { manufacturer } : {}),
    ...(deviceType ? { deviceType } : {}),
    ...(typeof context.isPhysicalDevice === 'boolean'
      ? { isPhysicalDevice: context.isPhysicalDevice }
      : {}),
    ...(locale ? { locale } : {}),
    ...(timezone ? { timezone } : {}),
    ...(networkType ? { networkType } : {}),
    ...(carrier ? { carrier } : {}),
    ...(context.screenWidth ? { screenWidth: context.screenWidth } : {}),
    ...(context.screenHeight ? { screenHeight: context.screenHeight } : {}),
    ...(context.screenDensity ? { screenDensity: context.screenDensity } : {}),
  };
}

export function createDeviceAttributionReporter(
  dependencies: DeviceAttributionDependencies,
): DeviceAttributionReporter {
  const now = dependencies.now ?? Date.now;
  let activeReportRun: Promise<void> | null = null;
  let pendingReport: PendingReport | null = null;
  let lastDeliveredReport: DeliveredReport | null = null;

  async function readConsent(): Promise<TrackingConsentState> {
    try {
      return await dependencies.getConsent();
    } catch (error) {
      dependencies.logFailure(error);
      return UNAVAILABLE_CONSENT;
    }
  }

  async function readIdentifier(
    readNativeIdentifier: () => Promise<string | null | undefined>,
  ): Promise<string | null> {
    try {
      return toIdentifierOrNull(await readNativeIdentifier());
    } catch (error) {
      dependencies.logFailure(error);
      return null;
    }
  }

  async function buildPayload(
    context: DeviceAttributionContext,
    consent: TrackingConsentState,
  ): Promise<DeviceAttributionPayload> {
    const canReadIdentifiers =
      context.platform === 'android' || consent.isTrackingAllowed;

    let anonId: string | null = null;
    let advertisingId: string | null = null;
    if (canReadIdentifiers) {
      [anonId, advertisingId] = await Promise.all([
        readIdentifier(dependencies.getAnonymousId),
        readIdentifier(dependencies.getAdvertisingId),
      ]);
    }

    return {
      platform: context.platform,
      anonId,
      advertisingId,
      attStatus: toAttStatus(context.platform, consent),
      ...getDescriptors(context),
    };
  }

  async function buildPayloadWithStableConsent(
    context: DeviceAttributionContext,
  ): Promise<DeviceAttributionPayload> {
    const consentBeforeRead = await readConsent();
    const payload = await buildPayload(context, consentBeforeRead);
    if (!consentBeforeRead.isTrackingAllowed) return payload;

    const consentAfterRead = await readConsent();
    if (consentAfterRead.status === consentBeforeRead.status) return payload;
    return buildPayload(context, consentAfterRead);
  }

  function wasDeliveredRecently(reportKey: string): boolean {
    if (lastDeliveredReport?.reportKey !== reportKey) return false;
    return now() - lastDeliveredReport.deliveredAt < DUPLICATE_REPORT_WINDOW_MS;
  }

  async function registerPayload(
    payload: DeviceAttributionPayload,
    reportKey: string,
    authToken: string,
  ): Promise<void> {
    try {
      const response = await dependencies.registerDevice(payload, authToken);
      if (!response.success) {
        throw new Error('Device attribution registration was unsuccessful');
      }
      lastDeliveredReport = { reportKey, deliveredAt: now() };
    } catch (error) {
      dependencies.logFailure(error);
    }
  }

  async function reportCurrentSnapshot({
    authToken,
    context,
  }: PendingReport): Promise<void> {
    const payload = await buildPayloadWithStableConsent(context);

    const isSameSession = dependencies.getActiveAuthToken() === authToken;
    if (!isSameSession) return;

    const reportKey = JSON.stringify([authToken, payload]);
    if (wasDeliveredRecently(reportKey)) return;

    await registerPayload(payload, reportKey, authToken);
  }

  async function runPendingReports(): Promise<void> {
    try {
      while (pendingReport) {
        const nextReport = pendingReport;
        pendingReport = null;
        await reportCurrentSnapshot(nextReport);
      }
    } finally {
      activeReportRun = null;
    }
  }

  return {
    report(authToken, context) {
      pendingReport = { authToken, context };
      if (!activeReportRun) activeReportRun = runPendingReports();
      return activeReportRun;
    },
  };
}
