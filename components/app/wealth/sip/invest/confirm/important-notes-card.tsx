import { Text, View } from 'react-native';

import { Numerals } from '@/components/ui-v2/numerals';

const NOTES = [
  'Your money will be auto-debited from your linked bank',
  'Make sure your bank has enough balance on the investment date for a successful debit',
  '3 failed payments in a row will pause your investment plan',
] as const;

function NoteItem({ children }: { children: string }) {
  return (
    <View className="w-full flex-row gap-space-8">
      <Text className="font-helvetica text-mobile-body-text leading-[125%] text-text-highlighted-text">
        ✦
      </Text>
      <Text
        className={`flex-1 ${'font-helvetica text-mobile-body-text leading-[125%] text-text-secondary'}`}
      >
        <Numerals>{children}</Numerals>
      </Text>
    </View>
  );
}

/** Important notes card (`5723:20442`). */
export function ImportantNotesCard() {
  return (
    <View className="w-full gap-space-16 rounded-small-card bg-bg-card p-space-16">
      <Text className="font-helvetica-bold text-mobile-heading-3 leading-[16px] text-text-primary">
        Important
      </Text>
      <View className="w-full gap-space-8">
        {NOTES.map((note) => (
          <NoteItem key={note}>{note}</NoteItem>
        ))}
      </View>
    </View>
  );
}
