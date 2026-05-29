import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { loadUsers } from "@/lib/mongodb";

export async function GET() {
  const session = await getSession();
  if (!session.user) {
    return NextResponse.json({ logged_in: false });
  }

  const users = await loadUsers();
  const userData = users[session.user] ?? {};
  const role = session.role ?? "leader";

  let dsEnabled = userData.daily_sources ?? false;
  let tsEnabled = userData.test_sources ?? false;
  let waEnabled = userData.whatsapp_enabled ?? false;

  if (role === "admin") {
    dsEnabled = true;
    tsEnabled = true;
    waEnabled = true;
  }

  return NextResponse.json({
    logged_in: true,
    user: session.user,
    role,
    fixed_name: session.fixedName ?? "",
    daily_sources: dsEnabled,
    test_sources: tsEnabled,
    whatsapp_enabled: waEnabled,
  });
}
