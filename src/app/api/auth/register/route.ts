import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { isOwnerEmail, normalizeEmail } from "@/lib/auth-constants";
import { getSql } from "@/lib/db";
import { conflict, created, handleApiError, HttpError } from "@/lib/http";
import { registerMemberSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = registerMemberSchema.parse(body);
    const email = normalizeEmail(input.email);

    if (isOwnerEmail(email)) {
      throw new HttpError(
        403,
        "Owner email cannot be registered via public member signup. Please sign in with Google."
      );
    }

    const sql = getSql();
    const existing = (await sql`
      SELECT id FROM profiles WHERE LOWER(email) = ${email} LIMIT 1
    `) as Array<{ id: string }>;

    if (existing.length > 0) {
      return conflict("An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const rows = (await sql`
      INSERT INTO profiles (
        full_name,
        email,
        role,
        fitness_goal,
        injuries,
        password_hash,
        created_by_admin,
        subscription_tier,
        subscription_status
      )
      VALUES (
        ${input.full_name},
        ${email},
        'member',
        ${input.fitness_goal},
        ${input.injuries},
        ${passwordHash},
        FALSE,
        'basic',
        'active'
      )
      RETURNING
        id,
        full_name,
        email,
        role,
        specialty,
        certifications,
        fitness_goal,
        injuries,
        created_by_admin,
        subscription_tier,
        subscription_status,
        created_at
    `) as Array<Record<string, unknown>>;

    const createdMemberId = String(rows[0].id);
    await sql`
      INSERT INTO subscriptions (member_id, plan_tier, status, monthly_amount, ai_credits_used)
      VALUES (${createdMemberId}, 'basic', 'active', 299, 0)
    `;

    return created({ member: rows[0] });
  } catch (error) {
    return handleApiError(error);
  }
}
