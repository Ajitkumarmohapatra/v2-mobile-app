import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export interface PageFrameProps {
  /** Outer container classes. */
  className?: string;
  children?: ReactNode;
}

/**
 * The frame every screen shares: safe-area insets and the readable-width
 * column inside them.
 *
 * Split out of {@link Page} so a shell that keeps one header and one footer
 * across several swappable bodies — the home tabs — can own a single frame,
 * rather than each body carrying insets of its own and remounting them on
 * every switch.
 */
export function PageFrame({ className, children }: PageFrameProps) {
  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      className={cn('relative flex-1 bg-bg-page', className)}
    >
      <View className="mx-auto w-full max-w-readable flex-1 flex-col p-0">
        {children}
      </View>
    </SafeAreaView>
  );
}
