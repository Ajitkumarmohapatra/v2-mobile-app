import { ROUTES } from '@/lib/routes';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { IconButton } from '@/components/app/_shared';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui-v2/accordion/accordion';
import { Button } from '@/components/ui-v2/button';
import { HelpDrawer } from '@/components/app/_shared';
import { mobileTextStyles, textStyleClassName, textStyleProps } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { WITHDRAW_FAQ_ITEMS } from './_shared/withdraw-data';
import { AvailableToWithdrawCard } from '@/components/app/home/withdraw/available-to-withdraw-card';
import { BorrowComparisonTable } from '@/components/app/home/withdraw/borrow-comparison-table';
import { BorrowPromoBanner } from '@/components/app/home/withdraw/borrow-promo-banner';

/** Redeem / withdraw holding screen (`4960:27187`). */
export default function WithdrawScreen() {
  const [helpVisible, setHelpVisible] = useState(false);

  return (
    <>
      <Page contentClassName="gap-space-24">
        <PageHeader
          pageName="Withdraw"
          leftContent={<IconButton variant="back" onPress={() => router.back()} />}
          rightContent={<IconButton variant="help" onPress={() => setHelpVisible(true)} />}
        />

        <Text
          style={textStyleProps(mobileTextStyles.h1)}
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
      
        <PageFooter>
          <Button
            size="lg" widthStyle="fill"
            onPress={() => router.push(ROUTES.homeWithdrawSelectFolios)}
          >
            Continue to withdraw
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
