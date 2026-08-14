import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export interface PageFrameProps {
  className?: string;
  children?: ReactNode;
}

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
