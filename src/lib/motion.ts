/** Motion tokens. Motion on this site is limited to quick, quiet state changes. */
export const DURATION = {
  /** Routine state change: tab underline, content swap. */
  state: 0.2,
} as const;

/** Plain deceleration, no bounce. */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
