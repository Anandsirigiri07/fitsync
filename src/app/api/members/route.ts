import { NextRequest } from "next/server";
import { badRequest, created, handleApiError, HttpError, notFound, ok } from "@/lib/http";
import {
  createMember,
  deleteMember,
  getMemberWithTrainerById,
  listMembers,
  updateMember,
} from "@/lib/queries";
import { requireAuth, requireRole } from "@/lib/rbac";
import { createMemberSchema, updateMemberSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const caller = await requireAuth();
    if (caller.role === "member") {
      const self = await getMemberWithTrainerById(caller.id);
      return ok({ members: self ? [self] : [] });
    }
    const members = await listMembers();
    return ok({ members });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(["admin", "trainer"]);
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
    const caller = await requireAuth();
    const body = await request.json();
    const input = updateMemberSchema.parse(body);

    if (caller.role === "member" && input.id !== caller.id) {
      throw new HttpError(403, "Members can only update their own profile.", "FORBIDDEN");
    }

    const member = await updateMember(input);
    return ok({ member });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireRole(["admin"]);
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
