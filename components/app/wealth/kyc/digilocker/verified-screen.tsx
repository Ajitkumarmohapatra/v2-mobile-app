import { PanVerifiedBadge } from '@/components/app/signup/pan/pan-verified-badge';
import { Page, PageHeading } from '@/components/ui-v2/page';
import { View } from 'react-native';

/** DigiLocker identity verified view (`5723:19953`). */
export function DigilockerVerifiedScreen() {
  return (
    <Page className="bg-bg-page">
      <View className="flex-1 items-center justify-center">
        <View className="w-full items-center gap-6">
          <PanVerifiedBadge />

          <PageHeading
            className="text-center"
            highlightedText="verified"
            leadingText="Digilocker identity"
          />
        </View>
      </View>
    </Page>
  );
}
