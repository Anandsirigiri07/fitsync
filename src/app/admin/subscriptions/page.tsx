import { AdminPortalView } from "@/components/portals/AdminPortalView";
import { requirePortalSession } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
  await requirePortalSession("admin");
  return <AdminPortalView initialTab="subscriptions" />;
}
