import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { isOwnerEmail, normalizeEmail } from "@/lib/auth-constants";
import { getSql } from "@/lib/db";
import {
  badRequest,
  conflict,
  created,
  handleApiError,
} from "@/lib/http";
import { requireOwnerAdmin } from "@/lib/rbac";
import { adminCreateTrainerSchema } from "@/lib/validators";
import type { TrainerWithStats } from "@/types/fitsync";

export async function POST(request: NextRequest) {
  try {
    // Strictly verify current session user is anandsirigiri2006@gmail.com (role === 'admin')
    await requireOwnerAdmin();

    const body = await request.json();
    const input = adminCreateTrainerSchema.parse(body);
    const email = normalizeEmail(input.email);

    if (isOwnerEmail(email)) {
      return badRequest(
        "The Owner/Center Manager email cannot be registered as a trainer."
      );
    }

    const sql = getSql();
    const existing = (await sql`
      SELECT id, role FROM profiles WHERE LOWER(email) = ${email} LIMIT 1
    `) as Array<{ id: string; role: string }>;

    if (existing.length > 0 && existing[0].role === "trainer") {
      return conflict("A trainer account with this email already exists.");
    }

    const passwordHash = input.password?.trim()
      ? await bcrypt.hash(input.password.trim(), 10)
      : null;

    const rows = (await sql`
      INSERT INTO profiles (
        full_name,
        email,
        role,
        specialty,
        certifications,
        password_hash,
        created_by_admin
      )
      VALUES (
        ${input.full_name},
        ${email},
        'trainer',
        ${input.specialty},
        ${input.certifications ?? ""},
        ${passwordHash},
        TRUE
      )
      ON CONFLICT (email) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        role = 'trainer',
        specialty = EXCLUDED.specialty,
        certifications = EXCLUDED.certifications,
        password_hash = COALESCE(EXCLUDED.password_hash, profiles.password_hash),
        created_by_admin = TRUE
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
        created_at
    `) as Array<Omit<TrainerWithStats, "assigned_member_count" | "upcoming_session_count">>;

    const trainer: TrainerWithStats = {
      ...rows[0],
      assigned_member_count: 0,
      upcoming_session_count: 0,
    };

    return created({
      trainer,
      message: passwordHash
        ? `Trainer ${trainer.full_name} created with password and Google OAuth access.`
        : `Trainer ${trainer.full_name} whitelisted for Google OAuth sign-in.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
