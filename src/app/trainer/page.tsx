import { TrainerPortalView } from "@/components/portals/TrainerPortalView";
import { requirePortalSession } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function TrainerPage() {
  await requirePortalSession("trainer");
  return <TrainerPortalView />;
}
