import type { LucideIcon, LucideProps } from 'lucide-react-native';
import { cssInterop } from 'nativewind';

import { cn } from '@/lib/utils';

const interopped = new WeakSet<LucideIcon>();

function ensureInterop(icon: LucideIcon) {
  if (interopped.has(icon)) return;
  cssInterop(icon, {
    className: {
      target: 'style',
      nativeStyleToProp: { color: true },
    },
  });
  interopped.add(icon);
}

export interface NativeWindLucideIconProps extends LucideProps {
  icon: LucideIcon;
  className?: string;
}

export function NativeWindLucideIcon({
  icon: Icon,
  className,
  ...props
}: NativeWindLucideIconProps) {
  ensureInterop(Icon);
  return <Icon className={cn(className)} {...props} />;
}
