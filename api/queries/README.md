# api/queries

TanStack Query hooks, one file per domain (e.g. `auth/`, `user/`). Each hook
wraps a function from `api/services` and owns its query key + cache policy.

```ts
export function useProfile() {
  return useQuery({
    queryKey: ['user', 'profile'],
    queryFn: getProfile, // from api/services/user.service.ts
  });
}
```

Keep query keys stable and hierarchical so invalidation is predictable.
