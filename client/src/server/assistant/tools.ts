import "server-only";

import { findMerchantProfileWithRequest, createConnectionRequestByMerchantCode } from "@/server/db/connection.repository";
import { createNotification } from "@/server/db/notification.repository";
import {
  appendProjectSubRepo,
  createProject,
  deleteProject,
  deleteProjectsByUserAndName,
  findProjectByUserAndName,
  removeProjectSubRepo,
  setProjectRepoUrl,
} from "@/server/db/project.repository";
import { invalidateLibraryCache } from "@/server/cache/library";
import { clearRagIndexMarker } from "@/server/cache/rag";
import { serverEnv } from "@/lib/env";
import { z } from "zod";

export const findMerchantInput = z.object({
  merchantCode: z.string().min(1).max(64).trim(),
});

export const sendJoinRequestInput = z.object({
  merchantCode: z.string().min(1).max(64).trim(),
});

export async function findMerchantTool(userId: string, merchantCode: string) {
  const parsed = findMerchantInput.parse({ merchantCode: merchantCode.replace(/^#/, "") });
  const target = await findMerchantProfileWithRequest(userId, parsed.merchantCode);
  if (!target) return { found: false, merchantCode: parsed.merchantCode, message: "No account found with that merchant code." };
  if (target.id === userId) {
    return { found: false, self: true, merchantCode: parsed.merchantCode, message: "That is your own merchant code." };
  }
  return {
    found: true,
    merchant: {
      id: target.id,
      name: target.name,
      merchantCode: target.merchantCode,
      avatarUrl: target.avatarUrl,
    },
    existingRequest: target.request,
  };
}

export async function sendJoinRequestTool(userId: string, merchantCode: string, userName: string) {
  const parsed = sendJoinRequestInput.parse({ merchantCode: merchantCode.replace(/^#/, "") });
  const result = await createConnectionRequestByMerchantCode(userId, parsed.merchantCode);
  if (result.outcome === "not_found") return { success: false, reason: "not_found" };
  if (result.outcome === "self") return { success: false, reason: "self" };
  if (result.outcome === "created" || result.outcome === "existing") {
    if (result.outcome === "created") {
      await createNotification({
        userId: result.request.to_user_id,
        title: "New connection request",
        message: `${userName} wants to connect with you.`,
        source: "user",
      });
    }
    return {
      success: true,
      created: result.outcome === "created",
      status: result.request.status,
      requestId: result.request.id,
    };
  }
  return { success: false, reason: "unknown" };
}

export const createRepoInput = z.object({
  mainFileName: z.string().min(1).max(120).trim(),
  mainDescription: z.string().max(500).trim().optional(),
  subFileName: z.string().min(1).max(120).trim().optional(),
  subDescription: z.string().max(500).trim().optional(),
});

export const deleteRepoInput = z.object({
  mainFileName: z.string().min(1).max(120).trim(),
  subFileName: z.string().min(1).max(120).trim().optional(),
});

export async function createRepoTool(
  userId: string,
  input: z.infer<typeof createRepoInput>,
) {
  const parsed = createRepoInput.parse(input);
  const { mainFileName, mainDescription, subFileName, subDescription } = parsed;

  const existingProject = subFileName ? await findProjectByUserAndName(userId, mainFileName) : null;
  const project = existingProject ?? (await createProject(userId, mainFileName));
  const createdHere = !existingProject;

  let upstream: Response;
  try {
    upstream = await fetch(`${serverEnv.BACKEND_URL}/api/repo/createRepo`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-internal-api-key": serverEnv.REPO_SERVICE_API_KEY },
      body: JSON.stringify({
        userId,
        projectId: project.id,
        mainFileName,
        main_description: mainDescription,
        subFileName,
        sub_description: subDescription,
      }),
    });
  } catch {
    if (createdHere) await deleteProject(project.id);
    return { success: false, message: "We couldn’t reach the repo service. Please try again." };
  }

  const payload = (await upstream.json().catch(() => null)) as { success?: boolean; message?: string; url?: string; titleCode?: string } | null;

  if (!upstream.ok || !payload?.success) {
    if (createdHere) await deleteProject(project.id);
    return { success: false, message: payload?.message || "We couldn’t create that repo." };
  }

  if (createdHere) {
    const mainCodeId = `Bytebin/${mainFileName}`;
    if (subFileName) {
      await setProjectRepoUrl(project.id, mainCodeId, mainCodeId);
    } else if (payload.url || payload.titleCode) {
      await setProjectRepoUrl(project.id, payload.url ?? payload.titleCode ?? mainCodeId, payload.titleCode ?? payload.url ?? mainCodeId);
    }
  }

  if (subFileName) {
    await appendProjectSubRepo(userId, mainFileName, subFileName);
  }

  await invalidateLibraryCache(userId);

  return {
    success: true,
    message: payload.message ?? "Repo created successfully",
    titleCode: payload.titleCode ?? payload.url,
    url: payload.url ?? payload.titleCode,
    projectId: project.id,
    mainFileName,
    subFileName: subFileName ?? null,
  };
}

export async function deleteRepoTool(userId: string, input: z.infer<typeof deleteRepoInput>) {
  const parsed = deleteRepoInput.parse(input);
  const { mainFileName, subFileName } = parsed;

  const project = await findProjectByUserAndName(userId, mainFileName);

  let upstream: Response;
  try {
    upstream = await fetch(`${serverEnv.BACKEND_URL}/api/repo/deleteRepo`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-internal-api-key": serverEnv.REPO_SERVICE_API_KEY },
      body: JSON.stringify({ userId, mainFileName, subFileName }),
    });
  } catch {
    return { success: false, message: "We couldn’t reach the repo service. Please try again." };
  }

  const payload = (await upstream.json().catch(() => null)) as { success?: boolean; message?: string } | null;
  if (!upstream.ok || !payload?.success) {
    return { success: false, message: payload?.message || "We couldn’t delete that repo." };
  }

  if (subFileName) {
    await removeProjectSubRepo(userId, mainFileName, subFileName);
  } else {
    await deleteProjectsByUserAndName(userId, mainFileName);
  }

  await invalidateLibraryCache(userId, project?.id);
  if (project && !subFileName) await clearRagIndexMarker(userId, project.id);

  return {
    success: true,
    message: payload.message ?? (subFileName ? "Sub repo deleted successfully" : "Repo deleted successfully"),
    mainFileName,
    subFileName: subFileName ?? null,
  };
}
