import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export interface HeroCardProps {
  title: string;
  subtitle?: string;
  value?: string;
  action?: ReactNode;
  className?: string;
}

/** BM Design `hero-card` — dashboard hero summary. */
export function HeroCard({
  title,
  subtitle,
  value,
  action,
  className,
}: HeroCardProps) {
  return (
    <View
      className={cn(
        'w-full gap-space-8 rounded-large-card bg-bg-card p-space-16',
        className,
      )}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
        })}
      >
        {title}
      </Text>
      {value ? (
        <Text
          className={textStyleClassName(mobileTextStyles.h1Numbers, {
            colorClass: 'text-text-heading',
          })}
        >
          {value}
        </Text>
      ) : null}
      {subtitle ? (
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          {subtitle}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

export interface StatCardProps {
  label: string;
  value: string;
  helper?: string;
  className?: string;
}

/** BM Design `stat-card` — compact metric tile. */
export function StatCard({ label, value, helper, className }: StatCardProps) {
  return (
    <View
      className={cn(
        'min-w-0 flex-1 gap-1 rounded-small-card bg-bg-card p-space-12',
        className,
      )}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: 'text-text-secondary',
        })}
      >
        {label}
      </Text>
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-heading',
        })}
      >
        {value}
      </Text>
      {helper ? (
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-highlighted-text',
          })}
        >
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

export interface SummaryCardProps {
  title: string;
  rows: { label: string; value: string }[];
  className?: string;
}

/** BM Design `summary-card` — label/value summary block. */
export function SummaryCard({ title, rows, className }: SummaryCardProps) {
  return (
    <View
      className={cn(
        'w-full gap-space-12 rounded-small-card bg-bg-card p-space-16',
        className,
      )}
    >
      <Text
        className={textStyleClassName(mobileTextStyles.h3, {
          colorClass: 'text-text-heading',
        })}
      >
        {title}
      </Text>
      {rows.map((row) => (
        <View
          key={row.label}
          className="flex-row items-center justify-between gap-space-8"
        >
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-text-secondary',
            })}
          >
            {row.label}
          </Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}
