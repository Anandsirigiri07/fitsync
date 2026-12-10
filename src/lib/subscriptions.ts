import type { SubscriptionPlanCatalogItem, SubscriptionTier } from "@/types/fitsync";

export const SUBSCRIPTION_PLANS: Record<SubscriptionTier, SubscriptionPlanCatalogItem> = {
  basic: {
    tier: "basic",
    name: "Basic Training",
    tagline: "Normal structured training, class bookings, and manual progress logs.",
    monthly_price: 19,
    currency: "USD",
    badge: "Standard",
    ai_enabled: false,
    features: [
      "Full studio workout checklist & rest countdown timers",
      "Group class & 1-on-1 session bookings with auto-waitlist",
      "Manual daily sleep & soreness logging",
      "7-day training consistency bar chart",
      "Trainer-created normal workout plans",
    ],
    limitations: [
      "No Gemini AI Fatigue Auto-Rebalancer",
      "No AI Injury-Safe Plan Generation",
      "No AI Readiness & Recovery Analysis alerts",
    ],
  },
  premium: {
    tier: "premium",
    name: "AI Premium",
    tagline: "Full Gemini 3.5 Flash-Lite adaptive coaching, injury guardrails & live recovery AI.",
    monthly_price: 49,
    currency: "USD",
    badge: "AI Unlocked",
    ai_enabled: true,
    features: [
      "Everything in Basic Training included",
      "Gemini 3.5 Flash-Lite Injury-Safe AI Workout Generator",
      "Automatic Fatigue & Soreness Rebalancer (sleep <= 2 or soreness >= 4)",
      "Live Trainer Escalation Alerts ('Needs Attention')",
      "Deep AI Readiness, Recovery & Adherence Analysis",
    ],
    limitations: [],
  },
};

export const SUBSCRIPTION_PLAN_LIST: SubscriptionPlanCatalogItem[] = [
  SUBSCRIPTION_PLANS.basic,
  SUBSCRIPTION_PLANS.premium,
];

export function isAiPremiumTier(tier?: string | null): boolean {
  return tier === "premium";
}

export function getPlanPrice(tier: SubscriptionTier): number {
  return SUBSCRIPTION_PLANS[tier]?.monthly_price ?? 19;
}
