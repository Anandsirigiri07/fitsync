import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/http";
import { createTrainer, listTrainers } from "@/lib/queries";
import { requireAuth, requireOwnerAdmin } from "@/lib/rbac";
import { createTrainerSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAuth();
    const trainers = await listTrainers();
    return ok({ trainers });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    // Strictly enforce Owner/Center Manager RBAC even on legacy /api/trainers POST
    await requireOwnerAdmin();
    const body = await request.json();
    const input = createTrainerSchema.parse(body);
    const trainer = await createTrainer(input);
    return created({ trainer });
  } catch (error) {
    return handleApiError(error);
  }
}
