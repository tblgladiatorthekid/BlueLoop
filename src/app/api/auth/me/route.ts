import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, apiErrorResponse } from "@/lib/auth/rbac";

/**
 * Returns the currently-authenticated user. The session cookie is httpOnly,
 * so the client can't read the role out of it directly — the UI calls this on
 * load to know who it's rendering for and where to route them. Read-only and
 * safe to call on every page.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await requireSession(req);
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { id: true, name: true, phone: true, role: true, status: true },
    });
    if (!user) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Account not found." }, { status: 404 });
    }
    return NextResponse.json({ user });
  } catch (err) {
    return apiErrorResponse(err);
  }
}