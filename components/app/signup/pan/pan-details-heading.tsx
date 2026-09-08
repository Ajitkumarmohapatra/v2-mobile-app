import { PageHeading } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';
import { View } from 'react-native';

/**
 * Which job the form is doing, decided by what the auto-fetch came back with.
 *
 * - `pan-only` — the lookup found no PAN, so the screen asks for that alone and
 *   fetches the name and date of birth behind it.
 * - `manual` — nothing was prefilled, the user types their PAN in.
 * - `confirm` — the lookup filled the form and the user checks it.
 * - `recheck` — the lookup filled the form but the check on it failed, so the
 *   user is correcting a named error rather than confirming a good prefill.
 * - `complete` — the PAN is already verified and only the name behind it is
 *   missing, so the screen is asking for that and nothing else.
 */
export type PanDetailsHeadingVariant =
  'pan-only' | 'manual' | 'confirm' | 'recheck' | 'complete';

const HEADING: Record<
  PanDetailsHeadingVariant,
  { leadingText: string; highlightedText: string }
> = {
  'pan-only': { leadingText: 'Enter your', highlightedText: 'PAN' },
  manual: { leadingText: 'Enter your', highlightedText: 'PAN details' },
  confirm: { leadingText: 'Confirm your', highlightedText: 'PAN details' },
  recheck: { leadingText: 'Check your', highlightedText: 'PAN details' },
  complete: { leadingText: 'Confirm your', highlightedText: 'full name' },
};

export function PanDetailsHeading({
  variant,
  className,
}: {
  variant: PanDetailsHeadingVariant;
  className?: string;
}) {
  const heading = HEADING[variant];
  return (
    <View className={cn('gap-2', className)}>
      <PageHeading
        highlightedText={heading.highlightedText}
        leadingText={heading.leadingText}
      />
    </View>
  );
}
