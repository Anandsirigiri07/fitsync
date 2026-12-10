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

  const googleOAuthEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );

  const params = await searchParams;
  return (
    <LoginPortal
      initialError={params.error}
      googleOAuthEnabled={googleOAuthEnabled}
    />
  );
}
