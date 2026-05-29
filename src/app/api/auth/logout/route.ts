import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { deleteImsSessionFromDb } from "@/lib/ims";

export async function POST() {
  const session = await getSession();
  const username = session.user;
  if (username) {
    await deleteImsSessionFromDb(username);
  }
  session.destroy();
  return NextResponse.json({ success: true });
}
