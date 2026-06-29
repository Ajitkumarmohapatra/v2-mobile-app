# components

Reusable UI components. **The boilerplate ships none** — build them here per the
design system as features land.

Suggested layout:

```
components/
  ui/        primitives (Button, Input, Card, …)
  <feature>/ feature-specific composites
```

Style with NativeWind classes; pull colors from `lib/theme-tokens`. Keep
components presentational — data comes from `api/` hooks via the screen.
