# components

Reusable UI components. **The boilerplate ships none** — build them here per the
design system as features land.

Suggested layout:

```
components/
  ui/        primitives (Button, Input, Card, …)
  <feature>/ feature-specific composites
```

Style with NativeWind classes using BM Design tokens only — see
`.cursor/rules/design-tokens.mdc`. Colors: `bg-bg-page`, `text-text-primary`,
etc. Typography: `textStyleClassName(mobileTextStyles.*)`. Spacing/radius:
`p-space-16`, `rounded-button`. Imperative props: `useThemeColors()`. Keep
components presentational — data comes from `api/` hooks via the screen.
