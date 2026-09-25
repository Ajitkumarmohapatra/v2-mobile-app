import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useSaveNomineesMutation } from '@/api/queries/wealth/useWealthQueries';
import type { NomineeRecord } from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import {
  buildNomineeList,
  createNomineeDraft,
  draftFromRecord,
  NOMINEE_FIELDS,
  readNomineeSaveError,
  validateNominee,
  type NomineeDraft,
  type NomineeErrors,
  type NomineeField,
} from '@/lib/wealth/nominee';
import {
  buildSplit,
  isDefaultSplit,
  NEW_NOMINEE_KEY,
  renameSplitRow,
  resetSplit,
  setSplitShare,
  splitError,
  splitTotal,
  type NomineeSplitRow,
} from '@/lib/wealth/nominee-split';
import { useState } from 'react';

const NEW_NOMINEE_NAME = 'This nominee';

interface NomineeFormOptions {
  record?: NomineeRecord;
  nominees: NomineeRecord[];
  isReady: boolean;
}

interface InitialNomineeState {
  subjectKey: string;
  serializedNominees: string;
}

export function useNomineeForm({
  record,
  nominees,
  isReady,
}: NomineeFormOptions) {
  const saveNominees = useSaveNomineesMutation();
  const [initialNomineeState, setInitialNomineeState] =
    useState<InitialNomineeState | null>(null);
  const [draft, setDraft] = useState<NomineeDraft>(createNomineeDraft);
  const [split, setSplit] = useState<NomineeSplitRow[]>([]);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [shakeSignals, setShakeSignals] = useState<
    Partial<Record<NomineeField, number>>
  >({});
  const [saveError, setSaveError] = useState<string>();
  const [serverErrors, setServerErrors] = useState<NomineeErrors>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);

  if (isReady && !initialNomineeState) {
    const subjectKey = record?.id ?? NEW_NOMINEE_KEY;
    setInitialNomineeState({
      subjectKey,
      serializedNominees: JSON.stringify(nominees),
    });
    if (record) setDraft(draftFromRecord(record));
    setSplit(
      buildSplit(
        nominees,
        subjectKey,
        record?.name?.trim() || NEW_NOMINEE_NAME,
      ),
    );
  }

  const subjectKey = initialNomineeState?.subjectKey ?? NEW_NOMINEE_KEY;
  const isEditing = subjectKey !== NEW_NOMINEE_KEY;
  const validationErrors = validateNominee(draft);
  const splitValidationError = splitError(split);

  function clearFieldError(field: NomineeField) {
    setSaveError(undefined);
    setServerErrors((currentErrors) => {
      const remainingErrors = { ...currentErrors };
      delete remainingErrors[field];
      return remainingErrors;
    });
  }

  function setField(field: NomineeField, fieldText: string) {
    if (field === 'dateOfBirth') return;
    clearFieldError(field);
    setDraft((currentDraft) => ({ ...currentDraft, [field]: fieldText }));
    if (field === 'name') {
      setSplit((currentSplit) =>
        renameSplitRow(
          currentSplit,
          subjectKey,
          fieldText.trim() || NEW_NOMINEE_NAME,
        ),
      );
    }
  }

  function setDateOfBirth(dateOfBirth: string | null) {
    clearFieldError('dateOfBirth');
    setDraft((currentDraft) => ({ ...currentDraft, dateOfBirth }));
  }

  function setShare(nomineeKey: string, shareText: string) {
    setSaveError(undefined);
    setSplit((currentSplit) =>
      setSplitShare(currentSplit, nomineeKey, shareText),
    );
  }

  function resetShares() {
    setSaveError(undefined);
    setSplit(resetSplit);
    logEvent(ANALYTICS_EVENT_NAMES.PROFILE_NOMINEE_SPLIT_RESET);
  }

  function shakeField(field: NomineeField) {
    setShakeSignals((currentSignals) => ({
      ...currentSignals,
      [field]: (currentSignals[field] ?? 0) + 1,
    }));
  }

  async function saveNomineeList() {
    if (!isReady || isSubmitted || needsReload || !initialNomineeState) return;
    if (JSON.stringify(nominees) !== initialNomineeState.serializedNominees) {
      setNeedsReload(true);
      setSaveError(
        'Your nominees have changed. Reopen the form from the list before saving.',
      );
      return;
    }

    setServerErrors({});
    setHasAttemptedSubmit(true);
    setSaveError(undefined);

    const firstInvalidField = NOMINEE_FIELDS.find(
      (field) => validationErrors[field],
    );
    if (firstInvalidField) {
      shakeField(firstInvalidField);
      haptics.error();
      return;
    }
    if (splitValidationError) {
      haptics.error();
      return;
    }

    logEvent(
      isEditing
        ? ANALYTICS_EVENT_NAMES.PROFILE_NOMINEE_UPDATED
        : ANALYTICS_EVENT_NAMES.PROFILE_NOMINEE_ADDED,
      { default_split: isDefaultSplit(split), nominee_count: split.length },
    );

    try {
      const nomineesToSave = buildNomineeList({
        records: nominees,
        split,
        subjectKey,
        draft,
      });
      await saveNominees.mutateAsync(nomineesToSave);
      setIsSubmitted(true);
      haptics.success();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/nominees',
        flow: 'profile',
        screen: 'nominee_form',
        action: isEditing ? 'update' : 'add',
        safePayload: { nominee_count: split.length },
      });
      const saveFailure = readNomineeSaveError(
        cause,
        split.findIndex((row) => row.key === subjectKey),
        split.map((row) => row.name),
      );
      setSaveError(saveFailure.message);
      setServerErrors(saveFailure.fieldErrors ?? {});
      if (saveFailure.outcomeUnknown) setNeedsReload(true);
      const firstServerErrorField = NOMINEE_FIELDS.find(
        (field) => saveFailure.fieldErrors?.[field],
      );
      if (firstServerErrorField) shakeField(firstServerErrorField);
      haptics.error();
    }
  }

  const guardedSubmit = useSubmitGuard(saveNomineeList);

  async function submit() {
    try {
      await guardedSubmit();
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/nominees',
        flow: 'profile',
        screen: 'nominee_form',
        action: 'submit_unexpected',
        safePayload: { unexpected: true },
      });
      setSaveError("We couldn't save your nominee. Please retry.");
      haptics.error();
    }
  }

  return {
    draft,
    errors: {
      ...(hasAttemptedSubmit ? validationErrors : {}),
      ...serverErrors,
    },
    isEditing,
    split,
    shouldShowSplit: split.length > 1,
    splitTotal: splitTotal(split),
    splitError: hasAttemptedSubmit ? splitValidationError : undefined,
    isDefaultSplit: isDefaultSplit(split),
    subjectKey,
    isSubmitting: saveNominees.isPending,
    isSubmitted,
    needsReload,
    isInitialized: initialNomineeState !== null,
    saveError,
    shakeSignal: (field: NomineeField) => shakeSignals[field] ?? 0,
    setField,
    setDateOfBirth,
    setShare,
    resetShares,
    submit,
  };
}
