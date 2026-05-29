import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { loadUsers } from "@/lib/mongodb";

const BRIDGE_URL = process.env.BRIDGE_URL ?? "http://localhost:3001";

async function checkWhatsappAccess() {
  const session = await getSession();
  if (!session.user) return false;
  if (session.role === "admin") return true;
  const users = await loadUsers();
  return Boolean((users[session.user] ?? {}).whatsapp_enabled);
}

export async function GET() {
  if (!(await checkWhatsappAccess())) {
    return NextResponse.json({ error: "WhatsApp Chat is disabled" }, { status: 403 });
  }
  try {
    const resp = await fetch(`${BRIDGE_URL}/messages`, { signal: AbortSignal.timeout(5000) });
    return NextResponse.json(await resp.json());
  } catch {
    return NextResponse.json({ messages: [] });
  }
}
