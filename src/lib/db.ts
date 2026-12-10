import { neon, Pool, type PoolClient } from "@neondatabase/serverless";

export type SqlClient = ReturnType<typeof neon<false, false>>;

/**
 * Ensures DATABASE_URL is available at runtime (lazy check for Next.js build safety).
 */
export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Add your Neon Postgres connection string to .env."
    );
  }
  return url;
}

/**
 * Returns a lazy-initialized Neon HTTP query function.
 * Safe to import during Next.js build without triggering top-level env errors.
 */
let cachedSql: SqlClient | null = null;
let cachedUrl: string | null = null;

export function getSql(): SqlClient {
  const url = getDatabaseUrl();
  if (!cachedSql || cachedUrl !== url) {
    cachedSql = neon(url);
    cachedUrl = url;
  }
  return cachedSql;
}

/**
 * Executes an interactive ACID transaction over WebSockets using Neon Pool.
 * Ideal for race-safe capacity checks, waitlist promotion, and conflict locking.
 */
export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = new Pool({ connectionString: getDatabaseUrl() });
  let client: PoolClient | null = null;

  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Ignore rollback failure when the connection is already broken
      }
    }
    throw error;
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
}
