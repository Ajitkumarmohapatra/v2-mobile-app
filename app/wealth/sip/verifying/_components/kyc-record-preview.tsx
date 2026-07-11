import {
  mobileTextStyles,
  textStyleClassName,
} from '@/lib/theme';
import { Text, View } from 'react-native';

export interface KycRecordPreviewProps {
  name: string;
  pan: string;
  dob: string;
}

const labelClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const valueClass = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});

const badgeClass = textStyleClassName(mobileTextStyles.tertiary, {
  colorClass: 'text-text-primary',
});

function KycDivider() {
  return <View className="h-px w-full bg-border-subtle" />;
}

function KycRow({
  label,
  value,
  valueClassName = valueClass,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className={labelClass}>{label}</Text>
      <Text className={`${valueClassName} text-right`}>{value}</Text>
    </View>
  );
}

/** KYC card preview (`4960:22865`, `4960:22653`). */
export function KycRecordPreview({ name, pan, dob }: KycRecordPreviewProps) {
  const titleClass = `${textStyleClassName(mobileTextStyles.body, {
    colorClass: 'text-text-primary',
  })} font-mulish-bold`;

  const kycStatusClass = `${textStyleClassName(mobileTextStyles.body, {
    colorClass: 'text-brand-secondary',
  })} font-mulish-bold text-right`;

  return (
    <View className="w-full">
      <View className="flex-row items-center justify-between rounded-t-small-card bg-bg-elevated p-space-16">
        <Text className={titleClass}>KYC Record Found</Text>
        <View className="rounded-pill border-[0.5px] border-brand-accent bg-semantic-succ-bg px-space-8 py-space-2">
          <Text className={badgeClass}>NSDL verified</Text>
        </View>
      </View>

      <View className="gap-space-16 rounded-b-small-card bg-bg-card p-space-16">
        <KycRow label="Name" value={name} />
        <KycDivider />
        <KycRow label="PAN" value={pan} />
        <KycDivider />
        <KycRow label="Date of birth" value={dob} />
        <KycDivider />
        <KycRow
          label="KYC status"
          value="Active & Valid"
          valueClassName={kycStatusClass}
        />
      </View>
    </View>
  );
}
