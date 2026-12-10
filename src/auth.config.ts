import type { NextAuthConfig } from "next-auth";
import { isOwnerEmail } from "@/lib/auth-constants";
import type { UserRole } from "@/types/fitsync";

function enforceRoleInvariant(
  email: string | null | undefined,
  candidateRole: UserRole | undefined
): UserRole {
  if (isOwnerEmail(email)) {
    return "admin";
  }
  if (candidateRole === "trainer") {
    return "trainer";
  }
  return "member";
}

/**
 * Edge/Proxy-compatible NextAuth v5 configuration (no Node-only DB/crypto imports).
 */
export const authConfig = {
  secret: process.env.AUTH_SECRET?.trim() || undefined,
  trustHost: true,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email ?? token.email;
        token.name = user.name ?? token.name;
        token.role = enforceRoleInvariant(
          user.email ?? token.email,
          user.role
        );
      } else {
        token.role = enforceRoleInvariant(
          token.email,
          token.role as UserRole | undefined
        );
      }
      return token;
    },
    session({ session, token }) {
      const email = session.user?.email ?? token.email ?? "";
      const role = enforceRoleInvariant(
        email,
        token.role as UserRole | undefined
      );

      if (session.user) {
        session.user.id = String(token.id ?? token.sub ?? "");
        session.user.email = email;
        session.user.name = session.user.name ?? token.name ?? "";
        session.user.role = role;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
