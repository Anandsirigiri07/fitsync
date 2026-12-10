import { AdminPortalView } from "@/components/portals/AdminPortalView";
import { requirePortalSession } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requirePortalSession("admin");
  return <AdminPortalView />;
}
