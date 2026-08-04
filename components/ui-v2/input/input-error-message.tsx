import { CircleAlert } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';

export interface InputErrorMessageProps {
  children?: ReactNode;
  className?: string;
  testID?: string;
}

const errorTextClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error';

function hasContent(node: ReactNode) {
  if (node == null || typeof node === 'boolean') return false;
  if (typeof node === 'string') return node.length > 0;
  return true;
}

function isTextLike(node: ReactNode) {
  return typeof node === 'string' || typeof node === 'number';
}

/** Canonical inline validation error shown directly below an input control. */
export function InputErrorMessage({
  children,
  className,
  testID,
}: InputErrorMessageProps) {
  if (!hasContent(children)) return null;

  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      className="flex-row items-center gap-1"
      testID={testID}
    >
      <NativeWindLucideIcon
        className="shrink-0 text-semantic-error"
        icon={CircleAlert}
        size={16}
        strokeWidth={2}
      />
      {isTextLike(children) ? (
        <Text className={cn(errorTextClass, className)}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}
