import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { loadUsers, saveUsers } from "@/lib/mongodb";
import { createImsSession, saveImsSessionToDb } from "@/lib/ims";

export async function POST(req: NextRequest) {
  const { username, password } = await req.json();
  const users = await loadUsers();
  const userData = users[username];

  if (!userData || userData.password !== password) {
    return NextResponse.json(
      { success: false, message: "Invalid username or password" },
      { status: 401 }
    );
  }

  // Create IMS session
  const imsSession = await createImsSession();
  if (!imsSession) {
    return NextResponse.json(
      { success: false, message: "Local login OK but IMS error: could not connect" },
      { status: 500 }
    );
  }

  await saveImsSessionToDb(username, imsSession);

  const session = await getSession();
  session.user = username;
  session.role = userData.role;
  session.fixedName = userData.fixed_name ?? "";
  await session.save();

  return NextResponse.json({ success: true, message: "Logged in successfully" });
}
