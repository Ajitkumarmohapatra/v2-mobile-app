import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { haptics } from '@/lib/feedback';
import { X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BankAccountCard, type BankAccountItem } from './bank-account-card';

export function BankPicker({
  accounts,
  selectedId,
  lockedBankId,
  onSelect,
  onAdd,
}: {
  accounts: BankAccountItem[];
  selectedId: string;
  lockedBankId?: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draftId, setDraftId] = useState('');
  const adding = useRef(false);
  const openPicker = () => {
    setDraftId(selectedId || accounts[0]?.id || '');
    setOpen(true);
  };
  return (
    <>
      <Button variant="link" onPress={openPicker}>
        Change
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        onClosed={() => {
          if (!adding.current) return;
          adding.current = false;
          onAdd();
        }}
        maxHeight="screen-lg"
        showHandle={false}
        contentClassName="gap-4"
      >
        <View className="items-end">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close bank selection"
            onPress={() => setOpen(false)}
            className="rounded-full bg-bg-icon-bg p-2"
          >
            <NativeWindLucideIcon
              icon={X}
              size={24}
              className="text-text-primary"
            />
          </Pressable>
        </View>
        <Text className="font-mulish-bold text-mobile-heading-2 text-text-primary">
          Select your bank account
        </Text>
        {accounts.map((account) => (
          <BankAccountCard
            key={account.id}
            account={account}
            className="border border-border-subtle bg-bg-surface-alt"
            selected={account.id === draftId}
            disabled={Boolean(lockedBankId && lockedBankId !== account.id)}
            onPress={() => {
              haptics.selection();
              setDraftId(account.id);
            }}
          />
        ))}
        <Button
          size="lg"
          widthStyle="fill"
          status={
            draftId && accounts.some((account) => account.id === draftId)
              ? 'default'
              : 'disabled'
          }
          onPress={() => {
            onSelect(draftId);
            setOpen(false);
          }}
        >
          Continue
        </Button>
        {!lockedBankId ? (
          <Button
            variant="link"
            widthStyle="fill"
            onPress={() => {
              adding.current = true;
              setOpen(false);
            }}
          >
            Add another bank account
          </Button>
        ) : null}
      </Drawer>
    </>
  );
}
