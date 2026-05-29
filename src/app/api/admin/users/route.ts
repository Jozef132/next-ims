import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireAdmin, isAuthContext } from "@/lib/api-auth";
import { loadUsers, saveUsers } from "@/lib/mongodb";

export async function GET() {
  const auth = await requireAdmin();
  if (!isAuthContext(auth)) return auth;

  const users = await loadUsers();
  const result = Object.entries(users).map(([username, data]) => ({
    username,
    role: data.role,
    fixed_name: data.fixed_name,
    daily_sources: data.daily_sources ?? false,
    test_sources: data.test_sources ?? false,
    whatsapp_enabled: data.whatsapp_enabled ?? false,
  }));

  return NextResponse.json({ success: true, users: result });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!isAuthContext(auth)) return auth;

  const data = await req.json();
  const username = (data.username ?? "").trim();
  const password = (data.password ?? "").trim();
  const role = data.role ?? "leader";
  const fixed_name = (data.fixed_name ?? "").trim();

  if (!username || !password) {
    return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
  }

  const users = await loadUsers();
  if (users[username]) {
    return NextResponse.json({ error: `User '${username}' already exists` }, { status: 400 });
  }

  users[username] = {
    password,
    role,
    fixed_name,
    daily_sources: data.daily_sources ?? false,
    test_sources: data.test_sources ?? false,
    whatsapp_enabled: data.whatsapp_enabled ?? false,
  };
  await saveUsers(users);
  return NextResponse.json({ success: true, message: `User '${username}' created successfully` });
}
