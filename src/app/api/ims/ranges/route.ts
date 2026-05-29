import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthContext } from "@/lib/api-auth";
import { imsRequest, BASE_URL } from "@/lib/ims";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (!isAuthContext(auth)) return auth;

  const sp = req.nextUrl.searchParams;

  // If "all" parameter is present, fetch the full range names from data_smsranges.php
  if (sp.get("all") === "true") {
    const params: Record<string, string> = {
      sEcho: "1",
      iColumns: "10",
      sColumns: ",,,,,,,,,",
      iDisplayStart: "0",
      iDisplayLength: "3000",
      sSearch: "",
      bRegex: "false",
      iSortCol_0: "0",
      sSortDir_0: "asc",
      iSortingCols: "1",
    };
    for (let i = 0; i < 10; i++) {
      params[`mDataProp_${i}`] = String(i);
      params[`sSearch_${i}`] = "";
      params[`bRegex_${i}`] = "false";
      params[`bSearchable_${i}`] = "true";
      params[`bSortable_${i}`] = i === 9 ? "false" : "true";
    }

    try {
      const result = await imsRequest(auth.username, {
        url: `${BASE_URL}/agent/res/data_smsranges.php`,
        searchParams: params,
        extraHeaders: {
          Referer: `${BASE_URL}/agent/MySMSNumbers`,
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/javascript, */*; q=0.01",
        },
      });

      if (result.data && result.data.aaData) {
        const rangeNames = result.data.aaData.map((item: any) => item[0]).filter(Boolean);
        return NextResponse.json({ success: true, ranges: rangeNames });
      }
      return NextResponse.json({ success: false, ranges: [], error: "No data returned from IMS" });
    } catch (e: any) {
      return NextResponse.json({ success: false, ranges: [], error: e.message }, { status: 500 });
    }
  }

  // Otherwise, default to autocomplete behavior
  const params: Record<string, string> = {
    max: sp.get("max") ?? "25",
    page: sp.get("page") ?? "1",
  };

  try {
    const result = await imsRequest(auth.username, {
      url: `${BASE_URL}/agent/res/aj_smsranges.php`,
      searchParams: params,
      extraHeaders: {
        Referer: `${BASE_URL}/agent/MySMSNumbers`,
        "X-Requested-With": "XMLHttpRequest",
        Accept: "application/json, text/javascript, */*; q=0.01",
      },
    });

    return NextResponse.json(result.data ?? { rows: [], total: 0 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
