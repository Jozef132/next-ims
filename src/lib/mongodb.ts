import { MongoClient, Db } from "mongodb";

const MONGO_URI = process.env.MONGO_URI!;

let client: MongoClient;
let db: Db;

export async function getDb(): Promise<Db> {
  if (db) return db;
  if (!client) {
    client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
  }
  try {
    db = client.db(); // use default db from URI
  } catch {
    db = client.db("ims_dashboard");
  }
  return db;
}

export interface UserData {
  password: string;
  role: string;
  fixed_name: string;
  daily_sources?: boolean;
  test_sources?: boolean;
  whatsapp_enabled?: boolean;
}

const CORRECT_DEFAULT: Record<string, UserData> = {
  Jozef132: {
    password: "Yy01002233455#",
    role: "admin",
    fixed_name: "",
  },
};

export async function loadUsers(): Promise<Record<string, UserData>> {
  const db = await getDb();
  const doc = await db.collection("users").findOne({ _id: "users_data" as any });
  if (doc && doc.data) {
    const data = doc.data as Record<string, UserData>;
    // Migration check
    if (
      Object.keys(data).length === 1 &&
      data["admin"]?.role === "Yy01002233455#"
    ) {
      await saveUsers(CORRECT_DEFAULT);
      return CORRECT_DEFAULT;
    }
    return data;
  }
  await saveUsers(CORRECT_DEFAULT);
  return CORRECT_DEFAULT;
}

export async function saveUsers(users: Record<string, UserData>): Promise<void> {
  const db = await getDb();
  await db
    .collection("users")
    .updateOne(
      { _id: "users_data" as any },
      { $set: { data: users } },
      { upsert: true }
    );
}

export interface NewsItem {
  id: string;
  title: string;
  body: string;
  date: string;
  target_leaders: string[];
  expires_at: string;
}

export async function loadNews(): Promise<NewsItem[]> {
  const db = await getDb();
  const doc = await db.collection("news").findOne({ _id: "news_data" as any });
  return doc?.data ?? [];
}

export async function saveNews(news: NewsItem[]): Promise<void> {
  const db = await getDb();
  await db
    .collection("news")
    .updateOne(
      { _id: "news_data" as any },
      { $set: { data: news } },
      { upsert: true }
    );
}
