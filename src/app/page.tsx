import { redirect } from "next/navigation";
import { getPortalPathForRole } from "@/lib/auth-constants";
import { getAuthenticatedProfile } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    redirect("/login");
  }
  redirect(getPortalPathForRole(profile.role));
}
