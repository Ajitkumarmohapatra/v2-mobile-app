import { ShieldEllipsis } from 'lucide-react-native';
import { View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';

/**
 * Gold identity shield (`4960:25944`). The Figma artwork is a stroked shield
 * with three dots, which lucide already ships — so it renders from the icon set
 * rather than a bundled SVG.
 */
export function IdentityShieldIcon() {
  return (
    <View className="h-[50px] w-[50px]">
      <NativeWindLucideIcon
        className="text-semantic-warning"
        icon={ShieldEllipsis}
        size={50}
        strokeWidth={2}
      />
    </View>
  );
}
