import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion/accordion';
import { AppButton } from '@/components/ui/button/button';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import { HelpDrawer } from '@/components/ui/sheet/drawer-sheet';
import { fontFamilies, mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { WITHDRAW_FAQ_ITEMS } from './_shared/withdraw-data';
import { AvailableToWithdrawCard } from './_components/available-to-withdraw-card';
import { BorrowComparisonTable } from './_components/borrow-comparison-table';
import { BorrowPromoBanner } from './_components/borrow-promo-banner';

/** Redeem / withdraw holding screen (`4960:27187`). */
export default function WithdrawScreen() {
  const [helpVisible, setHelpVisible] = useState(false);

  return (
    <>
      <AppPage
        contentClassName="gap-space-24"
        footer={
          <AppButton
            size="large"
            onPress={() => router.push('/home/withdraw/select-folios' as Href)}
          >
            Continue to withdraw
          </AppButton>
        }
        header={
          <PageHeader
            showBack
            title="Withdraw"
            onBackPress={() => router.back()}
            onHelpPress={() => setHelpVisible(true)}
          />
        }
      >
        <Text
          style={{
            fontFamily: fontFamilies.denton.medium,
            fontSize: 32,
            lineHeight: 38.4,
          }}
        >
          <Text className="text-brand-secondary">Redeem</Text>
          <Text className="text-text-primary"> your funds</Text>
        </Text>

        <AvailableToWithdrawCard />
        <BorrowComparisonTable />
        <BorrowPromoBanner />

        <View className="w-full gap-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Questions you might have
          </Text>

          <Accordion collapsible variant="card">
            {WITHDRAW_FAQ_ITEMS.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger>{item.question}</AccordionTrigger>
                <AccordionContent>
                  <Text
                    className={textStyleClassName(mobileTextStyles.body, {
                      colorClass: 'text-text-secondary',
                    })}
                  >
                    {item.answer}
                  </Text>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <Pressable accessibilityRole="button" onPress={() => {}}>
            <Text
              className={cn(
                'underline',
                textStyleClassName(mobileTextStyles.hyperlink, {
                  colorClass: 'text-text-link',
                }),
              )}
            >
              More questions →
            </Text>
          </Pressable>
        </View>

        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-secondary',
          })}
        >
          *Mutual Funds are subject to market risk, read all scheme related
          documents carefully. Borrowing rates are linked to RBI REPO rate.
          Please check the latest offer in the borrow section.
        </Text>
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
