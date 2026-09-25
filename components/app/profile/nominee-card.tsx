import { DateInput } from '@/components/ui-v2/date-input';
import { SelectInput } from '@/components/ui-v2/input/select-input';
import { TextInput } from '@/components/ui-v2/input/text-input';
import {
  dateToNomineeDob,
  getNomineeDobRange,
  NOMINEE_RELATIONSHIP_OPTIONS,
  nomineeDobToDate,
  type NomineeDraft,
  type NomineeErrors,
  type NomineeField,
} from '@/lib/wealth/nominee';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

const fieldLabelClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';

const relationshipOptions = NOMINEE_RELATIONSHIP_OPTIONS.map((option) => ({
  ...option,
}));

export interface NomineeCardProps {
  draft: NomineeDraft;
  errors: NomineeErrors;
  disabled: boolean;
  shakeSignal: (field: NomineeField) => number;
  onFieldChange: (field: NomineeField, value: string) => void;
  onDateOfBirthChange: (iso: string | null) => void;
}

export function NomineeCard({
  draft,
  errors,
  disabled,
  shakeSignal,
  onFieldChange,
  onDateOfBirthChange,
}: NomineeCardProps) {
  const dobRange = useMemo(() => getNomineeDobRange(), []);

  return (
    <View className="w-full gap-6 rounded-xl border border-border bg-bg-card px-4 py-6">
      <TextInput
        disabled={disabled}
        error={errors.name}
        label="Full name"
        placeholder="Ram Sharma"
        required
        shakeSignal={shakeSignal('name')}
        validation="external"
        value={draft.name}
        variant="kycName"
        onChangeText={(name) => onFieldChange('name', name)}
      />

      <View className="w-full gap-1">
        <Text className={fieldLabelClass}>
          Date of birth{' '}
          <Text className="font-mulish-bold text-semantic-error">*</Text>
        </Text>

        <DateInput
          defaultValue={nomineeDobToDate(draft.dateOfBirth)}
          disabled={disabled}
          error={errors.dateOfBirth}
          maxDate={dobRange.maxDate}
          minDate={dobRange.minDate}
          presentation="sheet"
          shakeSignal={shakeSignal('dateOfBirth')}
          onChange={(date) => onDateOfBirthChange(dateToNomineeDob(date))}
        />
      </View>

      <SelectInput
        disabled={disabled}
        error={errors.relationship}
        label="Relationship with you"
        options={relationshipOptions}
        placeholder="Select relationship"
        presentation="sheet"
        required
        searchable
        shakeSignal={shakeSignal('relationship')}
        value={draft.relationship}
        onValueChange={(relationship) =>
          onFieldChange('relationship', relationship)
        }
      />

      <TextInput
        disabled={disabled}
        error={errors.pan}
        label="PAN"
        required
        placeholder="ABCDE1234F"
        shakeSignal={shakeSignal('pan')}
        validation="external"
        value={draft.pan}
        variant="pan"
        onChangeText={(pan) => onFieldChange('pan', pan)}
      />

      <View className="w-full gap-2 border-t border-border-subtle pt-6">
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
          Optional — these help the registrar reach your nominee faster.
        </Text>
      </View>

      <TextInput
        disabled={disabled}
        error={errors.phone}
        label="Mobile number"
        placeholder="9876543210"
        prefix="+91"
        shakeSignal={shakeSignal('phone')}
        validation="external"
        value={draft.phone}
        variant="mobile"
        onChangeText={(phone) => onFieldChange('phone', phone)}
      />

      <TextInput
        disabled={disabled}
        error={errors.email}
        label="Email address"
        placeholder="nominee@example.com"
        shakeSignal={shakeSignal('email')}
        validation="external"
        value={draft.email}
        variant="email"
        onChangeText={(email) => onFieldChange('email', email)}
      />

      <TextInput
        disabled={disabled}
        error={errors.address}
        label="Address"
        maxLength={110}
        placeholder="213, 1st cross, JP Nagar"
        shakeSignal={shakeSignal('address')}
        validation="external"
        value={draft.address}
        variant="address"
        onChangeText={(address) => onFieldChange('address', address)}
      />
      <TextInput
        disabled={disabled}
        error={errors.pincode}
        label="Pincode"
        keyboardType="number-pad"
        maxLength={6}
        placeholder="560102"
        required={Boolean(draft.address.trim())}
        shakeSignal={shakeSignal('pincode')}
        validation="external"
        value={draft.pincode}
        onChangeText={(pincode) =>
          onFieldChange('pincode', pincode.replace(/\D/g, '').slice(0, 6))
        }
      />
    </View>
  );
}
