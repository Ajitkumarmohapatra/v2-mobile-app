import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme-tokens';
import { Text, View } from 'react-native';

export interface OrderCardProps {
  title: string;
  subtitle?: string;
  amount?: string;
  status?: string;
  className?: string;
}

/** BM Design `order-card` — transaction / order row card. */
export function OrderCard({
  title,
  subtitle,
  amount,
  status,
  className,
}: OrderCardProps) {
  return (
    <View
      className={cn(
        'w-full rounded-small-card bg-bg-card px-space-12 py-space-8',
        className,
      )}
    >
      <View className="flex-row items-start justify-between gap-space-8">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {amount ? (
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            {amount}
          </Text>
        ) : null}
      </View>
      {status ? (
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-highlighted-text',
          })}
        >
          {status}
        </Text>
      ) : null}
    </View>
  );
}
