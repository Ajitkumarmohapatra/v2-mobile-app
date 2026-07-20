import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { CheckboxInput } from '@/components/ui-v2/input/checkbox-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { AppRoute, href } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AvailableToWithdrawCard } from '@/components/app/home/withdraw/available-to-withdraw-card';
import { BorrowFundsBanner } from '@/components/app/home/withdraw/borrow-funds-banner';
import { FolioSelectRow } from '@/components/app/home/withdraw/folio-select-row';
import { OrDivider } from '@/components/app/home/withdraw/or-divider';
import {
  DEFAULT_SELECTED_FOLIO_IDS,
  WITHDRAW_FAQ_ITEMS,
  WITHDRAW_FOLIOS,
} from '@/lib/mock/withdraw-data';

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
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Withdraw funds"
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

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

        <PageFooter>
          <Button
            status={!someSelected ? 'disabled' : 'default'}
            size="lg"
            widthStyle="fill"
            onPress={() => router.push(href(AppRoute.HomeWithdrawAmount))}
          >
            Continue
          </Button>
        </PageFooter>
      </Page>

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
