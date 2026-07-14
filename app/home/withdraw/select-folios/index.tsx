import { ROUTES } from '@/lib/routes';
import { AppButton } from '@/components/ui/button/button';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { HelpDrawer } from '@/components/ui/sheet/drawer-sheet';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  DEFAULT_SELECTED_FOLIO_IDS,
  WITHDRAW_FAQ_ITEMS,
  WITHDRAW_FOLIOS,
} from '../_shared/withdraw-data';
import { AvailableToWithdrawCard } from '../_components/available-to-withdraw-card';
import { BorrowFundsBanner } from '../_components/borrow-funds-banner';
import { FolioSelectRow } from '../_components/folio-select-row';
import { OrDivider } from '../_components/or-divider';

/** Select folios to withdraw (`4960:26531`). */
export default function SelectFoliosScreen() {
  const [helpVisible, setHelpVisible] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    DEFAULT_SELECTED_FOLIO_IDS,
  );

  const allSelected = selectedIds.length === WITHDRAW_FOLIOS.length;
  const someSelected = selectedIds.length > 0;

  const toggleFolio = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((folioId) => folioId !== id)
        : [...current, id],
    );
  };

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : WITHDRAW_FOLIOS.map((folio) => folio.id));
  };

  return (
    <>
      <AppPage
        contentClassName="gap-space-24"
        footer={
          <AppButton
            disabled={!someSelected}
            size="large"
            onPress={() => router.push(ROUTES.homeWithdrawAmount)}
          >
            Continue
          </AppButton>
        }
        header={
          <PageHeader
            showBack
            title="Withdraw funds"
            onBackPress={() => router.back()}
            onHelpPress={() => setHelpVisible(true)}
          />
        }
      >
        <AvailableToWithdrawCard infoMessage="You'll lose the power of compounding on your investments. Try LAMF instead" />

        <View className="w-full gap-space-8">
          <View className="w-full flex-row items-center gap-space-8">
            <CheckboxInput
              boxClassName={cn(
                !allSelected && 'border-border-accent bg-neutrals-white',
              )}
              checked={allSelected}
              className="w-auto shrink-0"
              size="sm"
              onCheckedChange={toggleSelectAll}
            />
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-primary',
              })}
            >
              Select a folios
            </Text>
          </View>

          {WITHDRAW_FOLIOS.map((folio) => (
            <FolioSelectRow
              key={folio.id}
              folio={folio}
              selected={selectedIds.includes(folio.id)}
              onToggle={() => toggleFolio(folio.id)}
            />
          ))}
        </View>

        <OrDivider />
        <BorrowFundsBanner />
      </AppPage>

      <HelpDrawer
        items={WITHDRAW_FAQ_ITEMS.map((item) => ({
          question: item.question,
          answer: item.answer,
        }))}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
