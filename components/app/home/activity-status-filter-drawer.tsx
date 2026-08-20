import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { Numerals } from '@/components/ui-v2/numerals';
import { RadioGroup, RadioGroupItem } from '@/components/ui-v2/radio-group';
import {
  ACTIVITY_STATUS_KEYS,
  ACTIVITY_STATUS_LABEL,
  type ActivityStatusFilter,
  type ActivityStatusKey,
} from '@/lib/home/activity-model';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

const STATUS_HINT: Record<ActivityStatusKey, string> = {
  active: 'Still debiting on schedule.',
  cancelled: 'Stopped, kept here for your record.',
  failed: 'Stopped on its own. Start a new SIP to invest again.',
};

export function ActivityStatusFilterDrawer({
  open,
  sectionLabel,
  filter,
  counts,
  onApply,
  onClose,
}: {
  open: boolean;
  /** e.g. `Daily SIP` — names which section the filter will narrow. */
  sectionLabel: string;
  filter: ActivityStatusFilter;
  counts: Record<ActivityStatusKey, number>;
  onApply: (filter: ActivityStatusFilter) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ActivityStatusFilter>(filter);

  useEffect(() => {
    if (open) setDraft(filter);
  }, [filter, open]);

  return (
    <Drawer open={open} onClose={onClose}>
      <View className="gap-4 pb-2">
        <View className="gap-1">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-primary">
            {`Filter ${sectionLabel}`}
          </Text>
          <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
            Show one status at a time, or reset to see every SIP in this
            section.
          </Text>
        </View>

        <RadioGroup
          accessibilityLabel="Filter by SIP status"
          itemClassName="w-full rounded-xl  bg-bg-card"
          radioPosition="right-center"
          value={draft ?? ''}
          variant="outline"
          onValueChange={(next) => setDraft(next as ActivityStatusKey)}
        >
          {ACTIVITY_STATUS_KEYS.map((key) => (
            <RadioGroupItem
              key={key}
              accessibilityLabel={`${ACTIVITY_STATUS_LABEL[key]}, ${counts[key]} SIPs`}
              contentClassName="min-w-0 flex-1"
              value={key}
            >
              <View className="w-full gap-0.5">
                <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
                  <Numerals className="font-mulish-bold">
                    {`${ACTIVITY_STATUS_LABEL[key]} (${counts[key]})`}
                  </Numerals>
                </Text>
                <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                  {STATUS_HINT[key]}
                </Text>
              </View>
            </RadioGroupItem>
          ))}
        </RadioGroup>

        <View className="flex-row gap-2">
          <Button
            className="flex-1"
            size="lg"
            onPress={() => {
              onApply(draft);
              onClose();
            }}
          >
            Apply
          </Button>
          <Button
            className="flex-1"
            size="lg"
            status={draft == null ? 'disabled' : 'default'}
            variant="outline"
            onPress={() => setDraft(null)}
          >
            Reset
          </Button>
        </View>
      </View>
    </Drawer>
  );
}
