import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getDb, loadUsers } from "@/lib/mongodb";

async function checkPermission() {
  const session = await getSession();
  if (!session.user) return false;
  if (session.role === "admin") return true;
  const users = await loadUsers();
  return Boolean((users[session.user] ?? {}).test_sources);
}

export async function GET(req: NextRequest) {
  if (!(await checkPermission())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const platform = req.nextUrl.searchParams.get("platform") ?? "sniper";
  const db = await getDb();
  const doc = await db.collection("test_sources").findOne({ _id: `cache_${platform}` as any });
  const cache = doc?.data ?? {};
  const results = Object.values(cache).sort((a: any, b: any) => b.timestamp.localeCompare(a.timestamp));
  return NextResponse.json({ results, count: results.length });
}
