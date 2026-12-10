import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/http";
import { assignTrainerToMember } from "@/lib/queries";
import { requireRole } from "@/lib/rbac";
import { assignTrainerSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    await requireRole(["admin", "trainer"]);
    const body = await request.json();
    const input = assignTrainerSchema.parse(body);
    const assignment = await assignTrainerToMember(input);
    return ok({ assignment });
  } catch (error) {
    return handleApiError(error);
  }
}
