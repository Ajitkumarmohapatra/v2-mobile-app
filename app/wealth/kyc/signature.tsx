import { useUploadSignatureMutation } from '@/api/queries/wealth/useWealthQueries';
import { IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Image } from '@/components/ui-v2/nativewind-image';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSubmitGuard } from '@/hooks/shared';
import { useCameraPermissionGate } from '@/hooks/wealth/kyc/useCameraPermissionGate';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { AppRoute } from '@/lib/routes';
import {
  deleteSignatureImage,
  prepareSignatureImage,
  signatureErrorCopy,
  type PreparedSignatureImage,
} from '@/lib/wealth/signature-image';
import { useWealthKycSessionStore } from '@/store/wealth';
import { CameraView, type CameraCapturedPicture } from 'expo-camera';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

const FLOW = 'wealth_kyc';

function SignatureFrame() {
  return (
    <View
      className="justify-center px-6"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <View className="gap-6 rounded-xl  border border-white/60 bg-black/10 px-4 py-6">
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
  const [captured, setCaptured] = useState<CameraCapturedPicture>();
  const [prepared, setPrepared] = useState<PreparedSignatureImage>();
  const [capturing, setCapturing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => () => deleteSignatureImage(captured?.uri), [captured?.uri]);
  useEffect(() => () => deleteSignatureImage(prepared?.uri), [prepared?.uri]);
  const camera = useCameraPermissionGate({
    flow: FLOW,
    screen: 'kyc_signature',
    onError: (message) => {
      setError(message);
      haptics.error();
    },
  });
  const upload = useUploadSignatureMutation();
  const setSession = useWealthKycSessionStore((state) => state.setKycSession);

  const runCapture = useCallback(async () => {
    if (!cameraRef.current) return;
    setCapturing(true);
    setError(undefined);
    try {
      const result = await cameraRef.current.takePictureAsync({
        base64: false,
        quality: 0.9,
        skipProcessing: false,
      });
      if (!mounted.current) {
        deleteSignatureImage(result.uri);
        return;
      }
      setCaptured(result);
    } catch (cause) {
      const stillGranted = await camera.revalidate();
      logApiError(cause, {
        api: 'device_camera',
        flow: FLOW,
        screen: 'kyc_signature',
        action: 'capture',
        safePayload: { camera_permission: stillGranted },
      });
      setError(
        stillGranted
          ? "We couldn't capture your signature. Please retry."
          : 'Camera access ended. Allow it again to capture your signature.',
      );
      haptics.error();
    } finally {
      setCapturing(false);
    }
  }, [camera]);

  const capture = useSubmitGuard(runCapture);

  const runUpload = useCallback(async () => {
    if (!captured) return;
    setSubmitting(true);
    setError(undefined);
    let image = prepared;
    try {
      if (!image) {
        image = await prepareSignatureImage(captured);
        if (!mounted.current) {
          deleteSignatureImage(image.uri);
          return;
        }
        setPrepared(image);
      }
      await upload.mutateAsync({ signatureBase64: image.base64 });
      if (!mounted.current) return;
      setSession({
        nextStep: 'NONE',
        errorCode: 'SIGNATURE_UPLOADED',
        awaitingExternalReturn: false,
        journeyCompleted: false,
      });
      router.replace(sipRoute(AppRoute.WealthKycDigilocker));
    } catch (cause) {
      if (!mounted.current) return;
      logApiError(cause, {
        api: 'wealth/kyc/signature',
        flow: FLOW,
        screen: 'kyc_signature',
        action: image ? 'upload' : 'prepare',
        safePayload: {
          has_signature: true,
          byte_count: image?.byteCount ?? 0,
        },
      });
      setError(signatureErrorCopy(cause));
      haptics.error();
    } finally {
      if (mounted.current) setSubmitting(false);
    }
  }, [captured, prepared, setSession, sipRoute, upload]);

  const guardedUpload = useSubmitGuard(runUpload);

  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    step: 'signature',
  });

  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.KYC_SIGNATURE}
        pageName="Signature"
        leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
      />

      <View className="gap-2">
        <Text className="font-mulish-medium text-mobile-heading-2 leading-[130%] text-text-primary">
          Capture your signature
        </Text>
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          Sign on plain white paper and capture it clearly in good light.
        </Text>
      </View>

      {camera.granted ? (
        captured ? (
          <Image
            className="aspect-[4/3] w-full  rounded-xl bg-bg-card"
            contentFit="contain"
            source={{ uri: prepared?.uri ?? captured.uri }}
          />
        ) : (
          <View className="aspect-[4/3] w-full  overflow-hidden rounded-xl bg-black">
            <CameraView
              ref={cameraRef}
              facing="back"
              style={StyleSheet.absoluteFill}
            />
            <SignatureFrame />
          </View>
        )
      ) : (
        <View className="items-center gap-4  rounded-xl bg-bg-card p-6">
          <Text className="text-center text-mobile-body-text leading-[150%] text-text-secondary">
            {camera.blocked
              ? 'Camera access is turned off for BlinkMoney. Turn it on in Settings, then come back — this screen picks it up on its own.'
              : 'Camera access is needed only to capture your signature. If you chose "Only this time" earlier, allow it again to continue.'}
          </Text>
          <Button
            status={camera.asking || camera.loading ? 'loading' : 'default'}
            onPress={camera.blocked ? camera.openSettings : camera.request}
          >
            {camera.blocked ? 'Open settings' : 'Allow camera access'}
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
              status={submitting ? 'loading' : 'default'}
              onPress={() => void guardedUpload()}
            >
              Upload signature
            </Button>
            <Button
              className="flex-1"
              status={submitting ? 'disabled' : 'default'}
              variant="outline"
              onPress={() => {
                setCaptured(undefined);
                setPrepared(undefined);
                setError(undefined);
              }}
            >
              Retake
            </Button>
          </View>
        ) : camera.granted ? (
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
