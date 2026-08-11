import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';
import { RefreshCw, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

/** What the state is about, expressed as the icon badge's colour. */
export type FeedbackStateTone = 'neutral' | 'info' | 'warning' | 'error';

const TONE_BADGE: Record<FeedbackStateTone, string> = {
  neutral: 'border-text-secondary/15 bg-bg-icon-bg',
  info: 'border-brand-secondary/15 bg-brand-tint-light',
  warning: 'border-semantic-warning/20 bg-semantic-warn-bg',
  error: 'border-semantic-error/20 bg-semantic-error-bg',
};

const TONE_ICON: Record<FeedbackStateTone, string> = {
  neutral: 'text-text-secondary',
  info: 'text-brand-secondary',
  warning: 'text-semantic-warning',
  error: 'text-semantic-error',
};

export interface FeedbackStateProps {
  /** Short headline, e.g. "Couldn't load funds". */
  title: string;
  /** Optional supporting line explaining what to do next. */
  description?: string;
  /**
   * Icon for the badge above the title.
   *
   * Gives a wordless read of *what kind* of state this is before the copy is
   * parsed, which matters most on the states a user lands in unexpectedly.
   */
  icon?: LucideIcon;
  /** Default `neutral`. Colours the badge only — never the copy. */
  tone?: FeedbackStateTone;
  /**
   * Inline action.
   *
   * Prefer the screen's footer for the action a state's whole purpose is to
   * offer: a small button inside a card does not read as the way forward. This
   * is for states whose action is genuinely secondary to the surrounding page.
   */
  actionLabel?: string;
  onAction?: () => void;
  /** Shows the action in its loading state (e.g. while refetching). */
  loading?: boolean;
  /** Keeps a visible action unavailable without disguising it as loading. */
  actionDisabled?: boolean;
  className?: string;
}

/**
 * Shared error / empty state, composed from ui-v2 `Card` + `Button`.
 *
 * Use instead of hand-rolling a Pressable + Text block so every flow's failure
 * and empty states look and behave identically.
 */
export function FeedbackState({
  title,
  description,
  icon,
  tone = 'neutral',
  actionLabel,
  onAction,
  loading = false,
  actionDisabled = false,
  className,
}: FeedbackStateProps) {
  return (
    <Card
      align="center"
      border
      className={className}
      contentClassName="gap-2 px-4 py-6"
      justify="center"
      width="fill"
    >
      {icon ? (
        <View
          className={cn(
            'mb-1 size-12 items-center justify-center rounded-full border',
            TONE_BADGE[tone],
          )}
        >
          <NativeWindLucideIcon
            className={TONE_ICON[tone]}
            icon={icon}
            size={22}
          />
        </View>
      ) : null}

      <Text className="text-center font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
        {title}
      </Text>

      {description ? (
        <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <View className="w-full pt-4">
          <Button
            className="items-center justify-center"
            icon={RefreshCw}
            iconPosition="left"
            size="sm"
            widthStyle="fill"
            status={
              loading ? 'loading' : actionDisabled ? 'disabled' : 'default'
            }
            variant="secondary"
            onPress={onAction}
            textClassName="text-center"
          >
            {actionLabel}
          </Button>
        </View>
      ) : null}
    </Card>
  );
}
