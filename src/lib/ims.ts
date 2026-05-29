// IMS session management — ported from Python app.py
// Handles login, captcha solving, cookie storage in MongoDB

import * as cheerio from "cheerio";
import { getDb } from "./mongodb";

const BASE_URL = "https://imssms.org";
const IMS_USERNAME = "jooo132";
const IMS_PASSWORD = "Yy01002233455#";

export interface ImsSessionData {
  cookies: string; // serialized as "key=val; key2=val2"
  sesskey: string;
  createdAt: number;
}

// ── Cookie serialization helpers ──────────────────────────────────────────────

function parseCookieHeader(setCookieHeaders: string[]): Record<string, string> {
  const jar: Record<string, string> = {};
  for (const h of setCookieHeaders) {
    const part = h.split(";")[0].trim();
    const eq = part.indexOf("=");
    if (eq > 0) {
      jar[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
    }
  }
  return jar;
}

function mergeCookies(
  existing: Record<string, string>,
  newCookies: Record<string, string>
): Record<string, string> {
  return { ...existing, ...newCookies };
}

function serializeCookies(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

function deserializeCookies(str: string): Record<string, string> {
  const jar: Record<string, string> = {};
  if (!str) return jar;
  for (const part of str.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      jar[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
    }
  }
  return jar;
}

// ── Core fetch with cookie jar ─────────────────────────────────────────────

async function imsFetch(
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | URLSearchParams;
    redirect?: RequestRedirect;
    cookies: Record<string, string>;
  }
): Promise<{ response: Response; text: string; newCookies: Record<string, string> }> {
  const { cookies, ...rest } = options;
  const response = await fetch(url, {
    ...rest,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      "Accept-Language": "en-EG,en;q=0.9",
      Cookie: serializeCookies(cookies),
      ...rest.headers,
    },
  });

  const setCookieHeaders = response.headers.getSetCookie?.() ?? [];
  const newCookies = mergeCookies(cookies, parseCookieHeader(setCookieHeaders));
  const text = await response.text();
  return { response, text, newCookies };
}

// ── Captcha solver ────────────────────────────────────────────────────────────

function solveCaptcha(html: string): {
  answer: number | null;
  etkk: string;
} {
  const $ = cheerio.load(html);
  const text = $.text();
  const match = text.match(/What is\s*(\d+)\s*([+\-*])\s*(\d+)/i);
  if (!match) return { answer: null, etkk: "" };

  const a = parseInt(match[1]);
  const op = match[2];
  const b = parseInt(match[3]);
  let answer = 0;
  if (op === "+") answer = a + b;
  else if (op === "-") answer = a - b;
  else if (op === "*") answer = a * b;

  const etkk = $('input[name="etkk"]').val() as string ?? "";
  return { answer, etkk };
}

// ── Create IMS session ────────────────────────────────────────────────────────

export async function createImsSession(): Promise<ImsSessionData | null> {
  let jar: Record<string, string> = {};

  // 1. Get login page + captcha
  const loginRes = await imsFetch(`${BASE_URL}/login`, {
    method: "GET",
    cookies: jar,
  });
  jar = loginRes.newCookies;

  const { answer, etkk } = solveCaptcha(loginRes.text);
  if (answer === null) {
    console.error("[IMS] Captcha not found on login page");
    return null;
  }

  // 2. POST login
  const params = new URLSearchParams({
    etkk,
    username: IMS_USERNAME,
    password: IMS_PASSWORD,
    capt: String(answer),
  });

  const signinRes = await imsFetch(`${BASE_URL}/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
    redirect: "manual",
    cookies: jar,
  });
  jar = signinRes.newCookies;

  const location = signinRes.response.headers.get("location") ?? "";
  if (signinRes.response.status !== 302 || !location.toLowerCase().includes("agent/")) {
    console.error("[IMS] Login failed, status:", signinRes.response.status);
    return null;
  }

  // 3. Warm up
  await imsFetch(`${BASE_URL}/agent/MySMSNumbers`, { cookies: jar });
  await imsFetch(`${BASE_URL}/agent/Clients`, { cookies: jar });

  // 4. Get sesskey from CDR page
  const cdrRes = await imsFetch(`${BASE_URL}/agent/SMSCDRReports`, { cookies: jar });
  jar = cdrRes.newCookies;

  let sesskey = "";
  const skMatch =
    cdrRes.text.match(/sesskey[=:\s]+["']?([A-Za-z0-9+/=]+)["']?/i) ||
    cdrRes.text.match(/[&?]sesskey=([^&"'\s]+)/i);
  if (skMatch) sesskey = skMatch[1];

  return {
    cookies: serializeCookies(jar),
    sesskey,
    createdAt: Date.now(),
  };
}

// ── Refresh session from MongoDB ──────────────────────────────────────────────

export async function getImsSessionFromDb(
  username: string
): Promise<ImsSessionData | null> {
  const db = await getDb();
  const doc = await db
    .collection("ims_sessions")
    .findOne({ _id: username as any });
  if (!doc) return null;
  return {
    cookies: doc.cookies,
    sesskey: doc.sesskey,
    createdAt: doc.createdAt,
  };
}

export async function saveImsSessionToDb(
  username: string,
  data: ImsSessionData
): Promise<void> {
  const db = await getDb();
  await db
    .collection("ims_sessions")
    .updateOne(
      { _id: username as any },
      { $set: { ...data } },
      { upsert: true }
    );
}

export async function deleteImsSessionFromDb(username: string): Promise<void> {
  const db = await getDb();
  await db.collection("ims_sessions").deleteOne({ _id: username as any });
}

// ── Make authenticated IMS request ────────────────────────────────────────────

export interface ImsRequestOptions {
  url: string;
  method?: string;
  searchParams?: Record<string, string>;
  body?: string | URLSearchParams | Array<[string, string]>;
  extraHeaders?: Record<string, string>;
  redirect?: RequestRedirect;
}

export async function imsRequest(
  username: string,
  opts: ImsRequestOptions
): Promise<{ data: any; text: string; status: number; newCookies?: string }> {
  let sessionData = await getImsSessionFromDb(username);
  if (!sessionData) {
    sessionData = await createImsSession();
    if (!sessionData) throw new Error("IMS_SESSION_EXPIRED");
    await saveImsSessionToDb(username, sessionData);
  }

  const makeReq = async (sd: ImsSessionData) => {
    const jar = deserializeCookies(sd.cookies);
    let url = opts.url;
    if (opts.searchParams) {
      const sp = new URLSearchParams(opts.searchParams);
      url += "?" + sp.toString();
    }

    let body: string | undefined;
    let contentType: string | undefined;
    if (opts.body) {
      if (Array.isArray(opts.body)) {
        const sp = new URLSearchParams(opts.body);
        body = sp.toString();
        contentType = "application/x-www-form-urlencoded";
      } else if (opts.body instanceof URLSearchParams) {
        body = opts.body.toString();
        contentType = "application/x-www-form-urlencoded";
      } else {
        body = opts.body;
      }
    }

    const res = await imsFetch(url, {
      method: opts.method ?? "GET",
      headers: {
        ...(contentType ? { "Content-Type": contentType } : {}),
        ...opts.extraHeaders,
      },
      body: body as any,
      redirect: opts.redirect ?? "follow",
      cookies: jar,
    });

    // Update cookies
    const newCookiesStr = serializeCookies(res.newCookies);
    if (newCookiesStr !== sd.cookies) {
      await saveImsSessionToDb(username, { ...sd, cookies: newCookiesStr });
    }

    return { text: res.text, status: res.response.status, newCookies: newCookiesStr };
  };

  const result = await makeReq(sessionData);

  // Check session expiry
  if (
    result.text.includes("<form") &&
    result.text.toLowerCase().slice(0, 500).includes("login")
  ) {
    // Refresh session
    const newSession = await createImsSession();
    if (!newSession) throw new Error("IMS_SESSION_EXPIRED");
    await saveImsSessionToDb(username, newSession);
    const retryResult = await makeReq(newSession);

    let data: any = null;
    try {
      data = JSON.parse(retryResult.text);
    } catch {
      data = null;
    }
    return { data, text: retryResult.text, status: retryResult.status };
  }

  let data: any = null;
  try {
    data = JSON.parse(result.text);
  } catch {
    data = null;
  }
  return { data, text: result.text, status: result.status, newCookies: result.newCookies };
}

// ── Helper: strip HTML tags ───────────────────────────────────────────────────

export function stripHtml(html: string): string {
  if (!html) return "";
  return html.replace(/<[^>]+>/g, "").trim();
}

export function isUnallocated(val: string): boolean {
  if (!val) return true;
  const cleaned = val.trim();
  if (!cleaned) return true;
  if (["—", "-", "–", "N/A", "n/a", "None", "none", "&nbsp;", "\u00a0"].includes(cleaned))
    return true;
  return false;
}

// ── Get leader's client identifiers ──────────────────────────────────────────

export async function getLeaderClientIdentifiers(
  username: string,
  fixedName: string
): Promise<Set<string>> {
  const params: Record<string, string> = {
    sEcho: "1", iColumns: "8", sColumns: ",,,,,,,",
    iDisplayStart: "0", iDisplayLength: "500",
    mDataProp_0: "0", mDataProp_1: "1", mDataProp_2: "2",
    mDataProp_3: "3", mDataProp_4: "4", mDataProp_5: "5",
    mDataProp_6: "6", mDataProp_7: "7",
    sSearch: "", bRegex: "false",
    iSortCol_0: "0", sSortDir_0: "asc", iSortingCols: "1", _: "1",
  };

  const result = await imsRequest(username, {
    url: `${BASE_URL}/agent/res/data_clients.php`,
    searchParams: params,
    extraHeaders: { "X-Requested-With": "XMLHttpRequest" },
  });

  const identifiers = new Set<string>();
  if (!result.data?.aaData) return identifiers;

  for (const row of result.data.aaData) {
    const clientName = stripHtml(row[2] ?? "");
    if (clientName.toLowerCase() === fixedName.toLowerCase()) {
      const clientUsername = stripHtml(row[1] ?? "");
      if (clientUsername) identifiers.add(clientUsername.toLowerCase());
      if (clientName) identifiers.add(clientName.toLowerCase());
    }
  }
  return identifiers;
}

export { BASE_URL };
