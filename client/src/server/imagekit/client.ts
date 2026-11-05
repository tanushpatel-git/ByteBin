import "server-only";

import { serverEnv } from "@/lib/env";

const UPLOAD_ENDPOINT = "https://upload.imagekit.io/api/v1/files/upload";
const FILE_ENDPOINT = "https://api.imagekit.io/v1/files";

export type ImageKitUpload = {
  url: string;
  fileId: string;
  thumbnailUrl: string;
  name: string;
};

export class ImageKitError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "ImageKitError";
    this.status = status;
  }
}

export function isImageKitConfigured(): boolean {
  return Boolean(serverEnv.IMAGEKIT_PRIVATE_KEY);
}

function authorization(): string {
  const privateKey = serverEnv.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) throw new ImageKitError("ImageKit is not configured.", 503);

  return `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`;
}

type ImageKitUploadResponse = {
  url?: string;
  fileId?: string;
  thumbnailUrl?: string;
  name?: string;
  message?: string;
};

export async function uploadImage(
  file: File,
  options: { fileName: string; folder?: string; tags?: string[] },
): Promise<ImageKitUpload> {
  const form = new FormData();
  form.append("file", file, options.fileName);
  form.append("fileName", options.fileName);
  form.append("folder", options.folder ?? serverEnv.IMAGEKIT_AVATAR_FOLDER);
  form.append("useUniqueFileName", "true");
  form.append("tags", (options.tags ?? ["bytebin", "avatar"]).join(","));

  const response = await fetch(UPLOAD_ENDPOINT, {
    method: "POST",
    headers: { Authorization: authorization() },
    body: form,
  });

  const payload = (await response.json().catch(() => null)) as ImageKitUploadResponse | null;

  if (!response.ok) {
    throw new ImageKitError(payload?.message ?? "ImageKit rejected the upload.", response.status);
  }

  if (!payload?.url || !payload.fileId) {
    throw new ImageKitError("ImageKit returned an incomplete upload response.", 502);
  }

  return {
    url: payload.url,
    fileId: payload.fileId,
    thumbnailUrl: payload.thumbnailUrl ?? payload.url,
    name: payload.name ?? options.fileName,
  };
}

export async function deleteImage(fileId: string): Promise<void> {
  if (!fileId) return;

  const response = await fetch(`${FILE_ENDPOINT}/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: { Authorization: authorization() },
  });

  if (response.ok || response.status === 404) return;

  const payload = (await response.json().catch(() => null)) as { message?: string } | null;
  throw new ImageKitError(payload?.message ?? "ImageKit could not delete the file.", response.status);
}
