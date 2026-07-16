import { RefreshCw } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui-v2/button';
import { Card } from '@/components/ui-v2/card';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

export interface FeedbackStateProps {
  /** Short headline, e.g. "Couldn't load funds". */
  title: string;
  /** Optional supporting line explaining what to do next. */
  description?: string;
  /** Renders the action button when both this and `onAction` are set. */
  actionLabel?: string;
  onAction?: () => void;
  /** Shows the action in its loading state (e.g. while refetching). */
  loading?: boolean;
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
  actionLabel,
  onAction,
  loading = false,
  className,
}: FeedbackStateProps) {
  return (
    <Card
      align="center"
      border
      className={className}
      contentClassName="gap-space-8 py-space-24"
      justify="center"
      width="fill"
    >
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-primary',
        })}
      >
        {title}
      </Text>

      {description ? (
        <Text
          className={`text-center ${textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}`}
        >
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <View className="pt-space-8">
          <Button
            icon={RefreshCw}
            iconPosition="left"
            size="sm"
            status={loading ? 'loading' : 'default'}
            variant="outline"
            onPress={onAction}
          >
            {actionLabel}
          </Button>
        </View>
      ) : null}
    </Card>
  );
}
