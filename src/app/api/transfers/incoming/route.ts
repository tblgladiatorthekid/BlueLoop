import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, ApiError, apiErrorResponse } from "@/lib/auth/rbac";

/**
 * Lists transfers addressed to the current RECYCLER's organization(s) so they
 * have something to confirm. Scoped via OrganizationMember — a recycler only
 * ever sees transfers for orgs they actually belong to, mirroring the scoping
 * in /api/transfers/[id]/confirm. Admins may pass ?organization_id to inspect
 * any partner's queue.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await requireRole(req, ["RECYCLER", "ADMIN"]);
    const requestedOrgId = req.nextUrl.searchParams.get("organization_id") ?? undefined;

    let organizationIds: string[];
    if (session.role === "ADMIN") {
      if (!requestedOrgId) {
        throw new ApiError(400, "MISSING_PARAM", "organization_id is required for admins.");
      }
      organizationIds = [requestedOrgId];
    } else {
      const memberships = await prisma.organizationMember.findMany({
        where: { userId: session.sub, status: "ACTIVE" },
        select: { organizationId: true },
      });
      organizationIds = memberships.map((m) => m.organizationId);
      if (requestedOrgId) {
        organizationIds = organizationIds.filter((id) => id === requestedOrgId);
      }
    }

    if (organizationIds.length === 0) {
      return NextResponse.json({ transfers: [] });
    }

    const transfers = await prisma.materialTransfer.findMany({
      where: { organizationId: { in: organizationIds } },
      orderBy: { transferredAt: "desc" },
      take: 100,
      include: {
        wasteCategory: { select: { name: true, code: true } },
        collectionPoint: { select: { name: true } },
        organization: { select: { name: true } },
      },
    });

    return NextResponse.json({
      transfers: transfers.map((t) => ({
        id: t.id,
        status: t.status,
        weightKg: Number(t.weightKg),
        wasteCategory: t.wasteCategory,
        collectionPoint: t.collectionPoint,
        organization: t.organization,
        transferredAt: t.transferredAt,
        confirmedAt: t.confirmedAt,
      })),
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}