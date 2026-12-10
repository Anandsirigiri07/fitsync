import type { Metadata } from "next";
import { RoleProvider } from "@/context/RoleContext";

export const metadata: Metadata = {
  title: "FitSync AI — Backend & Data Layer Sandbox",
  description:
    "Online Fitness Management System backend, Neon Postgres, Gemini 3.5 Flash-Lite AI, and React hook layer.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <RoleProvider defaultRole="admin">{children}</RoleProvider>
      </body>
    </html>
  );
}
