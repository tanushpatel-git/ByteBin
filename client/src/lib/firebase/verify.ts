import { createRemoteJWKSet, jwtVerify } from "jose";

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export type FirebaseTokenPayload = {
  uid: string;
  email: string;
  name: string;
  picture: string;
  provider: string;
};

function readProviderClaim(payload: Record<string, unknown>) {
  const firebaseClaim = payload.firebase as { sign_in_provider?: unknown } | undefined;
  const provider = firebaseClaim?.sign_in_provider;
  return typeof provider === "string" ? provider : "firebase";
}

export async function verifyFirebaseIdToken(idToken: string): Promise<FirebaseTokenPayload> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("Missing NEXT_PUBLIC_FIREBASE_PROJECT_ID.");

  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });

  if (typeof payload.sub !== "string" || !payload.sub) throw new Error("Token is missing a subject.");
  if (payload.email_verified === false) throw new Error("Email address is not verified.");

  const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
  if (!email) throw new Error("Token is missing an email address.");

  return {
    uid: payload.sub,
    email,
    name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : email.split("@")[0],
    picture: typeof payload.picture === "string" ? payload.picture : "",
    provider: readProviderClaim(payload),
  };
}
