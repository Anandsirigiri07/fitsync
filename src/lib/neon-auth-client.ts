"use client";

import { createAuthClient, type VanillaBetterAuthClient } from "@neon/auth";
import { BetterAuthVanillaAdapter } from "@neon/auth/vanilla";
import { LOGIN_INTENT_COOKIE } from "@/lib/auth-constants";

export const NEON_OAUTH_INTENT_KEY = "fitsync_neon_oauth_intent";

let cachedUrl = "";
let cachedClient: VanillaBetterAuthClient | null = null;

function getNeonClient(neonAuthUrl: string): VanillaBetterAuthClient {
  const normalized = neonAuthUrl.trim().replace(/\/$/, "");
  if (!normalized) {
    throw new Error("Neon Auth URL is not configured.");
  }
  if (!cachedClient || cachedUrl !== normalized) {
    cachedUrl = normalized;
    cachedClient = createAuthClient(normalized, {
      adapter: BetterAuthVanillaAdapter(),
    });
  }
  return cachedClient;
}

export async function startNeonGoogleSignIn(
  neonAuthUrl: string,
  intent: "member" | "trainer" = "member"
): Promise<void> {
  const client = getNeonClient(neonAuthUrl);

  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(NEON_OAUTH_INTENT_KEY, intent);
    } catch {
      // Ignore storage access errors
    }
  }
  if (typeof document !== "undefined") {
    document.cookie = `${LOGIN_INTENT_COOKIE}=${intent}; Path=/; Max-Age=300; SameSite=Lax`;
  }

  const callbackURL = `${window.location.origin}/login?neon_oauth=1`;
  const result = await client.signIn.social({
    provider: "google",
    callbackURL,
  });

  if (result?.error) {
    throw new Error(
      result.error.message || "Unable to start Google Sign-In via Neon Auth."
    );
  }

  const data = result?.data as { url?: string; redirect?: boolean } | null | undefined;
  if (data?.url && !data.redirect) {
    window.location.href = data.url;
  }
}

export async function consumeNeonGoogleJwt(
  neonAuthUrl: string
): Promise<string | null> {
  const client = getNeonClient(neonAuthUrl);
  const sessionRes = await client.getSession();
  const data = sessionRes?.data as
    | {
        session?: { token?: string };
        user?: { email?: string; name?: string };
      }
    | null
    | undefined;

  let jwt = data?.session?.token ?? null;
  if (typeof jwt !== "string" || jwt.split(".").length !== 3) {
    jwt = null;
  }

  if (!data?.user && !data?.session) {
    return null;
  }

  if (!jwt) {
    const tokenFn = (
      client as unknown as {
        token?: () => Promise<{ data?: { token?: string } | null }>;
      }
    ).token;

    if (typeof tokenFn === "function") {
      const tokenRes = await tokenFn().catch(() => null);
      const minted = tokenRes?.data?.token ?? null;
      if (typeof minted === "string" && minted.split(".").length === 3) {
        jwt = minted;
      }
    }
  }

  return jwt;
}

export async function clearNeonGoogleSession(
  neonAuthUrl?: string | null
): Promise<void> {
  if (!neonAuthUrl?.trim()) return;
  try {
    const client = getNeonClient(neonAuthUrl);
    await client.signOut();
  } catch {
    // Ignore cleanup errors
  }
}
