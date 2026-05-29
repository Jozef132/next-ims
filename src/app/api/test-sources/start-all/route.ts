import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getDb } from "@/lib/mongodb";
import { loadUsers } from "@/lib/mongodb";

const TEST_PLATFORMS: Record<string, { url: string; user: string; pass: string; name: string }> = {
  fly:    { url: "http://193.70.33.154/ints",   user: "test123",  pass: "test123",   name: "Fly SMS" },
  sniper: { url: "http://135.125.222.224/ints",  user: "test123",  pass: "faST23@!",  name: "Sniper SMS" },
  msi:    { url: "http://145.239.130.45/ints",   user: "msitest",  pass: "msitest",   name: "MSI SMS" },
  lamix:  { url: "http://51.210.208.26/ints",    user: "test123",  pass: "test123",   name: "Lamix SMS" },
};

const STATE_ID = "ts_job_state";

async function getState() {
  const db = await getDb();
  const doc = await db.collection("ts_job_state").findOne({ _id: STATE_ID as any });
  if (doc) { const { _id, ...rest } = doc; return rest; }
  return { running: false, platform: null, progress: [], results: [], error: null, started_at: null, finished_at: null, new_count: 0, skipped_count: 0 };
}

async function setState(updates: Record<string, any>) {
  const db = await getDb();
  await db.collection("ts_job_state").updateOne({ _id: STATE_ID as any }, { $set: { ...updates, last_update: new Date().toISOString() } }, { upsert: true });
}

async function appendLog(msg: string) {
  const db = await getDb();
  const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
  await db.collection("ts_job_state").updateOne(
    { _id: STATE_ID as any },
    { $push: { progress: { $each: [line], $slice: -500 } as any }, $set: { last_update: new Date().toISOString() } },
    { upsert: true }
  );
}

function solveCaptcha(html: string): { answer: number | null } {
  const match = html.match(/What is\s*(\d+)\s*([+\-*])\s*(\d+)/i);
  if (!match) return { answer: null };
  const a = parseInt(match[1]), op = match[2], b = parseInt(match[3]);
  return { answer: op === '+' ? a + b : op === '-' ? a - b : a * b };
}

async function tsLogin(platformKey: string): Promise<string> {
  const plat = TEST_PLATFORMS[platformKey];
  const loginPage = await fetch(`${plat.url}/login`);
  const loginHtml = await loginPage.text();
  const cookies = loginPage.headers.getSetCookie?.()?.map(c => c.split(';')[0]).join('; ') ?? '';
  const { answer } = solveCaptcha(loginHtml);
  if (answer === null) throw new Error(`Captcha not found on ${plat.name}`);

  const resp = await fetch(`${plat.url}/signin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookies },
    body: new URLSearchParams({ username: plat.user, password: plat.pass, capt: String(answer) }),
    redirect: 'manual',
  });
  if (resp.status !== 302 || !resp.headers.get('location')?.toLowerCase().includes('test/')) {
    throw new Error(`Login failed on ${plat.name}`);
  }
  const allCookies = [cookies, ...(resp.headers.getSetCookie?.()?.map(c => c.split(';')[0]) ?? [])].join('; ');
  return allCookies;
}

async function tsFetchData(cookies: string, platformKey: string, searchTerm = '', displayLength = 300, useFcli = true) {
  const plat = TEST_PLATFORMS[platformKey];
  const now = new Date();
  const refDate = now.getHours() < 2 ? new Date(now.getTime() - 86400000) : now;
  const pad = (n: number) => n.toString().padStart(2, '0');
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const fdate1 = `${fmt(refDate)} 02:00:00`;
  const next = new Date(refDate.getTime() + 86400000);
  const fdate2 = `${fmt(next)} 01:59:59`;

  const params = new URLSearchParams({
    fdate1, fdate2, frange: '', fnum: '',
    fcli: useFcli ? searchTerm : '', fgdate: '', fgmonth: '', fgrange: '', fgnumber: '', fgcli: '', fg: '0',
    sEcho: String(Date.now()), iColumns: '5', sColumns: ',,,,',
    iDisplayStart: '0', iDisplayLength: String(displayLength),
    sSearch: useFcli ? '' : searchTerm, bRegex: 'false',
    iSortCol_0: '0', sSortDir_0: 'desc', iSortingCols: '1', _: String(Date.now()),
  });
  for (let i = 0; i < 5; i++) {
    params.set(`mDataProp_${i}`, String(i));
    params.set(`sSearch_${i}`, '');
    params.set(`bRegex_${i}`, 'false');
    params.set(`bSearchable_${i}`, 'true');
    params.set(`bSortable_${i}`, 'true');
  }

  const resp = await fetch(`${plat.url}/test/res/data_testsmscdr.php?${params}`, {
    headers: { Cookie: cookies, 'X-Requested-With': 'XMLHttpRequest', Referer: `${plat.url}/test/TestSMSCDRStats` },
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) return { aaData: [] };
  const data = await resp.json();
  return data;
}

async function processPlatform(platformKey: string) {
  const plat = TEST_PLATFORMS[platformKey];
  const db = await getDb();

  await appendLog(`🔐 Logging into ${plat.name}…`);
  const cookies = await tsLogin(platformKey);
  await appendLog('✅ Login successful');

  // Load cache
  const cacheDoc = await db.collection('test_sources').findOne({ _id: `cache_${platformKey}` as any });
  const cache: Record<string, any> = cacheDoc?.data ?? {};
  await appendLog(`📦 Cache loaded — ${Object.keys(cache).length} CLI(s) known`);

  // Fetch masked CLIs
  await appendLog("🔍 Fetching today's masked CLIs\u2026");
  const allData = await tsFetchData(cookies, platformKey, '', 1000);
  const maskedClis = new Set<string>();
  for (const row of allData.aaData ?? []) {
    const cli = String(row[3] ?? '').trim();
    if (cli && cli.toUpperCase().includes('X')) maskedClis.add(cli);
  }
  await appendLog(`📋 Found ${maskedClis.size} masked CLI(s)`);

  const newClis = [...maskedClis].filter(m => !cache[m]);
  const skipped = maskedClis.size - newClis.length;
  await setState({ skipped_count: skipped });
  await appendLog(`⏭️ Skipping ${skipped} known, processing ${newClis.length} new`);

  let newCount = 0;
  for (let idx = 0; idx < newClis.length; idx++) {
    const masked = newClis[idx];
    await appendLog(`🔑 [${idx+1}/${newClis.length}] Brute-forcing: ${masked}`);

    // Simple brute force
    const xPositions = [...masked].map((c, i) => c.toUpperCase() === 'X' ? i : -1).filter(i => i >= 0);
    let found = false;
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789-.';
    let current = masked.replace(/X/gi, '');
    
    // Simplified: try prefix search
    for (const char of chars) {
      const test = masked.replace(/X/gi, char);
      const testData = await tsFetchData(cookies, platformKey, test, 40, true);
      const realRows = (testData.aaData ?? []).filter((r: any) => String(r[0]).length > 15);
      if (realRows.length > 0) {
        cache[masked] = { cli: test, masked, record_count: realRows.length, timestamp: new Date().toISOString(), data: realRows };
        await appendLog(`🎉 Recovered: ${masked} → ${test} (${realRows.length} records)`);
        newCount++;
        found = true;
        break;
      }
      await new Promise(r => setTimeout(r, 80));
    }
    if (!found) {
      cache[masked] = { cli: masked, masked, record_count: 0, timestamp: new Date().toISOString(), data: [] };
      await appendLog(`❌ Could not recover: ${masked}`);
    }

    // Save cache after each CLI
    await db.collection('test_sources').updateOne({ _id: `cache_${platformKey}` as any }, { $set: { data: cache } }, { upsert: true });
    const results = Object.values(cache).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    await setState({ results, new_count: newCount });
  }

  const results = Object.values(cache).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  await setState({ results, new_count: newCount });
  await appendLog(`✅ Done! ${newCount} new CLI(s), ${skipped} skipped.`);
}

async function checkPermission() {
  const session = await getSession();
  if (!session.user) return false;
  if (session.role === 'admin') return true;
  const users = await loadUsers();
  return Boolean((users[session.user] ?? {}).test_sources);
}

export async function POST() {
  if (!(await checkPermission())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const state = await getState();
  if (state.running) return NextResponse.json({ error: "Already running", running: true }, { status: 409 });

  await setState({ running: true, platform: null, progress: [], error: null, started_at: new Date().toISOString(), finished_at: null, new_count: 0, skipped_count: 0 });

  // Run async (don't await — Vercel will time out but state persists in MongoDB)
  (async () => {
    try {
      for (const key of Object.keys(TEST_PLATFORMS)) {
        await setState({ platform: key });
        await processPlatform(key);
        await setState({ finished_at: new Date().toISOString() });
        await new Promise(r => setTimeout(r, 2000));
      }
    } catch (e: any) {
      await setState({ error: e.message });
    } finally {
      await setState({ running: false, platform: null, finished_at: new Date().toISOString() });
    }
  })();

  return NextResponse.json({ success: true, message: "Job started" });
}
