import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/http";
import { createTrainer, listTrainers } from "@/lib/queries";
import { createTrainerSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const trainers = await listTrainers();
    return ok({ trainers });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = createTrainerSchema.parse(body);
    const trainer = await createTrainer(input);
    return created({ trainer });
  } catch (error) {
    return handleApiError(error);
  }
}
