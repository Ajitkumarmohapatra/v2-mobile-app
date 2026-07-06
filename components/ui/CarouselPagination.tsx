import { cn } from '@/lib/utils';
import { View } from 'react-native';

export interface CarouselPaginationProps {
  count: number;
  activeIndex: number;
  className?: string;
}

/** BM Design `Pagination` — wide active pill + inactive dots. */
export function CarouselPagination({
  count,
  activeIndex,
  className,
}: CarouselPaginationProps) {
  if (count <= 1) return null;

  return (
    <View
      className={cn(
        'flex-row items-center justify-center gap-space-8',
        className,
      )}
    >
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          className={cn(
            'h-2 rounded-pill',
            index === activeIndex
              ? 'w-6 bg-brand-accent'
              : 'w-2 bg-brand-secondary',
          )}
        />
      ))}
    </View>
  );
}
