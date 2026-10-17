import "server-only";

import { ACCESS_TOKEN_MAX_AGE, signAccessToken } from "@/server/auth/access-token";
import { issueRefreshToken, SessionRequestContext } from "@/server/auth/refresh-tokens";
import { describeRequest } from "@/server/auth/request";
import type { SessionUser } from "@/server/db/user.repository";

export type StartedSession = {
  user: SessionUser;
  accessToken: string;
  expiresIn: number;
  sessionId: string;
  /** Raw refresh token. Only ever written to the httpOnly cookie — never returned in a body. */
  refreshToken: string;
};

/**
 * Mints a refresh token and the matching short-lived access token. Every sign-in path (password,
 * social) and the refresh path share this so they cannot drift apart.
 */
export async function startSession(user: SessionUser, request: Request): Promise<StartedSession> {
  const context: SessionRequestContext = describeRequest(request);
  const { token, sessionId } = await issueRefreshToken(user.id, context);

  return {
    user,
    sessionId,
    refreshToken: token,
    accessToken: signAccessToken({ userId: user.id, role: user.role }),
    expiresIn: ACCESS_TOKEN_MAX_AGE,
  };
}