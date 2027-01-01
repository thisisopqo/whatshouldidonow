/**
 * Motion tokens calibrated from ijshsmeal.vercel.app / Galaxy One UI / M3 Expressive:
 * - --ease-morph: cubic-bezier(0.2, 0.9, 0.25, 1)  (0.58s silky FLIP morphing)
 * - --ease-enter: cubic-bezier(0.2, 0.8, 0.2, 1)   (0.46s smooth slide + scale + fade)
 */
export const EASE_MORPH = [0.2, 0.9, 0.25, 1] as const;
export const EASE_ENTER = [0.2, 0.8, 0.2, 1] as const;

export const MORPH_TRANSITION = {
  duration: 0.56,
  ease: EASE_MORPH,
};

export interface ExitMeta {
  morphKey: string | null;
  direction: 'forward' | 'back';
}

/**
 * Right-side card enter/exit with perfect mirror symmetry:
 * - If this card IS the shared-element morph target (forward OR back), wrapper stays static at opacity:1, x:0
 *   so Framer Motion's layoutId FLIP morph runs with zero conflict.
 * - All non-morphing right cards slide cleanly from/to +56px on the right with subtle scale & fade.
 */
export function slideCardVariants(myMorphKey: string, idx: number, side: 'left' | 'right' = 'right') {
  const sign = side === 'right' ? 1 : -1;
  return {
    initial: (meta: ExitMeta | undefined) => {
      if (meta?.morphKey === myMorphKey) {
        return { opacity: 1, x: 0, scale: 1 };
      }
      return { opacity: 0, x: sign * 56, scale: 0.97 };
    },
    animate: {
      opacity: 1,
      x: 0,
      scale: 1,
      transition: {
        duration: 0.46,
        delay: 0.05 + Math.min(idx, 6) * 0.045,
        ease: EASE_ENTER,
      },
    },
    exit: (meta: ExitMeta | undefined) => {
      if (meta?.morphKey === myMorphKey) {
        return { opacity: 1, x: 0, scale: 1, transition: { duration: 0.56, ease: EASE_MORPH } };
      }
      return {
        opacity: 0,
        x: sign * 56,
        scale: 0.96,
        transition: {
          duration: 0.34,
          delay: Math.min(idx, 5) * 0.02,
          ease: EASE_ENTER,
        },
      };
    },
  };
}

/**
 * Left-side hero card variants (e.g. Clock or Left Morphed Hero):
 * - If it is the morph target, keep wrapper clean so layoutId morphs smoothly.
 * - Otherwise slide smoothly from/to -56px on the left.
 */
export function leftHeroVariants(myMorphKey: string) {
  return {
    initial: (meta: ExitMeta | undefined) => {
      if (!meta || meta.morphKey === myMorphKey) {
        return { opacity: 1, x: 0, scale: 1 };
      }
      return { opacity: 0, x: -56, scale: 0.97 };
    },
    animate: {
      opacity: 1,
      x: 0,
      scale: 1,
      transition: { duration: 0.46, ease: EASE_ENTER },
    },
    exit: (meta: ExitMeta | undefined) => {
      if (meta?.morphKey === myMorphKey) {
        return { opacity: 1, x: 0, scale: 1, transition: { duration: 0.56, ease: EASE_MORPH } };
      }
      return {
        opacity: 0,
        x: -56,
        scale: 0.96,
        transition: { duration: 0.34, ease: EASE_ENTER },
      };
    },
  };
}
