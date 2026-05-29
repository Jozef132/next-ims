import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthContext } from "@/lib/api-auth";
import { imsRequest, BASE_URL } from "@/lib/ims";

function extractId(val: string): string {
  const m = val.match(/value=['"]?([^'">\s]+)['"]?/i);
  if (m) return m[1].trim();
  if (val.includes("<") && val.includes(">")) {
    const m2 = val.match(/(\d+)/);
    if (m2) return m2[1];
  }
  return val.trim();
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (!isAuthContext(auth)) return auth;

  const data = await req.json();
  const rawNumberIds: string[] = data.number_ids ?? [];
  const frange = data.frange ?? "";
  const fclient = data.fclient ?? "";
  const rawClient = data.client ?? "";
  const payterm = data.payterm ?? "1";
  const payout = data.payout ?? "0";

  const numberIds = rawNumberIds.map(extractId);
  const client = extractId(rawClient);

  if (!numberIds.length || !numberIds.some(Boolean)) {
    return NextResponse.json({ error: "No valid number IDs provided" }, { status: 400 });
  }

  try {
    // Step 1: assignallsmsnumber
    const formData1: Array<[string, string]> = [
      ...numberIds.map((nid): [string, string] => ["cbarr[]", nid]),
      ["frange", frange],
      ["fclient", fclient],
    ];
    const bodyStr1 = formData1.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");

    const r1 = await imsRequest(auth.username, {
      url: `${BASE_URL}/agent/res/assignallsmsnumber.php`,
      method: "POST",
      body: bodyStr1,
      extraHeaders: {
        Referer: `${BASE_URL}/agent/MySMSNumbers`,
        "X-Requested-With": "XMLHttpRequest",
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    // Step 2: allocateall
    const formData2: Array<[string, string]> = [
      ["action", "allocateall"],
      ["cbarr", numberIds.join(",")],
      ["frange", frange],
      ["fclient", fclient],
      ["client", client],
      ["payterm", payterm],
      ["payout", payout],
    ];
    const bodyStr2 = formData2.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");

    const r2 = await imsRequest(auth.username, {
      url: `${BASE_URL}/agent/MySMSNumbers`,
      method: "POST",
      body: bodyStr2,
      redirect: "manual",
      extraHeaders: {
        Referer: `${BASE_URL}/agent/MySMSNumbers`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    return NextResponse.json({
      success: true,
      step1_status: r1.status,
      step2_status: r2.status,
      message: "Numbers allocated successfully",
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
