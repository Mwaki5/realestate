/**
 * Edge-safe session helpers.
 *
 * Sessions are stateless HS256 JWTs stored in an httpOnly cookie. The token is
 * signed and verified with the Web Crypto API so the same code runs in both the
 * Node.js server and the Edge middleware runtime.
 */

export const SESSION_COOKIE = "rently_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const ISSUER = "rently";
const AUDIENCE = "rently-app";
const ALGORITHM = "HS256";

/** Fallback for local development only; production requires AUTH_SECRET. */
const DEV_SECRET = "rently-development-secret-change-me-0123456789";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  ownerId: string | null;
  authVersion: number;
};

type TokenPayload = SessionUser & {
  iss: string;
  aud: string;
  iat: number;
  exp: number;
};

export type VerifiedSession = SessionUser & { issuedAt: number };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET is missing or too short. Set a 32+ character secret in the environment.",
      );
    }
    return encoder.encode(DEV_SECRET);
  }
  return encoder.encode(secret);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Copies into a plain ArrayBuffer so Web Crypto's BufferSource types accept it. */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function importHmacKey(usages: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    toArrayBuffer(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    usages,
  );
}

/** Creates a signed JWT for the given user. */
export async function signSessionToken(user: SessionUser): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: ALGORITHM, typ: "JWT" };
  const payload: TokenPayload = {
    ...user,
    iss: ISSUER,
    aud: AUDIENCE,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS,
  };

  const signingInput = [
    toBase64Url(encoder.encode(JSON.stringify(header))),
    toBase64Url(encoder.encode(JSON.stringify(payload))),
  ].join(".");

  const key = await importHmacKey(["sign"]);
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(signingInput)),
  );

  return `${signingInput}.${toBase64Url(signature)}`;
}

/** Verifies a session JWT and returns its user, or `null` when invalid/expired. */
export async function verifySessionToken(
  token: string,
): Promise<VerifiedSession | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const header = JSON.parse(decoder.decode(fromBase64Url(encodedHeader))) as {
      alg?: string;
    };
    if (header.alg !== ALGORITHM) return null;

    const key = await importHmacKey(["verify"]);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      toArrayBuffer(fromBase64Url(encodedSignature)),
      encoder.encode(`${encodedHeader}.${encodedPayload}`),
    );
    if (!valid) return null;

    const payload = JSON.parse(
      decoder.decode(fromBase64Url(encodedPayload)),
    ) as Partial<TokenPayload>;

    const now = Math.floor(Date.now() / 1000);
    if (payload.iss !== ISSUER || payload.aud !== AUDIENCE) return null;
    if (typeof payload.exp !== "number" || payload.exp <= now) return null;
    if (typeof payload.iat !== "number" || payload.iat > now + 60) return null;
    const authVersion = payload.authVersion ?? 0;
    if (!Number.isInteger(authVersion) || authVersion < 0) return null;
    if (
      typeof payload.id !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string" ||
      (typeof payload.ownerId !== "string" && payload.ownerId !== null)
    ) {
      return null;
    }

    return {
      id: payload.id,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      ownerId: payload.ownerId,
      authVersion,
      issuedAt: payload.iat,
    };
  } catch {
    return null;
  }
}

/**
 * Only allows internal, single-slash paths as post-login redirects.
 * Prevents open redirects such as `//evil.example` or `https://evil.example`.
 */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  if (value === "/login" || value.startsWith("/login?")) return "/";
  return value;
}
