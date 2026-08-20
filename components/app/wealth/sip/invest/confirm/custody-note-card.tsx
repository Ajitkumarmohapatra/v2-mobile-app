import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { DISTRIBUTOR_ARN } from '@/lib/wealth/distributor';
import { ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

/**
 * The two registrations behind the order. `AMFI` names who distributed it and
 * under which ARN; `UPI Autopay • NPCI` names the rail the debit runs on — the
 * same one `Mode of payment` states on the confirmation card.
 */
const CUSTODY_CREDENTIALS = [
  `AMFI • ${DISTRIBUTOR_ARN}`,
  'UPI Autopay • NPCI',
] as const;

function CredentialChip({ label }: { label: string }) {
  return (
    <View className="rounded-pill bg-bg-chip px-3 py-1">
      <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
        {label}
      </Text>
    </View>
  );
}

export interface CustodyNoteCardProps {
  title?: string;
}

/**
 * Where the money actually sits, said plainly on the screen that confirms it
 * left the user's bank.
 *
 * Shown when the screen is reopened rather than reached from consent: by then
 * the question is no longer "did it work" but "who is holding this", and the
 * honest answer — the fund house, not us — is also the reassuring one.
 */
export function CustodyNoteCard({
  title = 'Held with the fund house, not BlinkMoney',
}: CustodyNoteCardProps) {
  return (
    <Card
      contentClassName="w-full gap-2"
      className="w-full gap-2 rounded-xl bg-bg-card px-4 py-3"
    >
      <View className="w-full flex-row items-start gap-2">
        <View className="size-9 items-center justify-center rounded-lg bg-bg-icon-bg">
          <NativeWindLucideIcon
            className="text-brand-icons"
            icon={ShieldCheck}
            size={20}
          />
        </View>

        <View className="min-w-0 flex-1 gap-2">
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-primary">
            {title}
          </Text>
        </View>
      </View>
      <View className="w-full flex-row flex-wrap items-center gap-2">
        {CUSTODY_CREDENTIALS.map((label) => (
          <CredentialChip key={label} label={label} />
        ))}
      </View>
    </Card>
  );
}
