import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, apiErrorResponse } from "@/lib/auth/rbac";

/**
 * Lookup of waste categories (PET, HDPE, aluminum, …). Categories are data,
 * not code (PRD §7) — the UI fetches this to populate material pickers and the
 * admin reward-rate form rather than hardcoding codes. Inactive categories are
 * included so an admin can see (but not necessarily price) them; the `active`
 * flag lets the UI grey them out.
 */
export async function GET(req: NextRequest) {
  try {
    await requireSession(req);
    const categories = await prisma.wasteCategory.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true, active: true, isRecyclable: true },
    });
    return NextResponse.json({ categories });
  } catch (err) {
    return apiErrorResponse(err);
  }
}