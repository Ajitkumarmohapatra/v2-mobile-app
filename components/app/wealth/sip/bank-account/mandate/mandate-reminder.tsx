import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Info } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import {
  BankAccountCard,
  type BankAccountItem,
} from '../accounts/bank-account-card';

/** No redirect occurs until the visible reminder has counted down and closed. */
export function MandateReminder({
  bank,
  onContinue,
  onCancel,
}: {
  bank: BankAccountItem;
  onContinue: () => void;
  onCancel: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [seconds, setSeconds] = useState(3);
  const cancelled = useRef(false);
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      setSeconds((value) => Math.max(0, value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [open]);
  useEffect(() => {
    if (seconds === 0) setOpen(false);
  }, [seconds]);
  const cancel = () => {
    cancelled.current = true;
    setOpen(false);
  };
  return (
    <Drawer
      open={open}
      onClose={cancel}
      onClosed={() => (cancelled.current ? onCancel() : onContinue())}
      maxHeight="fit"
      showHandle={false}
      contentClassName="gap-4"
    >
      <View className="items-center">
        <NativeWindLucideIcon
          icon={Info}
          size={56}
          className="text-semantic-warning"
        />
      </View>
      <Text className="text-center font-mulish-bold text-mobile-heading-2 leading-[150%] text-text-primary">
        Use the same bank account to setup your UPI AutoPay
      </Text>
      <BankAccountCard
        account={bank}
        selected
        className="border border-border-subtle bg-bg-surface-alt"
      />
      <Button
        size="lg"
        widthStyle="fill"
        status="disabled"
      >{`Redirecting to Cybrilla in ${seconds} seconds`}</Button>
    </Drawer>
  );
}
