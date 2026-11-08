import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";
import { getRepoAccessForViewer, setProjectAccess } from "@/server/db/repo-access.repository";

export const dynamic = "force-dynamic";

/**
 * The owner's repos with the visibility override for one connected viewer. The connection check and
 * the repo read are one query; a viewer without an accepted connection gets no repos back and is
 * rejected, so the endpoint cannot be used to probe arbitrary accounts.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const viewerId = (new URL(req.url).searchParams.get("viewerId") ?? "").trim();
    if (!viewerId) {
      return NextResponse.json({ success: false, message: "Choose a connected user." }, { status: 400 });
    }

    const { connected, repos } = await getRepoAccessForViewer(user.id, viewerId);
    if (!connected) {
      return NextResponse.json(
        { success: false, message: "That user is not connected with you." },
        { status: 403 },
      );
    }

    return NextResponse.json({ success: true, repos });
  } catch (error) {
    return serverError(error);
  }
}

/**
 * Turns one repo's visibility on or off for a connected viewer. Ownership of both the repo and the
 * connection is checked inside the write, so the client can only change what the caller actually
 * owns and the caller learns both facts from one round trip.
 */
export async function PATCH(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();

    const body = await req.json().catch(() => ({}));
    const viewerId = String(body?.viewerId ?? "").trim();
    const projectId = String(body?.projectId ?? "").trim();
    const allowed = body?.allowed;

    if (!viewerId || !projectId || typeof allowed !== "boolean") {
      return NextResponse.json(
        { success: false, message: "Choose a connected user and a repo." },
        { status: 400 },
      );
    }

    const { connected, updated } = await setProjectAccess(user.id, viewerId, projectId, allowed);
    if (!connected) {
      return NextResponse.json(
        { success: false, message: "That user is not connected with you." },
        { status: 403 },
      );
    }

    if (!updated) {
      return NextResponse.json({ success: false, message: "Repo not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, projectId, allowed });
  } catch (error) {
    return serverError(error);
  }
}
