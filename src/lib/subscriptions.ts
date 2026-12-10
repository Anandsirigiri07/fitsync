import type { SubscriptionPlanCatalogItem, SubscriptionTier } from "@/types/fitsync";

export const SUBSCRIPTION_PLANS: Record<SubscriptionTier, SubscriptionPlanCatalogItem> = {
  basic: {
    tier: "basic",
    name: "Basic Training",
    tagline: "Affordable starter plan for normal structured workouts, class booking & check-ins.",
    monthly_price: 299,
    currency: "INR",
    badge: "Starter",
    ai_enabled: false,
    ai_rebalance_enabled: false,
    ai_plan_gen_enabled: false,
    features: [
      "Normal studio workout checklist & rest countdown timers",
      "Group class & 1-on-1 booking with automatic waitlists",
      "Manual daily sleep & muscle soreness logging",
      "7-day consistency bars & basic attendance stats",
    ],
    limitations: [
      "No AI Fatigue Auto-Rebalancer",
      "No Gemini Injury-Safe Plan Generator",
    ],
  },
  plus: {
    tier: "plus",
    name: "Plus Recovery AI",
    tagline: "Normal training enhanced with daily AI fatigue auto-rebalancing & recovery alerts.",
    monthly_price: 1000,
    currency: "INR",
    badge: "Plus AI",
    ai_enabled: true,
    ai_rebalance_enabled: true,
    ai_plan_gen_enabled: false,
    features: [
      "Everything in Basic Training included",
      "Gemini AI Fatigue & Soreness Auto-Rebalancer (sleep <= 2 or soreness >= 4)",
      "Instant Trainer Escalation Alerts ('Needs Attention')",
      "AI Recovery-Adjusted session insights & readiness score",
    ],
    limitations: [
      "Full AI Injury-Safe Weekly Plan Generator requires Pro",
    ],
  },
  pro: {
    tier: "pro",
    name: "Pro Complete AI",
    tagline: "All AI analysis facilities unlocked: Gemini split builder, injury guardrails & recovery AI.",
    monthly_price: 2000,
    currency: "INR",
    badge: "All AI Unlocked",
    ai_enabled: true,
    ai_rebalance_enabled: true,
    ai_plan_gen_enabled: true,
    features: [
      "Everything in Plus Recovery AI included",
      "Unlimited Gemini 3.5 Flash-Lite AI Injury-Safe Split Generator",
      "Automated contraindication filtering & biomechanical form cues",
      "Full AI Adherence, Readiness & Recovery Trend Analytics",
      "Priority Trainer Co-Pilot Plan Customization",
    ],
    limitations: [],
  },
};

export const SUBSCRIPTION_PLAN_LIST: SubscriptionPlanCatalogItem[] = [
  SUBSCRIPTION_PLANS.basic,
  SUBSCRIPTION_PLANS.plus,
  SUBSCRIPTION_PLANS.pro,
];

export function hasAiRebalanceAccess(tier?: string | null): boolean {
  return tier === "plus" || tier === "pro";
}

export function hasAiPlanGeneratorAccess(tier?: string | null): boolean {
  return tier === "pro";
}

export function hasAnyAiAccess(tier?: string | null): boolean {
  return tier === "plus" || tier === "pro";
}

export function getPlanPrice(tier: SubscriptionTier): number {
  return SUBSCRIPTION_PLANS[tier]?.monthly_price ?? 299;
}

export function formatRupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function getTierLabel(tier?: string | null): string {
  if (tier === "pro") return "Pro (₹2,000)";
  if (tier === "plus") return "Plus (₹1,000)";
  return "Basic (₹299)";
}
