import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { loadNews, saveNews } from "@/lib/mongodb";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const news = await loadNews();
  const filtered = news.filter((n) => n.id !== id);
  await saveNews(filtered);
  return NextResponse.json({ success: true });
}
