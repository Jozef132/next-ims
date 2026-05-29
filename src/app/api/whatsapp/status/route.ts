// WhatsApp proxy routes — forwards to the Render bridge
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { loadUsers } from "@/lib/mongodb";

const BRIDGE_URL = process.env.BRIDGE_URL ?? "http://localhost:3001";

async function checkWhatsappAccess() {
  const session = await getSession();
  if (!session.user) return false;
  if (session.role === "admin") return true;
  const users = await loadUsers();
  const userData = users[session.user] ?? {};
  return Boolean(userData.whatsapp_enabled);
}

export async function GET() {
  if (!(await checkWhatsappAccess())) {
    return NextResponse.json({ error: "WhatsApp Chat is disabled by administrator" }, { status: 403 });
  }
  try {
    const resp = await fetch(`${BRIDGE_URL}/status`, { signal: AbortSignal.timeout(5000) });
    const data = await resp.json();
    delete data.groupJid;
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ status: "bridge_offline", qr: null, group: "" });
  }
}
