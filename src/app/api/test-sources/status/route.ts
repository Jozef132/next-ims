import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getDb, loadUsers } from "@/lib/mongodb";

const STATE_ID = "ts_job_state";

async function checkPermission() {
  const session = await getSession();
  if (!session.user) return false;
  if (session.role === "admin") return true;
  const users = await loadUsers();
  return Boolean((users[session.user] ?? {}).test_sources);
}

export async function GET() {
  if (!(await checkPermission())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = await getDb();
  const doc = await db.collection("ts_job_state").findOne({ _id: STATE_ID as any });
  const state = doc ? (({ _id, ...rest }) => rest)(doc) : { running: false, progress: [], results: [], new_count: 0, skipped_count: 0 };
  return NextResponse.json(state);
}
