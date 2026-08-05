import { ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';

export interface SecuredNoteProps {
  children: string;
}

/**
 * The one-line reassurance that sits under a CTA on every screen that asks for
 * identity data. Shared so the icon, size and tone stay identical across the
 * KYC and additional-details steps rather than drifting per screen.
 */
export function SecuredNote({ children }: SecuredNoteProps) {
  return (
    <View className="w-full flex-row items-center justify-center gap-1">
      <NativeWindLucideIcon
        className="text-brand-decorative"
        icon={ShieldCheck}
        size={16}
        strokeWidth={1.9}
      />
      <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
        {children}
      </Text>
    </View>
  );
}
