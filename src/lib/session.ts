import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "st_session";

export type SessionUser = { id: string; username: string; name: string; role: "ADMIN" | "STAFF" };
/** v: phải khớp với User.sessionVersion thì phiên mới còn hiệu lực */
export type Session = SessionUser & { v: number };

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) throw new Error("AUTH_SECRET chưa được cấu hình (tối thiểu 16 ký tự).");
  return new TextEncoder().encode(secret);
}

export async function signSession(user: Session) {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return { id: String(payload.id), username: String(payload.username), name: String(payload.name), role: payload.role === "ADMIN" ? "ADMIN" : "STAFF", v: Number(payload.v ?? 0) };
  } catch {
    return null;
  }
}
