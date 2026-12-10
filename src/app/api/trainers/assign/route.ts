import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/http";
import { assignTrainerToMember } from "@/lib/queries";
import { assignTrainerSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = assignTrainerSchema.parse(body);
    const assignment = await assignTrainerToMember(input);
    return ok({ assignment });
  } catch (error) {
    return handleApiError(error);
  }
}
