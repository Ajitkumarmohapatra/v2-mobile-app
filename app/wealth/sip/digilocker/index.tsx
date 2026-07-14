import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { ROUTES } from '@/lib/routes';

import { DigilockerAuthorizeScreen } from './_screens/authorize-screen';
import { DigilockerProcessingScreen } from './_screens/processing-screen';
import { DigilockerVerifiedScreen } from './_screens/verified-screen';

type DigilockerStep = 'authorize' | 'processing' | 'verified';

const REDIRECT_MIN_MS = 3000;
const SUCCESS_MIN_MS = 2500;

/**
 * DigiLocker identity verification — one route, state-driven
 * (`4960:25928` → `4960:25905` → `5723:19953`):
 * - `authorize`: consent checkbox + continue CTA,
 * - `processing`: redirect interstitial, auto-advances,
 * - `verified`: success, auto-continues to invest confirm.
 *
 * Screens render in `_screens/`; this file owns the step state and timers.
 */
export default function DigilockerScreen() {
  const [step, setStep] = useState<DigilockerStep>('authorize');
  const [authorised, setAuthorised] = useState(false);

  useEffect(() => {
    if (step === 'processing') {
      const timer = setTimeout(() => setStep('verified'), REDIRECT_MIN_MS);
      return () => clearTimeout(timer);
    }
    if (step === 'verified') {
      const timer = setTimeout(() => {
        router.replace(ROUTES.investConfirm);
      }, SUCCESS_MIN_MS);
      return () => clearTimeout(timer);
    }
  }, [step]);

  if (step === 'processing') return <DigilockerProcessingScreen />;
  if (step === 'verified') return <DigilockerVerifiedScreen />;

  return (
    <DigilockerAuthorizeScreen
      authorised={authorised}
      onAuthorisedChange={setAuthorised}
      onContinue={() => {
        if (authorised) setStep('processing');
      }}
    />
  );
}
