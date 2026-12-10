import type { Metadata } from "next";
import { AuthProviders } from "@/components/AuthProviders";

export const metadata: Metadata = {
  title: "FitSync AI — Online Fitness Management System",
  description:
    "Role-based Fitness Management System powered by Neon Postgres, Auth.js, and Gemini 3.5 Flash-Lite.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body style={{ margin: 0, backgroundColor: "#F8F9FA", color: "#1F2937" }}>
        <AuthProviders>{children}</AuthProviders>
      </body>
    </html>
  );
}
