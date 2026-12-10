import { NextRequest } from "next/server";
import { badRequest, created, handleApiError, notFound, ok } from "@/lib/http";
import {
  createMember,
  deleteMember,
  listMembers,
  updateMember,
} from "@/lib/queries";
import { createMemberSchema, updateMemberSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const members = await listMembers();
    return ok({ members });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = createMemberSchema.parse(body);
    const member = await createMember(input);
    return created({ member });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const input = updateMemberSchema.parse(body);
    const member = await updateMember(input);
    return ok({ member });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return badRequest("Query parameter 'id' is required.");
    }
    const deleted = await deleteMember(id);
    if (!deleted) {
      return notFound("Member profile not found.");
    }
    return ok({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
