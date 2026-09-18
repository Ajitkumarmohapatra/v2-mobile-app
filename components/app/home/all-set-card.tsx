import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { growDate } from '@/lib/wealth/grow-dashboard-model';
import { Leaf } from 'lucide-react-native';
import { Text, View } from 'react-native';

/** The card's body, for surfaces that already have a card around it. */
export function AllSetContent({ nextDebit }: { nextDebit: string }) {
  return (
    <>
      <View className="size-12 items-center justify-center rounded-full bg-semantic-succ-bg">
        <NativeWindLucideIcon
          icon={Leaf}
          size={24}
          className="text-semantic-success"
        />
      </View>
      <View className="items-center gap-1">
        <Text className="font-mulish-bold text-mobile-heading-3 text-text-primary">
          You&apos;re all set
        </Text>
        <Text className="text-center font-mulish text-mobile-body-text leading-150 text-text-secondary">
          Nothing to do. Your first payment leaves your bank on{' '}
          <Text className="font-mulish-bold">{growDate(nextDebit)}</Text>.
        </Text>
      </View>
    </>
  );
}

export function AllSetCard({ nextDebit }: { nextDebit: string }) {
  return (
    <Card
      bg="card"
      className="rounded-xl"
      contentClassName="items-center gap-4 px-5 py-6"
    >
      <AllSetContent nextDebit={nextDebit} />
    </Card>
  );
}
