import { View } from 'react-native';

import IdentityShield from '@/assets/images/verification/identity-shield.svg';

/** Gold identity shield (`4960:25944`). */
export function IdentityShieldIcon() {
  return (
    <View className="h-[50px] w-[50px]">
      <IdentityShield height={50} width={50} />
    </View>
  );
}
