import { MemberPortalView } from "@/components/portals/MemberPortalView";
import { requirePortalSession } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function MemberPage() {
  await requirePortalSession("member");
  return <MemberPortalView />;
}
