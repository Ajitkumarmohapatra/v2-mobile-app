# Page Heading Design

## Goal

Create one reusable page-level heading component for the app's canonical
primary/brand-secondary/primary Heading 1 treatment, then replace matching
screen-level markup throughout the app.

## Component API

Add `PageHeading` to `components/ui-v2/page` and export it from that module's
barrel file.

```tsx
interface PageHeadingProps {
  leadingText?: string;
  highlightedText: string;
  trailingText?: string;
  className?: string;
}
```

- `highlightedText` is required and uses `text-brand-secondary`.
- `leadingText` and `trailingText` are independently optional and use
  `text-text-primary`.
- The component does not insert or normalize whitespace. Callers retain exact
  control of spaces, punctuation, and line breaks within each segment.
- `className` augments the outer `Text`, supporting page-specific presentation
  such as centered alignment without changing the canonical typography.

The outer heading owns:

```text
font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary
```

## Migration Scope

Migrate all screen-level headings that use the primary/brand-secondary/primary
pattern. A matching heading may omit the leading segment, the trailing segment,
or both. Preserve each heading's exact visible copy, whitespace, line breaks,
alignment, and surrounding layout.

Do not migrate:

- Heading 1 text without the brand-secondary highlighted segment.
- Headings nested inside cards or drawers.
- Smaller section headings.
- `PageHeader` page names, which are a separate navigation-header concern.

Existing feature-specific heading wrappers may render `PageHeading` when the
wrapper still provides useful feature semantics. Do not perform unrelated
component or screen refactors.

## Accessibility and Behavior

The component renders a single outer React Native `Text` with nested segment
`Text` nodes. This keeps the heading exposed as one continuous text phrase and
introduces no interaction or navigation behavior.

## Verification

Use a focused structural test that fails before `PageHeading` exists and checks
the component contract without introducing a broad new testing framework. Then
verify:

- The focused test passes after implementation.
- Every in-scope screen-level heading uses `PageHeading`.
- Excluded card, drawer, and single-color headings remain unchanged.
- TypeScript type checking passes, or any unrelated baseline failure is
  reported separately.
- Scoped lint and formatting checks pass for touched files.
- `git diff --check` passes.
- Existing user-owned worktree changes remain preserved.
