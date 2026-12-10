import { apiRequest } from "@/services/apiClient";
import type {
  MemberSubscriptionRecord,
  MySubscriptionResponse,
  SubscriptionsOverviewResponse,
  SubscriptionTier,
} from "@/types/fitsync";

export type SubscriptionApiResponse =
  | MySubscriptionResponse
  | SubscriptionsOverviewResponse;

export async function fetchSubscriptions(): Promise<SubscriptionApiResponse> {
  return apiRequest<SubscriptionApiResponse>("/api/subscriptions");
}

export async function updateSubscriptionTier(params: {
  planTier: SubscriptionTier;
  memberId?: string;
}): Promise<{
  subscription: MemberSubscriptionRecord;
  current_tier: SubscriptionTier;
  message: string;
}> {
  return apiRequest<{
    subscription: MemberSubscriptionRecord;
    current_tier: SubscriptionTier;
    message: string;
  }>("/api/subscriptions", {
    method: "POST",
    body: JSON.stringify(params),
  });
}
