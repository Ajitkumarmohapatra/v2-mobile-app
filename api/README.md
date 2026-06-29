# api

Network/data layer. Feature code never imports `axios` directly — it goes
through this layer.

- `client.ts` — shared axios instance. Request interceptor injects runtime
  headers + bearer token (from `store/useAuthStore`); response interceptor
  normalizes failures to `ApiError`.
- `client-runtime-headers.ts` — per-request headers (platform, app version).
- `errors.ts` — `ApiError` shape + `normalizeApiError`.
- `services/` — per-domain functions that call `apiClient` and return typed data.
- `queries/` — TanStack Query hooks (`useQuery` / `useMutation`) wrapping services.
- `types/` — request/response types, one module per domain.

Flow: **component → query hook → service → apiClient**.
