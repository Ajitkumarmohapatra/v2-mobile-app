import type { LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { PageHeading } from '@/components/ui-v2/page';

export interface DetailsIntroProps {
  icon: LucideIcon;
  leadingText: string;
  highlightedText: string;
  description: string;
}

/**
 * Centred icon + heading + one line of why-we-ask, matching the DigiLocker
 * step's opening block.
 *
 * Both additional-details screens used the same left-aligned "A few last
 * details" heading, so completing one and landing on the next looked like the
 * form had failed to submit. Each screen now names what it is asking for.
 */
export function DetailsIntro({
  icon,
  leadingText,
  highlightedText,
  description,
}: DetailsIntroProps) {
  return (
    <View className="w-full items-center gap-2">
      <View className="h-12 w-12 items-center justify-center">
        <NativeWindLucideIcon
          className="text-semantic-warning"
          icon={icon}
          size={44}
          strokeWidth={2}
        />
      </View>
      <PageHeading
        className="text-center"
        highlightedText={highlightedText}
        leadingText={leadingText}
      />
      <Text
        className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary"
        style={{ textAlign: 'center' }}
      >
        {description}
      </Text>
    </View>
  );
}
