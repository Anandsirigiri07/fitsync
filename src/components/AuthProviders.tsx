"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";
import { RoleProvider } from "@/context/RoleContext";

export function AuthProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <RoleProvider>{children}</RoleProvider>
    </SessionProvider>
  );
}
