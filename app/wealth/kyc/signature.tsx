import { useUploadSignatureMutation } from '@/api/queries/wealth/useWealthQueries';
import { IconButton } from '@/components/app/_shared';
import {
  DRAW_MIN_INK_LENGTH,
  DrawTab,
  measureInkLength,
  SegmentedTabs,
  SIGNATURE_FACES,
  STYLE_MIN_EXPORT_BYTES,
  StyleTab,
  UploadTab,
  useSignatureFonts,
  type CapturedImage,
  type SignatureMode,
  type SignatureRasterHandle,
  type SignatureStyleFace,
} from '@/components/app/wealth/kyc/signature';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { LoadingSpinner } from '@/components/ui-v2/loading-spinner';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSubmitGuard } from '@/hooks/shared';
import { useSipCreationBackNavigation } from '@/hooks/wealth/sip/useSipCreationBackNavigation';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { AppRoute } from '@/lib/routes';
import { prepareOutgoingSignature } from '@/lib/wealth/signature-base64';
import {
  deleteSignatureImage,
  prepareSignatureImage,
  signatureErrorCopy,
} from '@/lib/wealth/signature-image';
import { useUsersStore } from '@/store/user/useUsersStore';
import { useWealthKycSessionStore } from '@/store/wealth';
import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

const FLOW = 'wealth_kyc';
const SCREEN = 'kyc_signature';

interface NameParts {
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
}

function formatNamePart(part: string): string {
  return part
    .toLocaleLowerCase()
    .replace(
      /(^|\s|-)(\p{L})/gu,
      (_, lead: string, letter: string) => lead + letter.toLocaleUpperCase(),
    );
}

function formatSignatureName(user: NameParts | null): string {
  if (!user) return '';
  return [user.firstName, user.middleName, user.lastName]
    .filter((part): part is string => Boolean(part?.trim()))
    .map((part) => formatNamePart(part.trim()))
    .join(' ');
}

function SignatureFlow() {
  const [areSignatureFontsLoaded, signatureFontError] = useSignatureFonts();
  const { investmentOrderId, route: sipRoute } = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const user = useUsersStore((state) => state.user);

  const panName = formatSignatureName(user);
  const isPanNameLocked = panName.length > 0;

  const [signatureMode, setSignatureMode] = useState<SignatureMode>('style');
  const [editableName, setEditableName] = useState('');
  const signatureName = panName || editableName;
  const [selectedStyle, setSelectedStyle] = useState<SignatureStyleFace>(
    SIGNATURE_FACES[0],
  );
  const [strokes, setStrokes] = useState<string[]>([]);
  const [capturedImage, setCapturedImage] = useState<CapturedImage>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const styleRef = useRef<SignatureRasterHandle>(null);
  const drawRef = useRef<SignatureRasterHandle>(null);

  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const uploadSignature = useUploadSignatureMutation();
  const setSession = useWealthKycSessionStore((state) => state.setKycSession);

  const isStyleMode = signatureMode === 'style';
  const isStyleLoading =
    isStyleMode && !areSignatureFontsLoaded && !signatureFontError;
  const isNameReady =
    areSignatureFontsLoaded && signatureName.trim().length > 1;
  const hasEnoughInk = measureInkLength(strokes) >= DRAW_MIN_INK_LENGTH;
  const signatureReadyByMode = {
    style: isNameReady,
    draw: hasEnoughInk,
    upload: Boolean(capturedImage),
  };
  const canSubmitSignature = signatureReadyByMode[signatureMode];
  const visibleError =
    errorMessage ??
    (isStyleMode && signatureFontError
      ? 'Signature styles could not load. Please draw your signature or upload a photo.'
      : undefined);

  useEffect(
    () => () => deleteSignatureImage(capturedImage?.uri),
    [capturedImage?.uri],
  );

  const handleRetake = useCallback(() => {
    setCapturedImage(undefined);
    setErrorMessage(undefined);
  }, []);

  const submitSignature = useCallback(async () => {
    if (!canSubmitSignature || !isMounted.current) return;
    setIsSubmitting(true);
    setErrorMessage(undefined);
    let preparedUri: string | undefined;
    try {
      let base64: string;
      if (signatureMode === 'upload') {
        if (!capturedImage) return;
        const preparedImage = await prepareSignatureImage(capturedImage);
        preparedUri = preparedImage.uri;
        base64 = preparedImage.base64;
      } else {
        const signatureRaster =
          signatureMode === 'style' ? styleRef.current : drawRef.current;
        if (!signatureRaster)
          throw new Error('Could not read the signature. Try again.');
        base64 = await signatureRaster.capture();
      }

      const validatedSignature = prepareOutgoingSignature(base64, {
        minBytes: signatureMode === 'style' ? STYLE_MIN_EXPORT_BYTES : 0,
      });
      if (!validatedSignature.ok) throw new Error(validatedSignature.message);

      if (!isMounted.current) return;
      await uploadSignature.mutateAsync({
        signatureBase64: validatedSignature.value,
      });
      if (!isMounted.current) return;
      setSession({
        nextStep: 'NONE',
        signatureJustUploaded: true,
        awaitingExternalReturn: false,
        journeyCompleted: false,
      });
      router.replace(sipRoute(AppRoute.WealthKycDigilocker));
    } catch (cause) {
      if (!isMounted.current) return;
      logApiError(cause, {
        api: 'wealth/kyc/signature',
        flow: FLOW,
        screen: SCREEN,
        action: 'upload',
        safePayload: { mode: signatureMode },
      });
      setErrorMessage(signatureErrorCopy(cause));
      haptics.error();
    } finally {
      deleteSignatureImage(preparedUri);
      if (isMounted.current) setIsSubmitting(false);
    }
  }, [
    canSubmitSignature,
    capturedImage,
    signatureMode,
    setSession,
    sipRoute,
    uploadSignature,
  ]);

  const submitSignatureOnce = useSubmitGuard(submitSignature);

  const sipBack = useSipCreationBackNavigation({
    investmentOrderId,
    lockWhileLoading: true,
    step: 'signature',
  });

  function handleModeChange(nextMode: SignatureMode) {
    setSignatureMode(nextMode);
    setErrorMessage(undefined);
  }

  function renderSignatureInput() {
    if (signatureMode === 'style') {
      return (
        <StyleTab
          ref={styleRef}
          face={selectedStyle}
          locked={isPanNameLocked}
          name={signatureName}
          onFaceChange={setSelectedStyle}
          onNameChange={setEditableName}
        />
      );
    }
    if (signatureMode === 'draw') {
      return (
        <DrawTab ref={drawRef} strokes={strokes} onStrokesChange={setStrokes} />
      );
    }
    return (
      <UploadTab
        captured={capturedImage}
        onCaptured={setCapturedImage}
        onClear={handleRetake}
        onError={setErrorMessage}
      />
    );
  }

  let submitButtonStatus: 'loading' | 'default' | 'disabled' = 'disabled';
  if (canSubmitSignature) submitButtonStatus = 'default';
  if (isSubmitting) submitButtonStatus = 'loading';

  return (
    <Page contentClassName="gap-5">
      <PageHeader
        faqPage={FAQPage.KYC_SIGNATURE}
        pageName="Signature"
        leftContent={<IconButton variant="back" onPress={sipBack.onBack} />}
      />

      <View className="gap-1">
        <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
          Add your signature
        </Text>
        <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          Used to eSign your KYC form.
        </Text>
      </View>

      <SegmentedTabs
        value={signatureMode}
        disabled={isSubmitting}
        onChange={handleModeChange}
      />

      {!isStyleLoading ? (
        <ScrollView
          pointerEvents={isSubmitting ? 'none' : 'auto'}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 16 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {renderSignatureInput()}
        </ScrollView>
      ) : (
        <View className="items-center py-10">
          <LoadingSpinner />
        </View>
      )}

      {visibleError ? (
        <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
          {visibleError}
        </Text>
      ) : null}

      <PageFooter>
        <View className="w-full gap-2">
          <Button
            size="lg"
            status={submitButtonStatus}
            widthStyle="fill"
            onPress={() => void submitSignatureOnce()}
          >
            Use this signature
          </Button>
          <View className="flex-row items-center justify-center gap-1">
            <NativeWindLucideIcon
              className="text-semantic-success"
              icon={ShieldCheck}
              size={12}
            />
            <Text className="font-mulish text-mobile-body-text text-text-secondary">
              UIDAI-compliant eSign
            </Text>
          </View>
        </View>
      </PageFooter>
    </Page>
  );
}

export default function SignatureScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen={SCREEN}>
      <SignatureFlow />
    </ErrorBoundary>
  );
}
