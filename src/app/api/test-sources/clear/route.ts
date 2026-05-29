import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getDb } from "@/lib/mongodb";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (session.role !== "admin") return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const data = await req.json();
  const platform = data.platform ?? "sniper";
  const db = await getDb();
  await db.collection("test_sources").deleteOne({ _id: `cache_${platform}` as any });
  return NextResponse.json({ success: true });
}
