import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { Button } from '@/components/ui-v2/button';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useAddBankAccount } from '@/hooks/wealth/sip/bank-account/add';
import { ROUTES } from '@/lib/routes';

export default function AddBankScreen() {
  const flow = useAddBankAccount(() => router.replace(ROUTES.bankAccounts));
  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        pageName="Add bank"
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
      />
      <Stepper currentStep={3} totalSteps={7} />
      <View className="gap-space-8">
        <Text className="font-mulish-bold text-2xl text-text-primary">
          Add your bank account
        </Text>
        <Text className="text-text-secondary">
          Fetch securely or enter the details manually.
        </Text>
      </View>
      <Button
        size="lg"
        widthStyle="fill"
        status={flow.loading ? 'disabled' : 'default'}
        onPress={() => void flow.fetchBank()}
      >
        {flow.loading ? 'Please wait…' : 'Fetch bank account securely'}
      </Button>
      <View className="items-center">
        <Text className="text-text-secondary">or enter manually</Text>
      </View>
      <View className="gap-space-16 rounded-small-card bg-bg-card p-space-16">
        <TextInput
          label="Account holder name"
          required
          value={flow.holderName}
          onChangeText={flow.setHolderName}
        />
        <TextInput
          keyboardType="number-pad"
          label="Account number"
          required
          value={flow.accountNumber}
          onChangeText={flow.setAccountNumber}
        />
        <TextInput
          keyboardType="number-pad"
          label="Re-enter account number"
          required
          value={flow.reAccountNumber}
          onChangeText={flow.setReAccountNumber}
          error={
            flow.reAccountNumber && flow.reAccountNumber !== flow.accountNumber
              ? 'Account numbers do not match'
              : undefined
          }
        />
        <TextInput
          autoCapitalize="characters"
          label="IFSC code"
          required
          value={flow.ifsc}
          onChangeText={flow.setIfsc}
          error={flow.ifscError}
        />
        {flow.ifscLoading ? (
          <View className="bg-bg-muted h-4 w-32 animate-pulse rounded" />
        ) : null}
      </View>
      {flow.error ? (
        <Text className="text-semantic-error">{flow.error}</Text>
      ) : null}
      <PageFooter>
        <Button
          size="lg"
          widthStyle="fill"
          status={!flow.canSubmit || flow.loading ? 'disabled' : 'default'}
          onPress={() => void flow.submit()}
        >
          {flow.loading ? 'Adding account…' : 'Confirm details'}
        </Button>
      </PageFooter>
    </Page>
  );
}
