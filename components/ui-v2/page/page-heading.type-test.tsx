import { PageHeading } from './page-heading';

export const highlightedOnly = <PageHeading highlightedText="Support" />;

export const allSegments = (
  <PageHeading
    className="text-center"
    highlightedText="green"
    leadingText="Primary before "
    trailingText=" primary after"
  />
);

// @ts-expect-error highlightedText is the only required text segment.
export const missingHighlightedText = <PageHeading leadingText="Primary" />;
