"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import {
  hasAiPlanGeneratorAccess,
  hasAiRebalanceAccess,
  hasAnyAiAccess,
  SUBSCRIPTION_PLAN_LIST,
} from "@/lib/subscriptions";
import {
  fetchSubscriptions,
  updateSubscriptionTier,
} from "@/services/subscriptionService";
import type {
  MemberSubscriptionRecord,
  MySubscriptionResponse,
  SubscriptionMemberRow,
  SubscriptionPlanCatalogItem,
  SubscriptionsOverviewResponse,
  SubscriptionSummary,
  SubscriptionTier,
  SubscriptionTrendPoint,
} from "@/types/fitsync";

export interface UseSubscriptionsResult {
  plans: SubscriptionPlanCatalogItem[];
  currentTier: SubscriptionTier;
  hasAiRebalance: boolean;
  hasAiPlanGen: boolean;
  isAiPremium: boolean;
  activeSubscription: MemberSubscriptionRecord | null;
  summary: SubscriptionSummary | null;
  members: SubscriptionMemberRow[];
  trends: SubscriptionTrendPoint[];
  loading: boolean;
  mutating: boolean;
  error: string | null;
  lastMessage: string | null;
  refetch: () => Promise<void>;
  switchPlan: (
    planTier: SubscriptionTier,
    memberId?: string
  ) => Promise<void>;
  clearError: () => void;
}

function isMemberResponse(
  data: MySubscriptionResponse | SubscriptionsOverviewResponse
): data is MySubscriptionResponse {
  return "current_tier" in data;
}

export function useSubscriptions(): UseSubscriptionsResult {
  const { status } = useSession();

  const [plans, setPlans] = useState<SubscriptionPlanCatalogItem[]>(
    SUBSCRIPTION_PLAN_LIST
  );
  const [currentTier, setCurrentTier] = useState<SubscriptionTier>("basic");
  const [activeSubscription, setActiveSubscription] =
    useState<MemberSubscriptionRecord | null>(null);
  const [summary, setSummary] = useState<SubscriptionSummary | null>(null);
  const [members, setMembers] = useState<SubscriptionMemberRow[]>([]);
  const [trends, setTrends] = useState<SubscriptionTrendPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [mutating, setMutating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastMessage, setLastMessage] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSubscriptions();
      if (data.plans?.length) {
        setPlans(data.plans);
      }

      if (isMemberResponse(data)) {
        setCurrentTier(data.current_tier);
        setActiveSubscription(data.active_subscription);
        setSummary(null);
        setMembers([]);
        setTrends([]);
      } else {
        setSummary(data.summary);
        setMembers(data.members);
        setTrends(data.trends);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load subscription data"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      void refetch();
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status, refetch]);

  const switchPlan = useCallback(
    async (planTier: SubscriptionTier, memberId?: string) => {
      setMutating(true);
      setError(null);
      setLastMessage(null);
      try {
        const res = await updateSubscriptionTier({ planTier, memberId });
        setLastMessage(res.message);
        if (!memberId) {
          setCurrentTier(res.current_tier);
          setActiveSubscription(res.subscription);
        }
        await refetch();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to switch subscription plan"
        );
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refetch]
  );

  return {
    plans,
    currentTier,
    hasAiRebalance: hasAiRebalanceAccess(currentTier),
    hasAiPlanGen: hasAiPlanGeneratorAccess(currentTier),
    isAiPremium: hasAnyAiAccess(currentTier),
    activeSubscription,
    summary,
    members,
    trends,
    loading,
    mutating,
    error,
    lastMessage,
    refetch,
    switchPlan,
    clearError,
  };
}
