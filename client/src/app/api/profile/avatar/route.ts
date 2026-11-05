import { NextRequest, NextResponse } from "next/server";
import { findUserById, toSessionUser, updateUserAvatar } from "@/server/db/user.repository";
import { resolveAccessTokenUser, serverError, sessionPayload, unauthorized } from "@/server/auth/request";
import { cacheDelete } from "@/server/cache/redis";
import { signAccessToken, ACCESS_TOKEN_MAX_AGE } from "@/server/auth/access-token";
import { consumeRateLimit, rateLimitedResponse } from "@/server/auth/rate-limit";
import { deleteImage, ImageKitError, isImageKitConfigured, uploadImage } from "@/server/imagekit/client";

export const dynamic = "force-dynamic";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

const AVATAR_EXTENSIONS = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

function imageKitFailure(error: ImageKitError) {
  console.error("ImageKit avatar request failed", error.status, error.message);

  return NextResponse.json(
    {
      success: false,
      message:
        error.status === 401
          ? "Image storage is not configured correctly."
          : "We couldn’t update that profile photo. Please try again.",
    },
    { status: error.status === 503 ? 503 : 502 },
  );
}

export async function POST(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);

    if (!user) return unauthorized();

    const limit = await consumeRateLimit(`ratelimit:avatar:user:${user.id}`, {
      capacity: 10,
      windowMs: 60_000,
    });

    if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSec);

    if (!isImageKitConfigured()) {
      return NextResponse.json(
        { success: false, message: "Image uploads are not configured yet." },
        { status: 503 },
      );
    }

    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: "Choose an image to upload." }, { status: 400 });
    }

    if (!AVATAR_EXTENSIONS.has(file.type)) {
      return NextResponse.json(
        { success: false, message: "Choose a JPG, PNG, or WebP image." },
        { status: 400 },
      );
    }

    if (file.size === 0) {
      return NextResponse.json({ success: false, message: "That image is empty." }, { status: 400 });
    }

    if (file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { success: false, message: "Choose an image smaller than 5 MB." },
        { status: 413 },
      );
    }

    const current = await findUserById(user.id);

    if (!current) {
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    const extension = AVATAR_EXTENSIONS.get(file.type) ?? ".jpg";
    const uploaded = await uploadImage(file, {
      fileName: `avatar-${user.id}-${Date.now()}${extension}`,
      tags: ["bytebin", "avatar", `user:${user.id}`],
    });

    const updated = await updateUserAvatar(user.id, { url: uploaded.url, fileId: uploaded.fileId });

    if (!updated) {
      await deleteImage(uploaded.fileId).catch(() => undefined);
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    if (current.avatar_file_id && current.avatar_file_id !== uploaded.fileId) {
      await deleteImage(current.avatar_file_id).catch((error) => {
        console.error("Could not delete the previous avatar from ImageKit", error);
      });
    }

    await cacheDelete(`user:${user.id}`);

    const sessionUser = toSessionUser(updated);
    return NextResponse.json(
      sessionPayload(
        sessionUser,
        signAccessToken({ userId: sessionUser.id, role: sessionUser.role }),
        ACCESS_TOKEN_MAX_AGE,
      ),
    );
  } catch (error) {
    if (error instanceof ImageKitError) return imageKitFailure(error);

    return serverError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await resolveAccessTokenUser(req);

    if (!user) return unauthorized();

    const limit = await consumeRateLimit(`ratelimit:avatar:user:${user.id}`, {
      capacity: 10,
      windowMs: 60_000,
    });

    if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSec);

    const current = await findUserById(user.id);

    if (!current) {
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    if (current.avatar_file_id) {
      await deleteImage(current.avatar_file_id);
    }

    const updated = await updateUserAvatar(user.id, { url: "", fileId: "" });

    if (!updated) {
      return NextResponse.json({ success: false, message: "Account not found." }, { status: 404 });
    }

    await cacheDelete(`user:${user.id}`);

    const sessionUser = toSessionUser(updated);
    return NextResponse.json(
      sessionPayload(
        sessionUser,
        signAccessToken({ userId: sessionUser.id, role: sessionUser.role }),
        ACCESS_TOKEN_MAX_AGE,
      ),
    );
  } catch (error) {
    if (error instanceof ImageKitError) return imageKitFailure(error);

    return serverError(error);
  }
}
