import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { canonicalReferralCode } from '@/api/services/rewards';
import { useHaptics } from '@/lib/haptics';
import { logError } from '@/lib/observability';
import {
  devFallbackReferralCode,
  referralLink,
  referralShareMessage,
} from '@/lib/rewards';
import { useUserStore } from '@/store/user';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Share } from 'react-native';

/** How long a button stays in its "copied" state before reverting. */
const COPIED_RESET_MS = 2000;

export type ReferralCopyTarget = 'code' | 'link';

export interface UseReferralInvite {
  /** Canonical referral code, or `''` when the profile carries none. */
  code: string;
  /** Shareable URL. Always present — it degrades to the plain landing page. */
  link: string;
  /** False when there is no code to hand out yet. */
  hasCode: boolean;
  /** Which value was just copied, for transient button feedback. */
  copied: ReferralCopyTarget | null;
  /** True while the OS share sheet is open. */
  sharing: boolean;
  share: () => Promise<void>;
  copy: (target: ReferralCopyTarget) => Promise<void>;
}

/**
 * The referral code a user hands out, plus the two ways they hand it out.
 *
 * The code is read off the persisted profile rather than fetched: core-server
 * already returns `referralCode` on the user, so a dedicated endpoint would be
 * a second source of truth for the same string.
 */
export function useReferralInvite(): UseReferralInvite {
  const referralCode = useUserStore((state) => state.user?.referralCode);
  const userId = useUserStore((state) => state.user?.id);
  const { selection, success } = useHaptics();

  const [copied, setCopied] = useState<ReferralCopyTarget | null>(null);
  const [sharing, setSharing] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const code = useMemo(
    () =>
      canonicalReferralCode(referralCode) || devFallbackReferralCode(userId),
    [referralCode, userId],
  );
  const link = useMemo(() => referralLink(code), [code]);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  const copy = useCallback(
    async (target: ReferralCopyTarget) => {
      const value = target === 'code' ? code : link;
      if (!value) return;

      try {
        await Clipboard.setStringAsync(value);
      } catch (error) {
        // A failed write must not leave a "Copied" label on screen claiming
        // the clipboard holds something it does not.
        logError('referral copy failed', error);
        return;
      }

      success();
      setCopied(target);
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(null), COPIED_RESET_MS);

      logEvent(
        target === 'code'
          ? ANALYTICS_EVENT_NAMES.REWARDS_CODE_COPIED
          : ANALYTICS_EVENT_NAMES.REWARDS_LINK_COPIED,
        { has_code: Boolean(code) },
      );
    },
    [code, link, success],
  );

  const share = useCallback(async () => {
    if (sharing) return;
    setSharing(true);
    selection();

    try {
      const result = await Share.share(
        { message: referralShareMessage(code) },
        { dialogTitle: 'Invite friends to BlinkMoney' },
      );
      logEvent(ANALYTICS_EVENT_NAMES.REWARDS_INVITE_SHARED, {
        has_code: Boolean(code),
        dismissed: result.action === Share.dismissedAction,
      });
    } catch (error) {
      logError('referral share failed', error);
    } finally {
      setSharing(false);
    }
  }, [code, selection, sharing]);

  return {
    code,
    link,
    hasCode: code.length > 0,
    copied,
    sharing,
    share,
    copy,
  };
}
