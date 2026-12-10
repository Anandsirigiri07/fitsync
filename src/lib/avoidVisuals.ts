import type { AvoidPictureKey } from "@/types/fitsync";

export const AVOID_VISUAL_MAP: Record<
  AvoidPictureKey,
  { src: string; caption: string }
> = {
  spinal_loading: {
    src: "/images/avoid/spinal_loading.svg",
    caption: "Axial Spinal Compression Hazard",
  },
  spinal_flexion_twist: {
    src: "/images/avoid/spinal_flexion_twist.svg",
    caption: "Spinal Flexion / Rotational Shear",
  },
  high_impact_jumping: {
    src: "/images/avoid/high_impact_jumping.svg",
    caption: "High-Impact Landing Shock",
  },
  deep_knee_shear: {
    src: "/images/avoid/deep_knee_shear.svg",
    caption: "Acute Knee Joint Compression",
  },
  fracture_weight_bearing: {
    src: "/images/avoid/fracture_weight_bearing.svg",
    caption: "Fracture / Healing Bone Stress",
  },
  overhead_shoulder_stress: {
    src: "/images/avoid/overhead_shoulder_stress.svg",
    caption: "Overhead Rotator Cuff Impingement",
  },
  high_cardiac_strain: {
    src: "/images/avoid/high_cardiac_strain.svg",
    caption: "Maximal Heart-Rate / Fatigue Surge",
  },
  heavy_compound_strain: {
    src: "/images/avoid/heavy_compound_strain.svg",
    caption: "Heavy Maximal Compound Load",
  },
};

export function resolveAvoidVisual(key?: string | null): {
  src: string;
  caption: string;
} {
  if (key && key in AVOID_VISUAL_MAP) {
    return AVOID_VISUAL_MAP[key as AvoidPictureKey];
  }
  return AVOID_VISUAL_MAP.heavy_compound_strain;
}
