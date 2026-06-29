# api/services

Per-domain service functions. Each calls the shared `apiClient`, validates with
a zod schema where useful, and returns typed data. No React here.

```ts
// user.service.ts
import { apiClient } from '@/api/client';
import type { Profile } from '@/api/types/user.types';

export async function getProfile(): Promise<Profile> {
  const { data } = await apiClient.get<Profile>('/v1/profile');
  return data;
}
```
