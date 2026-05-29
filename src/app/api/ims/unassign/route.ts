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
  const numberIds = rawNumberIds.map(extractId);

  if (!numberIds.length || !numberIds.some(Boolean)) {
    return NextResponse.json({ error: "No valid number IDs provided" }, { status: 400 });
  }

  try {
    const formData: Array<[string, string]> = [
      ...numberIds.map((nid): [string, string] => ["cbarr[]", nid]),
      ["frange", frange],
      ["fclient", fclient],
    ];
    const bodyStr = formData.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");

    const result = await imsRequest(auth.username, {
      url: `${BASE_URL}/agent/res/unassignallsmsnumbers.php`,
      method: "POST",
      body: bodyStr,
      extraHeaders: {
        Referer: `${BASE_URL}/agent/MySMSNumbers`,
        "X-Requested-With": "XMLHttpRequest",
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    return NextResponse.json({
      success: true,
      status: result.status,
      message: "Numbers unassigned successfully",
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
