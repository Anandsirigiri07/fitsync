import bcrypt from "bcryptjs";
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
      created_by_admin
    )
    VALUES (
      ${params.fullName},
      ${normalized},
      'member',
      'General Fitness',
      'None',
      FALSE
    )
    RETURNING id, full_name, email, role, password_hash
  `) as ProfileAuthRow[];
  return rows[0];
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
    Credentials({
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

      let intent: string | undefined;
      try {
        const cookieStore = await cookies();
        intent = cookieStore.get(LOGIN_INTENT_COOKIE)?.value;
        if (intent) {
          cookieStore.delete(LOGIN_INTENT_COOKIE);
        }
      } catch {
        // Ignore cookie access errors outside request contexts
      }

      // Rule 1: Owner automatically receives/retains 'admin' regardless of selected tab
      if (isOwnerEmail(email)) {
        const owner = await upsertOwnerProfile(user.name);
        user.id = owner.id;
        user.email = owner.email;
        user.name = owner.full_name;
        user.role = "admin";
        return true;
      }

      const existing = await findProfileByEmail(email);

      // Rule 2: Trainer tab Google OAuth requires pre-existing trainer whitelist entry
      if (intent === "trainer") {
        if (!existing || existing.role !== "trainer") {
          return "/login?error=TrainerAccessDenied";
        }
        user.id = existing.id;
        user.email = existing.email;
        user.name = existing.full_name;
        user.role = "trainer";
        return true;
      }

      // Rule 3: Member login or default Google OAuth
      if (existing) {
        const safeRole: UserRole =
          existing.role === "trainer" ? "trainer" : "member";

        if (existing.role === "admin") {
          const sql = getSql();
          await sql`UPDATE profiles SET role = 'member' WHERE id = ${existing.id}`;
        }

        user.id = existing.id;
        user.email = existing.email;
        user.name = existing.full_name;
        user.role = safeRole;
        return true;
      }

      const created = await createMemberProfile({
        email,
        fullName: user.name?.trim() || email.split("@")[0],
      });
      user.id = created.id;
      user.email = created.email;
      user.name = created.full_name;
      user.role = "member";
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
