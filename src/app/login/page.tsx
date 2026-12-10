import { redirect } from "next/navigation";
import { LoginPortal } from "@/components/LoginPortal";
import { getPortalPathForRole } from "@/lib/auth-constants";
import { getAuthenticatedProfile } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const profile = await getAuthenticatedProfile();
  if (profile) {
    redirect(getPortalPathForRole(profile.role));
  }

  const params = await searchParams;
  return <LoginPortal initialError={params.error} />;
}
