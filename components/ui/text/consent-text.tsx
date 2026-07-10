import { Checkbox } from '@/components/ui/input/checkbox';
import { InlineTextLink } from '@/components/ui/text/text-link';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

const bodyClassName = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-primary',
});

export interface ConsentTextProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  onTermsPress?: () => void;
  onPrivacyPress?: () => void;
  disabled?: boolean;
  className?: string;
}

/** BM Design consent row — checkbox + legal copy with inline links. */
export function ConsentText({
  checked,
  onCheckedChange,
  onTermsPress,
  onPrivacyPress,
  disabled = false,
  className,
}: ConsentTextProps) {
  return (
    <View className={cn('flex-row items-start gap-space-8', className)}>
      <View className="pt-[3px]">
        <Checkbox
          checked={checked}
          disabled={disabled}
          onCheckedChange={onCheckedChange}
        />
      </View>
      <Text className={cn(bodyClassName, 'flex-1')} style={{ flex: 1 }}>
        I agree to the{' '}
        <InlineTextLink
          className="font-mulish-bold text-brand-secondary underline"
          onPress={onTermsPress}
        >
          Terms &amp; Conditions
        </InlineTextLink>{' '}
        and{' '}
        <InlineTextLink
          className="font-mulish-bold text-brand-secondary underline"
          onPress={onPrivacyPress}
        >
          Privacy Policy
        </InlineTextLink>
        , and consent to receive relevant marketing and informational
        communications via WhatsApp, RCS, SMS, &amp; email.
      </Text>
    </View>
  );
}
