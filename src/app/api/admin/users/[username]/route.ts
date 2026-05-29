import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, isAuthContext } from "@/lib/api-auth";
import { loadUsers, saveUsers } from "@/lib/mongodb";
import { deleteImsSessionFromDb } from "@/lib/ims";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  const auth = await requireAdmin();
  if (!isAuthContext(auth)) return auth;

  const { username } = await params;
  const data = await req.json();
  const users = await loadUsers();

  if (!users[username]) {
    return NextResponse.json({ error: `User '${username}' not found` }, { status: 404 });
  }

  if (data.password?.trim()) users[username].password = data.password.trim();
  if (data.role !== undefined) users[username].role = data.role;
  if (data.fixed_name !== undefined) users[username].fixed_name = data.fixed_name.trim();
  if (data.daily_sources !== undefined) users[username].daily_sources = data.daily_sources;
  if (data.test_sources !== undefined) users[username].test_sources = data.test_sources;
  if (data.whatsapp_enabled !== undefined) users[username].whatsapp_enabled = data.whatsapp_enabled;

  await saveUsers(users);
  return NextResponse.json({ success: true, message: `User '${username}' updated successfully` });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  const auth = await requireAdmin();
  if (!isAuthContext(auth)) return auth;

  const { username } = await params;
  if (username === "admin") {
    return NextResponse.json({ error: "Cannot delete the admin user" }, { status: 400 });
  }

  const users = await loadUsers();
  if (!users[username]) {
    return NextResponse.json({ error: `User '${username}' not found` }, { status: 404 });
  }

  delete users[username];
  await saveUsers(users);
  await deleteImsSessionFromDb(username);

  return NextResponse.json({ success: true, message: `User '${username}' deleted successfully` });
}
