// Shared auth helper for API routes
import { NextResponse } from "next/server";
import { getSession, SessionData } from "@/lib/session";
import { getImsSessionFromDb } from "@/lib/ims";

export interface AuthContext {
  session: Awaited<ReturnType<typeof getSession>>;
  username: string;
  role: string;
  fixedName: string;
}

export async function requireAuth(): Promise<AuthContext | NextResponse> {
  const session = await getSession();
  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const imsSession = await getImsSessionFromDb(session.user);
  if (!imsSession) {
    return NextResponse.json(
      { error: "IMS session expired. Please log out and log in again." },
      { status: 401 }
    );
  }
  return {
    session,
    username: session.user,
    role: session.role ?? "leader",
    fixedName: session.fixedName ?? "",
  };
}

export async function requireAdmin(): Promise<AuthContext | NextResponse> {
  const result = await requireAuth();
  if (result instanceof NextResponse) return result;
  if (result.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  return result;
}

export function isAuthContext(v: AuthContext | NextResponse): v is AuthContext {
  return !(v instanceof NextResponse);
}
