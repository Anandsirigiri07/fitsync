import { PricingPortalView } from "@/components/PricingPortalView";
import { getAuthenticatedProfile } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const profile = await getAuthenticatedProfile();
  return <PricingPortalView initialRole={profile?.role ?? null} />;
}
