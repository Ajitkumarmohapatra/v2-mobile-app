import { logWarn } from '@/lib/observability';
import { Avatar, Style } from '@dicebear/core';
import loreleiNeutral from '@dicebear/styles/lorelei-neutral.json';

type MouthVariant = keyof typeof loreleiNeutral.components.mouth.variants;

/**
 * Lorelei Neutral ships `happy01…happy18` and `sad01…sad09`. Read the variant
 * names off the style definition rather than hard-coding them, so a DiceBear
 * update that adds a mouth is picked up and a rename can't silently reintroduce
 * a frowning face.
 */
const HAPPY_MOUTH_VARIANTS = (
  Object.keys(loreleiNeutral.components.mouth.variants) as MouthVariant[]
).filter((variant) => variant.startsWith('happy'));

/** Rendered SVGs are ~2.5 KB each; a handful covers every avatar on screen. */
const MAX_CACHED_SVGS = 8;

const svgCache = new Map<string, string>();

let style: Style<typeof loreleiNeutral> | null = null;
let styleFailed = false;
/** A broken avatar would otherwise warn on every render of every screen. */
let renderWarned = false;

/**
 * Built lazily: constructing a `Style` runs DiceBear's JSON-schema validation,
 * which we'd rather not pay during app start for a screen the user may not open.
 */
function getStyle(): Style<typeof loreleiNeutral> | null {
  if (style || styleFailed) return style;
  try {
    style = new Style(loreleiNeutral);
  } catch (error) {
    styleFailed = true;
    logWarn('[avatar] Lorelei Neutral style failed to load', error);
  }
  return style;
}

/**
 * Deterministic Lorelei Neutral avatar for `seed`.
 *
 * Structure (eyes, eyebrows, nose, freckles, glasses, mouth) comes purely from
 * the seed, so it never moves. Colours are passed in from the live design
 * tokens and deliberately kept out of the seed — DiceBear's PRNG only consumes
 * draws for options it has to choose between, so pinning every colour leaves
 * variant selection untouched and a token change repaints the same face.
 *
 * Returns `null` if rendering fails; the avatar is never load-bearing.
 */
export function renderUserAvatarSvg(
  seed: string,
  backgroundColor: string,
  foregroundColor: string,
): string | null {
  const cacheKey = `${seed}|${backgroundColor}|${foregroundColor}`;
  const cached = svgCache.get(cacheKey);
  if (cached) return cached;

  const loreleiNeutralStyle = getStyle();
  if (!loreleiNeutralStyle) return null;

  try {
    // No `size` — the SVG stays viewBox-only so one render serves every call
    // site, and `SvgXml` scales it via width/height.
    const svg = new Avatar(loreleiNeutralStyle, {
      seed,
      backgroundColor,
      eyebrowsColor: foregroundColor,
      eyesColor: foregroundColor,
      frecklesColor: foregroundColor,
      glassesColor: foregroundColor,
      mouthColor: foregroundColor,
      noseColor: foregroundColor,
      mouthVariant: HAPPY_MOUTH_VARIANTS,
      borderRadius: 50,
    }).toString();

    if (svgCache.size >= MAX_CACHED_SVGS) {
      const oldest = svgCache.keys().next().value;
      if (oldest !== undefined) svgCache.delete(oldest);
    }
    svgCache.set(cacheKey, svg);
    return svg;
  } catch (error) {
    if (!renderWarned) {
      renderWarned = true;
      logWarn('[avatar] avatar render failed', error);
    }
    return null;
  }
}
