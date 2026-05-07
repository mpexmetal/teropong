import { cookies } from "next/headers";
import { getDb } from "./db";
import bcrypt from "bcryptjs";

export interface SessionUser {
  id: number;
  username: string;
  role: string;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const session = cookieStore.get("session");
  if (!session?.value) return null;

  try {
    const data = JSON.parse(atob(session.value)) as SessionUser;
    const db = getDb();
    const user = db
      .prepare("SELECT id, username, role FROM users WHERE id = ?")
      .get(data.id) as SessionUser | undefined;
    return user || null;
  } catch {
    return null;
  }
}

export function createSession(user: SessionUser): string {
  return btoa(JSON.stringify(user));
}

export async function verifyLogin(
  username: string,
  password: string
): Promise<SessionUser | null> {
  const db = getDb();
  const user = db
    .prepare("SELECT id, username, password, role FROM users WHERE username = ?")
    .get(username) as {
    id: number;
    username: string;
    password: string;
    role: string;
  } | undefined;

  if (!user) return null;
  const valid = bcrypt.compareSync(password, user.password);
  if (!valid) return null;

  return { id: user.id, username: user.username, role: user.role };
}
