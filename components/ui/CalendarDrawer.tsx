import { AppButton } from '@/components/ui/AppButton';
import { Calendar } from '@/components/ui/Calendar';
import { DrawerSheet } from '@/components/ui/DrawerSheet';

export interface CalendarDrawerProps {
  visible: boolean;
  onClose: () => void;
  value?: Date;
  onChange?: (date: Date) => void;
  title?: string;
  subtitle?: string;
  confirmLabel?: string;
  onConfirm?: (date: Date) => void;
}

/** BM Design `Calendar Drawyer` — date picker in bottom drawer. */
export function CalendarDrawer({
  visible,
  onClose,
  value,
  onChange,
  title = 'Choose a date',
  subtitle,
  confirmLabel = 'Confirm',
  onConfirm,
}: CalendarDrawerProps) {
  return (
    <DrawerSheet
      footer={
        <AppButton
          disabled={!value}
          onPress={() => {
            if (!value) return;
            onConfirm?.(value);
            onClose();
          }}
        >
          {confirmLabel}
        </AppButton>
      }
      subtitle={subtitle}
      title={title}
      visible={visible}
      onClose={onClose}
    >
      <Calendar value={value} onChange={onChange} />
    </DrawerSheet>
  );
}
