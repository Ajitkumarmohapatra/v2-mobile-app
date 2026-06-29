# store

Global client state via Zustand, persisted with MMKV (native) / localStorage
(web).

- `storage.native.ts` — MMKV-backed `StateStorage` adapter + `clearAllStorage`.
- `storage.web.ts` — localStorage adapter.
- `storage.ts` — metro resolver stub (the platform file wins at runtime).
- `useAuthStore.ts` — `{ token, user, setAuth, setUser, clearAuth }`, persisted.
- `useThemeStore.ts` — `{ themePreference, setThemePreference }`, persisted.

Add a store as `use<Name>Store.ts`. Persist via `createJSONStorage(() =>
persistStorage)`. Keep server data in TanStack Query, not here.
