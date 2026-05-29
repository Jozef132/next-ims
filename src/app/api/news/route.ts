import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { loadNews, saveNews, NewsItem } from "@/lib/mongodb";
import { v4 as uuidv4 } from "uuid";

export async function GET() {
  const session = await getSession();
  if (!session.user) return NextResponse.json([], { status: 401 });

  const currentUser = session.user;
  const isAdmin = session.role === "admin";
  const rawNews = await loadNews();
  const now = new Date();

  const newsToSave: NewsItem[] = [];
  const newsToSend: NewsItem[] = [];
  let hasChanges = false;

  for (const item of rawNews) {
    let expiresAt: Date;
    try {
      expiresAt = new Date(item.expires_at);
    } catch {
      expiresAt = new Date("2099-01-01");
    }

    if (now > expiresAt) {
      hasChanges = true;
      continue;
    }

    newsToSave.push(item);
    const targets = item.target_leaders ?? ["ALL"];
    if (isAdmin || targets.includes("ALL") || targets.includes(currentUser)) {
      newsToSend.push(item);
    }
  }

  if (hasChanges) await saveNews(newsToSave);
  return NextResponse.json(newsToSend);
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await req.json();
  const title = data.title ?? "";
  const body = data.body ?? "";
  const targets: string[] = data.target_leaders ?? ["ALL"];
  const expireDays = parseInt(data.expire_days ?? "3");

  if (!title || !body) {
    return NextResponse.json({ error: "Title and body required" }, { status: 400 });
  }

  const expiresAt = new Date(Date.now() + expireDays * 86400000);
  const item: NewsItem = {
    id: uuidv4(),
    title,
    body,
    date: new Date().toISOString(),
    target_leaders: targets,
    expires_at: expiresAt.toISOString(),
  };

  const news = await loadNews();
  news.unshift(item);
  await saveNews(news);
  return NextResponse.json({ success: true });
}
