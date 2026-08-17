/**
 * Slider maths.
 *
 * Everything the drag path touches is a module-level worklet taking its inputs
 * as arguments. Nothing here closes over component scope, so the gesture can
 * call it straight from the UI thread without the babel plugin having to
 * workletize a closure that React re-creates on every render.
 */

/** Everything the drag maths needs, bundled so a worklet captures one object. */
export interface SliderGeometry {
  min: number;
  max: number;
  step: number;
  /** Legal stops. Sorted, clamped and de-duplicated; empty means "step grid". */
  points: number[];
  /** Width of the moving handle — the track's travel is short by this much. */
  thumbWidth: number;
  /** Padding between the rail's edge and the handle's outermost position. */
  railInset: number;
  /** Smallest gap between two legal values, as a fraction of the range. */
  gapRatio: number;
}

/**
 * Kills floating-point dust — `0.1 + 0.2` grids otherwise emit values like
 * `0.30000000000000004`, which reach `onValueChange` and get rendered.
 */
export function roundFloat(value: number) {
  'worklet';
  if (!Number.isFinite(value)) return 0;
  if (Math.abs(value) >= 1e9) return value;
  return Math.round(value * 1e6) / 1e6;
}

export function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(max, Math.max(min, value));
}

/**
 * Nearest point on the step grid, with `max` always in the running.
 *
 * The grid rarely divides the range evenly — `min 0, max 100, step 3` tops out
 * at 99 — so the top of the range would be unreachable if the grid were the
 * only candidate. `max` competes with the nearest grid point and wins on
 * distance, which changes nothing when the grid already lands on it.
 */
export function snapToStep(
  value: number,
  min: number,
  max: number,
  step: number,
) {
  'worklet';
  const safeStep = step > 0 ? step : 1;
  const steps = Math.round((value - min) / safeStep);
  const onGrid = clamp(roundFloat(min + steps * safeStep), min, max);
  const clamped = clamp(value, min, max);

  return Math.abs(max - clamped) < Math.abs(onGrid - clamped) ? max : onGrid;
}

/** Nearest of `points` to `value`. `points` is assumed already clamped. */
export function nearestSnap(value: number, points: number[]) {
  'worklet';
  let best = points[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let index = 0; index < points.length; index += 1) {
    const distance = Math.abs(points[index] - value);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = points[index];
    }
  }

  return best;
}

/** Snap points win over the step grid whenever they are supplied. */
export function snapValue(value: number, geometry: SliderGeometry) {
  'worklet';
  if (geometry.points.length > 0) return nearestSnap(value, geometry.points);
  return snapToStep(value, geometry.min, geometry.max, geometry.step);
}

export function valueToRatio(value: number, geometry: SliderGeometry) {
  'worklet';
  if (geometry.max === geometry.min) return 0;
  return clamp((value - geometry.min) / (geometry.max - geometry.min), 0, 1);
}

/** Distance the handle's left edge can cover inside the rail. */
export function travelAt(trackWidth: number, geometry: SliderGeometry) {
  'worklet';
  return Math.max(0, trackWidth - geometry.thumbWidth - geometry.railInset * 2);
}

/**
 * Value under a touch at `x`.
 *
 * The inset matters: the handle's centre — not the rail's left edge — is what
 * sits under the finger, so a raw `x / width` mapping puts the reported value
 * half a thumb away from the one the handle is drawn at.
 */
export function valueAtX(
  x: number,
  trackWidth: number,
  geometry: SliderGeometry,
) {
  'worklet';
  const travel = travelAt(trackWidth, geometry);
  if (travel <= 0) return geometry.min;

  const ratio = clamp(
    (x - geometry.railInset - geometry.thumbWidth / 2) / travel,
    0,
    1,
  );

  return snapValue(
    geometry.min + ratio * (geometry.max - geometry.min),
    geometry,
  );
}

/** Handle centre in track coordinates, for whatever rides along with it. */
export function thumbCentreAt(
  ratio: number,
  trackWidth: number,
  geometry: SliderGeometry,
) {
  'worklet';
  return (
    geometry.railInset +
    ratio * travelAt(trackWidth, geometry) +
    geometry.thumbWidth / 2
  );
}

/** Bubble's left edge: centred on the handle, clamped inside the track. */
export function bubbleOffsetAt(
  centre: number,
  trackWidth: number,
  bubbleWidth: number,
) {
  'worklet';
  return Math.min(
    Math.max(0, trackWidth - bubbleWidth),
    Math.max(0, centre - bubbleWidth / 2),
  );
}

/* -------------------------------------------------------------------------- */
/* Set-up helpers — JS thread only                                             */
/* -------------------------------------------------------------------------- */

/** Clamped, de-duplicated and sorted, so nearest-search and gaps both hold. */
export function buildPoints(
  points: number[] | undefined,
  min: number,
  max: number,
) {
  if (!points || points.length === 0) return [];

  const seen = new Set<number>();
  const cleaned: number[] = [];

  for (const point of points) {
    if (!Number.isFinite(point)) continue;
    const value = roundFloat(clamp(point, min, max));
    if (seen.has(value)) continue;
    seen.add(value);
    cleaned.push(value);
  }

  return cleaned.sort((a, b) => a - b);
}

/**
 * Tightest gap between two legal stops, as a fraction of the range.
 *
 * Drives one decision only: whether a grid is coarse enough that jumping
 * between stops needs to be eased. A fine grid moves the handle a pixel or two
 * per stop, where easing would only add lag.
 */
export function computeGapRatio(
  points: number[],
  min: number,
  max: number,
  step: number,
) {
  const range = max - min;
  if (range <= 0) return 1;

  if (points.length > 1) {
    let smallest = Number.POSITIVE_INFINITY;
    for (let index = 1; index < points.length; index += 1) {
      smallest = Math.min(smallest, points[index] - points[index - 1]);
    }
    return smallest / range;
  }
  if (points.length === 1) return 1;

  return (step > 0 ? step : 1) / range;
}

/** How many marks a track can carry before they read as a solid bar. */
const MAX_TICKS = 21;

/**
 * The values to draw marks at.
 *
 * A fine grid would put hundreds of marks on the rail, so anything past
 * {@link MAX_TICKS} is thinned to evenly spaced legal stops instead of dropped
 * — `showTicks` should always show something, just never a hatched bar.
 */
export function buildTicks(
  geometry: SliderGeometry,
  tickValues: number[] | undefined,
) {
  const { min, max } = geometry;
  if (max <= min) return [];

  const explicit = buildPoints(tickValues ?? geometry.points, min, max);
  if (explicit.length > 0) {
    if (explicit.length <= MAX_TICKS) return explicit;
    return thin(explicit);
  }

  const safeStep = geometry.step > 0 ? geometry.step : 1;
  const count = Math.floor((max - min) / safeStep) + 1;
  if (count <= 1) return [];

  if (count <= MAX_TICKS) {
    const all: number[] = [];
    for (let index = 0; index < count; index += 1) {
      all.push(roundFloat(Math.min(max, min + index * safeStep)));
    }
    if (all[all.length - 1] !== max) all.push(max);
    return all;
  }

  const spread: number[] = [];
  for (let index = 0; index < MAX_TICKS; index += 1) {
    const ratio = index / (MAX_TICKS - 1);
    spread.push(snapValue(min + ratio * (max - min), geometry));
  }
  return Array.from(new Set(spread));
}

function thin(values: number[]) {
  const out: number[] = [];
  for (let index = 0; index < MAX_TICKS; index += 1) {
    const at = Math.round((index / (MAX_TICKS - 1)) * (values.length - 1));
    out.push(values[at]);
  }
  return Array.from(new Set(out));
}

/**
 * One legal stop away from `value`, in `direction`.
 *
 * Steppers and screen-reader adjustments walk the same stops the drag settles
 * on; on an irregular snap grid that is the neighbouring point, not `± step`.
 */
export function stepFrom(
  value: number,
  geometry: SliderGeometry,
  direction: 1 | -1,
  amount: number,
) {
  const { points, min, max } = geometry;

  if (points.length > 0) {
    const current = nearestSnap(value, points);
    const index = points.indexOf(current);
    const next = clamp(index + direction, 0, points.length - 1);
    return points[next];
  }

  const grid = geometry.step > 0 ? geometry.step : 1;
  const size = amount > 0 ? amount : grid;
  const snapped = snapValue(
    clamp(roundFloat(value + direction * size), min, max),
    geometry,
  );
  if (snapped !== value) return snapped;

  // A nudge finer than the grid snaps straight back to where it started, so
  // the button would look dead. Fall back to a full grid stop — the smallest
  // move that is actually legal.
  return snapValue(
    clamp(roundFloat(value + direction * grid), min, max),
    geometry,
  );
}
