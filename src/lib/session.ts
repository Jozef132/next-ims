import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export interface SessionData {
  user?: string;
  role?: string;
  fixedName?: string;
  imsCookies?: string; // serialized cookie string
  imsSesskey?: string;
}

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET || "ims_dashboard_secret_2024_very_long_key_here",
  cookieName: "ims_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    maxAge: 60 * 60 * 24, // 24 hours
  },
};

export async function getSession(): Promise<IronSession<SessionData>> {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}
