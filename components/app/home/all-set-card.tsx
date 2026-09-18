import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { growDate } from '@/lib/wealth/grow-dashboard-model';
import { Leaf } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

/** Leaf badge + heading + line, for surfaces that already have a card around it. */
export function AllSetBody({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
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
          {title}
        </Text>
        <Text className="text-center font-mulish text-mobile-body-text leading-150 text-text-secondary">
          {children}
        </Text>
      </View>
    </>
  );
}

export function AllSetContent({ nextDebit }: { nextDebit: string }) {
  return (
    <AllSetBody title="You're all set">
      Nothing to do. Your first payment leaves your bank on{' '}
      <Text className="font-mulish-bold">{growDate(nextDebit)}</Text>.
    </AllSetBody>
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
