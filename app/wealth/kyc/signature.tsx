import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useUploadSignatureMutation } from '@/api/queries/wealth/useWealthQueries';
import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSubmitGuard } from '@/hooks/shared';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { validateSignatureBase64Input } from '@/lib/wealth/signature-base64';
import {
  SIP_SETUP_STEP,
  SIP_SETUP_TOTAL_STEPS,
} from '@/lib/wealth/sip-setup-steps';
import { useWealthKycSessionStore } from '@/store/wealth';
import {
  CameraView,
  useCameraPermissions,
  type CameraCapturedPicture,
} from 'expo-camera';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';

const FLOW = 'wealth_kyc';

function SignatureFrame() {
  return (
    <View
      className="justify-center px-6"
      pointerEvents="none"
      style={StyleSheet.absoluteFillObject}
    >
      <View className="gap-6 rounded-small-card border border-white/60 bg-black/10 px-4 py-6">
        <View className="h-px w-full bg-white/60" />
        <Text className="text-center font-mulish-bold text-mobile-tertiary-text leading-[150%] text-neutrals-white">
          Sign on a clean white sheet
        </Text>
        <View className="h-px w-full bg-white/60" />
      </View>
    </View>
  );
}

function SignatureFlow() {
  const { investmentOrderId, route: sipRoute } = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [captured, setCaptured] = useState<CameraCapturedPicture>();
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string>();
  const [helpVisible, setHelpVisible] = useState(false);
  const upload = useUploadSignatureMutation();
  const setSession = useWealthKycSessionStore((state) => state.setKycSession);

  const runCapture = useCallback(async () => {
    if (!cameraRef.current) return;
    setCapturing(true);
    setError(undefined);
    try {
      const result = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.7,
        skipProcessing: false,
      });
      setCaptured(result);
    } catch (cause) {
      logApiError(cause, {
        api: 'device_camera',
        flow: FLOW,
        screen: 'kyc_signature',
        action: 'capture',
        safePayload: { camera_permission: Boolean(permission?.granted) },
      });
      setError("We couldn't capture your signature. Please retry.");
      haptics.error();
    } finally {
      setCapturing(false);
    }
  }, [permission?.granted]);

  // Ref latch, not the `capturing` flag: that is set on a re-render, so a fast
  // double tap could fire two captures and leave the second one's result.
  const capture = useSubmitGuard(runCapture);

  const runUpload = useCallback(async () => {
    const validated = validateSignatureBase64Input(captured?.base64 ?? '');
    if (!validated.ok) {
      setError(validated.message);
      haptics.error();
      return;
    }
    setError(undefined);
    try {
      await upload.mutateAsync({ signatureBase64: validated.value });
      setSession({
        nextStep: 'NONE',
        errorCode: 'SIGNATURE_UPLOADED',
        awaitingExternalReturn: false,
      });
      router.replace(sipRoute(AppRoute.WealthKycDigilocker));
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/kyc/signature',
        flow: FLOW,
        screen: 'kyc_signature',
        action: 'upload',
        safePayload: { has_signature: true },
      });
      // Not opted into backend text, so offline and timeout read correctly and
      // anything else stays generic.
      setError(
        errorCopy(cause, {
          api: 'wealth/kyc/signature',
          fallback: "We couldn't upload your signature. Please retry.",
        }),
      );
      haptics.error();
    }
  }, [captured?.base64, setSession, sipRoute, upload]);

  const guardedUpload = useSubmitGuard(runUpload);

  // `canAskAgain === false` means the OS will never show the prompt again, so
  // the only route back is the system settings screen.
  const permissionBlocked = Boolean(permission && !permission.canAskAgain);

  const askPermission = useCallback(() => {
    void requestPermission().catch((cause) => {
      logApiError(cause, {
        api: 'device_camera',
        flow: FLOW,
        screen: 'kyc_signature',
        action: 'request_permission',
        safePayload: {},
      });
      setError("We couldn't open the camera permission prompt.");
      haptics.error();
    });
  }, [requestPermission]);

  const openSettings = useCallback(() => {
    void Linking.openSettings().catch((cause) => {
      logApiError(cause, {
        api: 'device_settings',
        flow: FLOW,
        screen: 'kyc_signature',
        action: 'open_settings',
        safePayload: {},
      });
      setError('Open Settings › BlinkMoney and turn on Camera access.');
      haptics.error();
    });
  }, []);

  // Past the mandate, back must not reach the amount screen. Without an order
  // ID there is no details page to return to, so Home is the honest exit.
  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    fallbackHref: href(AppRoute.Home),
  });

  const openHelp = useCallback(() => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_KYC_HELP_OPENED, {
      is_signature: true,
    });
    setHelpVisible(true);
  }, []);

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        pageName="Signature"
        leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
        rightContent={<IconButton variant="help" onPress={openHelp} />}
      />
      <Stepper
        currentStep={SIP_SETUP_STEP.identityKyc}
        totalSteps={SIP_SETUP_TOTAL_STEPS}
      />

      <View className="gap-2">
        <Text className="font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-primary">
          Capture your signature
        </Text>
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          Sign on plain white paper and capture it clearly in good light.
        </Text>
      </View>

      {permission?.granted ? (
        captured ? (
          <Image
            className="aspect-[4/3] w-full rounded-small-card bg-bg-card"
            resizeMode="contain"
            source={{ uri: captured.uri }}
          />
        ) : (
          <View className="aspect-[4/3] w-full overflow-hidden rounded-small-card bg-black">
            <CameraView
              ref={cameraRef}
              facing="back"
              style={StyleSheet.absoluteFillObject}
            />
            <SignatureFrame />
          </View>
        )
      ) : (
        <View className="items-center gap-4 rounded-small-card bg-bg-card p-6">
          <Text className="text-center text-mobile-body-text leading-[150%] text-text-secondary">
            {permissionBlocked
              ? 'Camera access is turned off for BlinkMoney. Enable it in Settings to capture your signature.'
              : 'Camera access is needed only to capture your signature.'}
          </Text>
          {/*
            Once the OS refuses to ask again, `requestPermission` resolves
            without a prompt — the button would silently do nothing, leaving
            the user stuck on a step they cannot complete.
          */}
          <Button onPress={permissionBlocked ? openSettings : askPermission}>
            {permissionBlocked ? 'Open settings' : 'Allow camera access'}
          </Button>
        </View>
      )}

      {error ? (
        <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
          {error}
        </Text>
      ) : null}

      <PageFooter>
        {captured ? (
          <View className="w-full flex-row gap-2">
            <Button
              className="flex-1"
              status={upload.isPending ? 'loading' : 'default'}
              onPress={() => void guardedUpload()}
            >
              Upload signature
            </Button>
            <Button
              className="flex-1"
              status={upload.isPending ? 'disabled' : 'default'}
              variant="outline"
              onPress={() => {
                setCaptured(undefined);
                setError(undefined);
              }}
            >
              Retake
            </Button>
          </View>
        ) : permission?.granted ? (
          <Button
            size="lg"
            status={capturing ? 'loading' : 'default'}
            widthStyle="fill"
            onPress={() => void capture()}
          >
            Capture signature
          </Button>
        ) : null}
      </PageFooter>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        supportContext={{ flow: FLOW, screen: 'kyc_signature' }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </Page>
  );
}

export default function SignatureScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="kyc_signature">
      <SignatureFlow />
    </ErrorBoundary>
  );
}
