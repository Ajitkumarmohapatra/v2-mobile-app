import { useAuthStore } from '@/store/auth';
import { useAvatarStore } from '@/store/avatar';
import { useUserStore } from '@/store/user';
import { useEffect, useMemo } from 'react';
import { avatarIdentityKey, createAvatarSeed } from './avatar-identity';

/**
 * Seeds minted this session but not yet written to MMKV. Keyed by identity so a
 * second render (or a second `<UserAvatar>`) reuses the same one instead of
 * rolling a new face.
 */
const pendingSeeds = new Map<string, string>();

function pendingSeedFor(key: string): string {
  const existing = pendingSeeds.get(key);
  if (existing) return existing;
  const seed = createAvatarSeed();
  pendingSeeds.set(key, seed);
  return seed;
}

const REMOTE_SEED_PATTERN = /^[A-Za-z0-9._:-]{4,64}$/;

/**
 * Opportunistic backend sync. No endpoint returns an avatar identity today, so
 * this reads whatever the normal profile refresh already put in the user store
 * and never issues a request of its own — no avatar fetch, no retry, no poll.
 * If the backend starts sending `avatarSeed`, it seeds the *first* avatar for
 * that user and is ignored from then on.
 */
function remoteAvatarSeed(user: unknown): string | undefined {
  const value = (user as { avatarSeed?: unknown } | null | undefined)
    ?.avatarSeed;
  return typeof value === 'string' && REMOTE_SEED_PATTERN.test(value)
    ? value
    : undefined;
}

export interface UserAvatarIdentity {
  /** Stable avatar seed for the signed-in user, or `null` while unresolved. */
  seed: string | null;
}

/**
 * The single source of truth for the user's avatar. Home, Profile and anywhere
 * else all read this, so they can never disagree.
 *
 * The seed is generated once, persisted, and then treated as immutable: nothing
 * here re-rolls it on re-render, refetch, navigation, theme change or re-login.
 * Only clearing the app's local data can produce a new one.
 */
export function useUserAvatar(): UserAvatarIdentity {
  const hydrated = useAvatarStore((state) => state._hasHydrated);
  const authUserId = useAuthStore((state) => state.user?.id);
  const profileUserId = useUserStore((state) => state.user?.id);
  const backendSeed = useUserStore((state) => remoteAvatarSeed(state.user));

  // Auth is the earlier and more authoritative id; the user store is the
  // fallback for sessions where only the profile has been loaded.
  const identityKey = avatarIdentityKey(authUserId || profileUserId);
  const storedSeed = useAvatarStore((state) =>
    identityKey ? state.seeds[identityKey] : undefined,
  );

  const seed = useMemo(() => {
    // Waiting on storage: show the placeholder rather than minting a seed we'd
    // have to throw away once the persisted one arrives.
    if (!hydrated || !identityKey) return null;
    if (storedSeed) return storedSeed;
    return backendSeed ?? pendingSeedFor(identityKey);
  }, [hydrated, identityKey, storedSeed, backendSeed]);

  useEffect(() => {
    if (!identityKey || !seed || storedSeed) return;
    // No-ops if this identity already has a seed, so an established avatar can
    // never be overwritten.
    useAvatarStore.getState().ensureSeed(identityKey, seed);
  }, [identityKey, seed, storedSeed]);

  return { seed };
}
