import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";
import { createRemoteJWKSet, jwtVerify } from "jose";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { cookies } from "next/headers";
import { authConfig } from "@/auth.config";
import {
  isOwnerEmail,
  LOGIN_INTENT_COOKIE,
  normalizeEmail,
} from "@/lib/auth-constants";
import { getSql } from "@/lib/db";
import type { UserRole } from "@/types/fitsync";

class TrainerAccessDeniedError extends CredentialsSignin {
  code = "trainer_access_denied";
}

class UseGoogleSignInError extends CredentialsSignin {
  code = "use_google_login";
}

class InvalidCredentialsError extends CredentialsSignin {
  code = "invalid_credentials";
}

interface ProfileAuthRow {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  password_hash: string | null;
}

async function findProfileByEmail(email: string): Promise<ProfileAuthRow | null> {
  const sql = getSql();
  const normalized = normalizeEmail(email);
  const rows = (await sql`
    SELECT id, full_name, email, role, password_hash
    FROM profiles
    WHERE LOWER(email) = ${normalized}
    LIMIT 1
  `) as ProfileAuthRow[];
  return rows[0] ?? null;
}

async function upsertOwnerProfile(name?: string | null): Promise<ProfileAuthRow> {
  const sql = getSql();
  const ownerEmail = "anandsirigiri2006@gmail.com";
  const rows = (await sql`
    INSERT INTO profiles (full_name, email, role, certifications, created_by_admin)
    VALUES (
      ${name?.trim() || "Anand Sirigiri"},
      ${ownerEmail},
      'admin',
      'FitSync Owner & Center Manager',
      FALSE
    )
    ON CONFLICT (email) DO UPDATE SET
      role = 'admin',
      full_name = COALESCE(NULLIF(profiles.full_name, ''), EXCLUDED.full_name)
    RETURNING id, full_name, email, role, password_hash
  `) as ProfileAuthRow[];
  return rows[0];
}

async function createMemberProfile(params: {
  email: string;
  fullName: string;
}): Promise<ProfileAuthRow> {
  const sql = getSql();
  const normalized = normalizeEmail(params.email);
  const rows = (await sql`
    INSERT INTO profiles (
      full_name,
      email,
      role,
      fitness_goal,
      injuries,
      created_by_admin,
      subscription_tier,
      subscription_status
    )
    VALUES (
      ${params.fullName},
      ${normalized},
      'member',
      'General Fitness',
      'None',
      FALSE,
      'basic',
      'active'
    )
    RETURNING id, full_name, email, role, password_hash
  `) as ProfileAuthRow[];

  if (rows[0]?.id) {
    await sql`
      INSERT INTO subscriptions (member_id, plan_tier, status, monthly_amount, ai_credits_used)
      SELECT ${rows[0].id}, 'basic', 'active', 299, 0
      WHERE NOT EXISTS (
        SELECT 1 FROM subscriptions WHERE member_id = ${rows[0].id} AND status = 'active'
      )
    `;

    // Auto-assign an initial coach so Google OAuth members appear in Trainer Studio immediately
    await sql`
      INSERT INTO trainer_assignments (member_id, trainer_id)
      SELECT ${rows[0].id}, t.id
      FROM profiles t
      WHERE t.role = 'trainer'
      ORDER BY t.created_at ASC, t.full_name ASC
      LIMIT 1
      ON CONFLICT (member_id, trainer_id) DO NOTHING
    `;
  }

  return rows[0];
}

let cachedJwksUrl = "";
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getNeonJwksUrl(): string | null {
  const explicit = process.env.NEON_AUTH_JWKS_URL?.trim();
  if (explicit) return explicit;
  const base = process.env.NEON_AUTH_BASE_URL?.trim().replace(/\/$/, "");
  return base ? `${base}/.well-known/jwks.json` : null;
}

function getNeonAuthDatabaseUrl(): string | null {
  const explicit = process.env.NEON_AUTH_DATABASE_URL?.trim();
  if (explicit) return explicit;
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) return null;
  try {
    const parsed = new URL(dbUrl);
    parsed.pathname = "/neondb";
    return parsed.toString();
  } catch {
    return null;
  }
}

async function resolveNeonAuthIdentity(
  neonToken: string
): Promise<{ email: string; fullName: string }> {
  const jwksUrl = getNeonJwksUrl();
  if (!jwksUrl || !neonToken) {
    throw new InvalidCredentialsError();
  }

  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwksUrl = jwksUrl;
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  }

  let payload: Record<string, unknown>;
  try {
    const verified = await jwtVerify(neonToken, cachedJwks);
    payload = verified.payload as Record<string, unknown>;
  } catch {
    throw new InvalidCredentialsError();
  }

  let verifiedEmail = String(payload.email ?? "").trim().toLowerCase();
  let verifiedName = String(payload.name ?? "").trim();

  if (!verifiedEmail && payload.sub) {
    const authDbUrl = getNeonAuthDatabaseUrl();
    if (authDbUrl) {
      try {
        const authSql = neon(authDbUrl);
        const rows = (await authSql`
          SELECT email, name
          FROM neon_auth."user"
          WHERE id = ${String(payload.sub)}
          LIMIT 1
        `) as Array<{ email?: string; name?: string }>;
        if (rows[0]?.email) {
          verifiedEmail = String(rows[0].email).trim().toLowerCase();
          verifiedName = verifiedName || String(rows[0].name ?? "").trim();
        }
      } catch {
        // Ignore fallback lookup errors; handled by !verifiedEmail guard below
      }
    }
  }

  if (!verifiedEmail) {
    throw new InvalidCredentialsError();
  }

  return {
    email: verifiedEmail,
    fullName: verifiedName,
  };
}

type OAuthProfileOutcome =
  | { ok: true; id: string; email: string; name: string; role: UserRole }
  | { ok: false; code: "trainer_access_denied" };

async function resolveAuthorizedOAuthProfile(params: {
  email: string;
  fullName?: string | null;
  intent: "member" | "trainer";
}): Promise<OAuthProfileOutcome> {
  const email = normalizeEmail(params.email);

  // Rule 1: Owner automatically receives/retains 'admin' regardless of selected tab
  if (isOwnerEmail(email)) {
    const owner = await upsertOwnerProfile(params.fullName);
    return {
      ok: true,
      id: owner.id,
      email: owner.email,
      name: owner.full_name,
      role: "admin",
    };
  }

  const existing = await findProfileByEmail(email);

  // Rule 2: Trainer tab requires pre-existing manager-created trainer profile
  if (params.intent === "trainer") {
    if (!existing || existing.role !== "trainer") {
      return { ok: false, code: "trainer_access_denied" };
    }
    return {
      ok: true,
      id: existing.id,
      email: existing.email,
      name: existing.full_name,
      role: "trainer",
    };
  }

  // Rule 3: Default Member / existing user login
  if (existing) {
    const safeRole: UserRole =
      existing.role === "trainer" ? "trainer" : "member";

    if (existing.role === "admin") {
      const sql = getSql();
      await sql`UPDATE profiles SET role = 'member' WHERE id = ${existing.id}`;
    }

    return {
      ok: true,
      id: existing.id,
      email: existing.email,
      name: existing.full_name,
      role: safeRole,
    };
  }

  const created = await createMemberProfile({
    email,
    fullName: params.fullName?.trim() || email.split("@")[0],
  });
  return {
    ok: true,
    id: created.id,
    email: created.email,
    name: created.full_name,
    role: "member",
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
    Credentials({
      id: "neon-auth",
      name: "Google (Neon Auth)",
      credentials: {
        neonToken: { label: "Neon Token", type: "text" },
        loginRole: { label: "Login Role", type: "text" },
      },
      async authorize(credentials) {
        const neonToken = String(credentials?.neonToken ?? "").trim();
        const intent =
          String(credentials?.loginRole ?? "member").toLowerCase() === "trainer"
            ? "trainer"
            : "member";

        const verified = await resolveNeonAuthIdentity(neonToken);
        const outcome = await resolveAuthorizedOAuthProfile({
          email: verified.email,
          fullName: verified.fullName,
          intent,
        });

        if (!outcome.ok) {
          throw new TrainerAccessDeniedError();
        }

        return {
          id: outcome.id,
          email: outcome.email,
          name: outcome.name,
          role: outcome.role,
        };
      },
    }),
    Credentials({
      id: "credentials",
      name: "Email and Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        loginRole: { label: "Login Role", type: "text" },
      },
      async authorize(credentials) {
        const rawEmail = String(credentials?.email ?? "").trim();
        const password = String(credentials?.password ?? "");
        const loginRole =
          String(credentials?.loginRole ?? "member").toLowerCase() === "trainer"
            ? "trainer"
            : "member";

        if (!rawEmail || !password) {
          throw new InvalidCredentialsError();
        }

        const email = normalizeEmail(rawEmail);

        // Rule 1: Single hardcoded Owner / Center Manager email
        if (isOwnerEmail(email)) {
          const owner = await upsertOwnerProfile();
          if (!owner.password_hash) {
            throw new UseGoogleSignInError();
          }
          const valid = await bcrypt.compare(password, owner.password_hash);
          if (!valid) {
            throw new InvalidCredentialsError();
          }
          return {
            id: owner.id,
            email: owner.email,
            name: owner.full_name,
            role: "admin" as const,
          };
        }

        const existing = await findProfileByEmail(email);

        // Rule 2: Trainer tab strictly requires an existing manager-created trainer profile
        if (loginRole === "trainer") {
          if (!existing || existing.role !== "trainer") {
            throw new TrainerAccessDeniedError();
          }
          if (!existing.password_hash) {
            throw new UseGoogleSignInError();
          }
          const valid = await bcrypt.compare(password, existing.password_hash);
          if (!valid) {
            throw new InvalidCredentialsError();
          }
          return {
            id: existing.id,
            email: existing.email,
            name: existing.full_name,
            role: "trainer" as const,
          };
        }

        // Rule 3: Standard Member / Trainer credential login
        if (!existing) {
          throw new InvalidCredentialsError();
        }
        if (!existing.password_hash) {
          throw new UseGoogleSignInError();
        }
        const valid = await bcrypt.compare(password, existing.password_hash);
        if (!valid) {
          throw new InvalidCredentialsError();
        }

        // Never grant 'admin' to non-owner emails even if a DB row was tampered with
        const safeRole: UserRole =
          existing.role === "trainer" ? "trainer" : "member";

        return {
          id: existing.id,
          email: existing.email,
          name: existing.full_name,
          role: safeRole,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account }) {
      if (account?.provider !== "google") {
        return true;
      }

      const rawEmail = user.email?.trim();
      if (!rawEmail) {
        return false;
      }
      const email = normalizeEmail(rawEmail);

      let intent: "member" | "trainer" = "member";
      try {
        const cookieStore = await cookies();
        const cookieVal = cookieStore.get(LOGIN_INTENT_COOKIE)?.value;
        if (cookieVal === "trainer") {
          intent = "trainer";
        }
        if (cookieVal) {
          cookieStore.delete(LOGIN_INTENT_COOKIE);
        }
      } catch {
        // Ignore cookie access errors outside request contexts
      }

      const outcome = await resolveAuthorizedOAuthProfile({
        email,
        fullName: user.name,
        intent,
      });

      if (!outcome.ok) {
        return "/login?error=TrainerAccessDenied";
      }

      user.id = outcome.id;
      user.email = outcome.email;
      user.name = outcome.name;
      user.role = outcome.role;
      return true;
    },
    async jwt({ token, user }) {
      // On initial sign-in, always sync authoritative UUID & role from Neon Postgres
      const lookupEmail = user?.email ?? token.email;
      if (user && lookupEmail) {
        const profile = await findProfileByEmail(lookupEmail);
        if (profile) {
          token.id = profile.id;
          token.email = profile.email;
          token.name = profile.full_name;
          token.role = isOwnerEmail(profile.email)
            ? "admin"
            : profile.role === "trainer"
              ? "trainer"
              : "member";
          return token;
        }
      }
      return authConfig.callbacks.jwt({ token, user } as Parameters<
        typeof authConfig.callbacks.jwt
      >[0]);
    },
  },
});
