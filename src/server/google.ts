import { env } from "~/env";

type GoogleIdentity = {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
};

export async function verifyGoogleCredential(
  credential: string,
): Promise<GoogleIdentity | null> {
  if (!credential) return null;

  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
    { cache: "no-store" },
  );
  if (!response.ok) return null;

  const payload = (await response.json()) as {
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: string | boolean;
    name?: string;
    picture?: string;
  };
  if (
    payload.aud !== env.GOOGLE_CLIENT_ID ||
    (payload.iss !== "accounts.google.com" &&
      payload.iss !== "https://accounts.google.com") ||
    !payload.sub ||
    !payload.email ||
    (payload.email_verified !== "true" && payload.email_verified !== true)
  ) {
    return null;
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name,
    picture: payload.picture,
  };
}
