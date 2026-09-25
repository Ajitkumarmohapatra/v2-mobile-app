import { Button } from '@/components/ui-v2/button';
import { Image } from '@/components/ui-v2/nativewind-image';
import { useSubmitGuard } from '@/hooks/shared';
import { useCameraPermissionGate } from '@/hooks/wealth/kyc/useCameraPermissionGate';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { deleteSignatureImage } from '@/lib/wealth/signature-image';
import { CameraView } from 'expo-camera';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { CapturedImage } from './constants';

const FLOW = 'wealth_kyc';
const SCREEN = 'kyc_signature';

interface UploadTabProps {
  captured: CapturedImage | undefined;
  onCaptured: (image: CapturedImage) => void;
  onClear: () => void;
  onError: (message: string) => void;
}

function CaptureFrame() {
  return (
    <View
      className="justify-center px-6"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <View className="gap-6 rounded-xl border border-white/60 bg-black/10 px-4 py-6">
        <View className="h-px w-full bg-white/60" />
        <Text className="text-center font-mulish-bold text-mobile-tertiary-text leading-[150%] text-neutrals-white">
          Sign on a clean white sheet
        </Text>
        <View className="h-px w-full bg-white/60" />
      </View>
    </View>
  );
}

export function UploadTab({
  captured,
  onCaptured,
  onClear,
  onError,
}: UploadTabProps) {
  const cameraRef = useRef<CameraView>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const cameraPermission = useCameraPermissionGate({
    flow: FLOW,
    screen: SCREEN,
    onError,
  });

  const capturePhoto = useCallback(async () => {
    if (!cameraRef.current || isCapturing) return;
    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: false,
        quality: 0.9,
        skipProcessing: false,
      });
      if (!isMounted.current) {
        deleteSignatureImage(photo.uri);
        return;
      }
      onCaptured({
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
      });
    } catch (cause) {
      if (!isMounted.current) return;
      const isPermissionGranted = await cameraPermission.revalidate();
      logApiError(cause, {
        api: 'device_camera',
        flow: FLOW,
        screen: SCREEN,
        action: 'capture',
        safePayload: { camera_permission: isPermissionGranted },
      });
      if (!isMounted.current) return;
      onError(
        isPermissionGranted
          ? "We couldn't capture your signature. Please retry."
          : 'Camera access ended. Allow it again to capture your signature.',
      );
      haptics.error();
    } finally {
      if (isMounted.current) setIsCapturing(false);
    }
  }, [cameraPermission, isCapturing, onCaptured, onError]);

  const capturePhotoOnce = useSubmitGuard(capturePhoto);

  if (captured) {
    return (
      <View className="items-center gap-3">
        <Image
          className="w-full rounded-2xl bg-bg-surface-alt"
          contentFit="contain"
          source={{ uri: captured.uri }}
          style={{ aspectRatio: 16 / 11 }}
        />
        <Button variant="outline" onPress={onClear}>
          Retake
        </Button>
      </View>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <View
        className="w-full items-center justify-center gap-4 rounded-2xl bg-bg-surface-alt p-6"
        style={{ aspectRatio: 16 / 11 }}
      >
        <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          {cameraPermission.blocked
            ? 'Camera access is turned off for BlinkMoney. Turn it on in Settings, then come back — this screen picks it up on its own.'
            : 'Camera access is needed only to photograph your signature.'}
        </Text>
        <Button
          status={
            cameraPermission.asking || cameraPermission.loading
              ? 'loading'
              : 'default'
          }
          onPress={
            cameraPermission.blocked
              ? cameraPermission.openSettings
              : cameraPermission.request
          }
        >
          {cameraPermission.blocked ? 'Open settings' : 'Allow camera access'}
        </Button>
      </View>
    );
  }

  return (
    <View className="items-center gap-3">
      <View
        className="w-full overflow-hidden rounded-2xl bg-neutrals-black"
        style={{ aspectRatio: 16 / 11 }}
      >
        <CameraView
          ref={cameraRef}
          facing="back"
          style={StyleSheet.absoluteFill}
        />
        <CaptureFrame />
      </View>
      <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
        Dark ink on plain white paper.
      </Text>
      <Button
        status={isCapturing ? 'loading' : 'default'}
        onPress={() => void capturePhotoOnce()}
      >
        Capture photo
      </Button>
    </View>
  );
}
