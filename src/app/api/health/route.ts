import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());

  let databaseConnected = false;
  let databaseError: string | null = null;

  if (hasDatabaseUrl) {
    try {
      const sql = getSql();
      await sql`SELECT 1 AS ok`;
      databaseConnected = true;
    } catch (err) {
      databaseError =
        err instanceof Error ? err.message : "Database ping failed";
    }
  }

  return NextResponse.json({
    status: databaseConnected && hasGeminiKey ? "ready" : "needs_config",
    databaseConfigured: hasDatabaseUrl,
    databaseConnected,
    databaseError,
    geminiConfigured: hasGeminiKey,
  });
}
