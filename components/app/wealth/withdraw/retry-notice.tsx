import { Button } from '@/components/ui-v2/button';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export function RetryNotice({
  message,
  isRetrying,
  onRetry,
  className,
  messageClassName,
}: {
  message: string;
  isRetrying: boolean;
  onRetry: () => void;
  className?: string;
  messageClassName?: string;
}) {
  return (
    <View className={cn('gap-2', className)}>
      <Text
        accessibilityRole="alert"
        className={cn(
          'font-mulish text-mobile-secondary-text text-text-secondary',
          messageClassName,
        )}
      >
        {message}
      </Text>
      <Button
        size="sm"
        variant="outline"
        status={isRetrying ? 'loading' : 'default'}
        onPress={onRetry}
      >
        Retry
      </Button>
    </View>
  );
}
