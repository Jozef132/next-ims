import { NextRequest, NextResponse } from "next/server";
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

export async function POST(req: NextRequest) {
  if (!(await checkWhatsappAccess())) {
    return NextResponse.json({ error: "WhatsApp Chat is disabled" }, { status: 403 });
  }
  const data = await req.json();
  const body = (data.body ?? "").trim();
  if (!body) return NextResponse.json({ error: "Message body required" }, { status: 400 });

  try {
    const resp = await fetch(`${BRIDGE_URL}/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(10000),
    });
    return NextResponse.json(await resp.json(), { status: resp.status });
  } catch {
    return NextResponse.json({ error: "Bridge offline" }, { status: 503 });
  }
}
