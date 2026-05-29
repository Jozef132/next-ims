import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { loadUsers } from "@/lib/mongodb";
import * as cheerio from "cheerio";

const DS_USERNAME = "jooo132";
const DS_PASSWORD = "Yy01018181543#";
const DS_BASE_URL = "https://zivastats.com";

// Simple in-memory session cache (resets on cold start, fine for Vercel)
let dsSession: any = null;

async function createDsSession() {
  const resp = await fetch(`${DS_BASE_URL}/user-management/auth/login`);
  const html = await resp.text();
  const $ = cheerio.load(html);
  const csrf = $('meta[name="csrf-token"]').attr('content') || $('input[name="_csrf-frontend"]').val() as string || '';
  if (!csrf) throw new Error("CSRF token not found");

  const cookies = resp.headers.getSetCookie?.()?.map(c => c.split(';')[0]).join('; ') ?? '';

  const loginResp = await fetch(`${DS_BASE_URL}/user-management/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Referer': `${DS_BASE_URL}/user-management/auth/login`,
      'Cookie': cookies,
    },
    body: new URLSearchParams({
      '_csrf-frontend': csrf,
      'LoginForm[username]': DS_USERNAME,
      'LoginForm[password]': DS_PASSWORD,
      'LoginForm[rememberMe]': '0',
    }).toString(),
    redirect: 'manual',
  });

  const newCookies = [cookies, ...(loginResp.headers.getSetCookie?.()?.map(c => c.split(';')[0]) ?? [])].join('; ');
  if (loginResp.status >= 400) throw new Error("DS login failed");

  dsSession = { cookies: newCookies };
  return dsSession;
}

async function getDsSession(force = false) {
  if (force || !dsSession) return createDsSession();
  return dsSession;
}

async function fetchUnallocated(session: any, params: Record<string, string>) {
  // First get csrf token
  const pageResp = await fetch(`${DS_BASE_URL}/sms-records/unallocated?per-page=1`, {
    headers: { Cookie: session.cookies },
  });
  const pageHtml = await pageResp.text();
  if (pageResp.url.includes('/auth/login')) {
    session = await createDsSession();
  }
  const $ = cheerio.load(pageHtml);
  const xCsrf = $('meta[name="csrf-token"]').attr('content') ?? '';

  const sp = new URLSearchParams({ ...params, '_pjax': '#cdrs-pjax-pjax' });
  const resp = await fetch(`${DS_BASE_URL}/sms-records/unallocated?${sp}`, {
    headers: {
      Cookie: session.cookies,
      'X-CSRF-Token': xCsrf,
      'X-PJAX': 'true',
      'X-Requested-With': 'XMLHttpRequest',
      Referer: `${DS_BASE_URL}/sms-records/unallocated`,
    },
  });
  return resp.text();
}

function parseRecords(html: string) {
  const $ = cheerio.load(html);
  const table = $('table');
  if (!table.length) return { records: [], headers: [] };
  const headers = table.find('th').map((_, el) => $(el).text().trim()).get();
  const records: any[] = [];
  table.find('tbody tr').each((_, tr) => {
    const cells = $(tr).find('td').map((_, td) => $(td).text().trim()).get();
    if (cells.length) records.push(Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ''])));
  });
  return { records, headers };
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const users = await loadUsers();
  const userData = users[session.user] ?? {};
  if (session.role !== 'admin' && !userData.daily_sources) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const params: Record<string, string> = {
    'per-page': sp.get('per_page') ?? '1000',
    'PartitionSmsInboundAllocationSearch[source_addr]': sp.get('source') ?? '',
    'PartitionSmsInboundAllocationSearch[destination_addr]': sp.get('dest') ?? '',
    'PartitionSmsInboundAllocationSearch[smpp_status]': sp.get('status') ?? '',
    'PartitionSmsInboundAllocationSearch[short_message]': sp.get('msg') ?? '',
    'page': sp.get('page') ?? '1',
  };

  try {
    let sess = await getDsSession();
    const html = await fetchUnallocated(sess, params);
    const { records, headers } = parseRecords(html);
    return NextResponse.json({ records, total: records.length, headers });
  } catch (e: any) {
    dsSession = null;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
