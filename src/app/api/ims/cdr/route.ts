import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthContext } from "@/lib/api-auth";
import { imsRequest, getLeaderClientIdentifiers, stripHtml, isUnallocated, BASE_URL, getImsSessionFromDb } from "@/lib/ims";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (!isAuthContext(auth)) return auth;

  const sp = req.nextUrl.searchParams;
  const requestedStart = parseInt(sp.get("iDisplayStart") ?? "0");
  const requestedLength = parseInt(sp.get("iDisplayLength") ?? "25");

  const isLeader = auth.role === "leader" && auth.fixedName;
  const imsStart = isLeader ? "0" : String(requestedStart);
  const imsLength = isLeader ? "100000" : String(requestedLength);

  const sessionData = await getImsSessionFromDb(auth.username);
  const sesskey = sessionData?.sesskey ?? "";

  const params: Record<string, string> = {
    fdate1: sp.get("fdate1") ?? "",
    fdate2: sp.get("fdate2") ?? "",
    frange: sp.get("frange") ?? "",
    fclient: sp.get("fclient") ?? "",
    fnum: sp.get("fnum") ?? "",
    fcli: sp.get("fcli") ?? "",
    fgdate: "", fgmonth: "", fgrange: "", fgclient: "", fgnumber: "", fgcli: "", fg: "0",
    sesskey,
    sEcho: sp.get("sEcho") ?? "1",
    iColumns: "9", sColumns: ",,,,,,,,",
    iDisplayStart: imsStart, iDisplayLength: imsLength,
    mDataProp_0: "0", sSearch_0: "", bRegex_0: "false", bSearchable_0: "true", bSortable_0: "true",
    mDataProp_1: "1", sSearch_1: "", bRegex_1: "false", bSearchable_1: "true", bSortable_1: "true",
    mDataProp_2: "2", sSearch_2: "", bRegex_2: "false", bSearchable_2: "true", bSortable_2: "true",
    mDataProp_3: "3", sSearch_3: "", bRegex_3: "false", bSearchable_3: "true", bSortable_3: "true",
    mDataProp_4: "4", sSearch_4: "", bRegex_4: "false", bSearchable_4: "true", bSortable_4: "true",
    mDataProp_5: "5", sSearch_5: "", bRegex_5: "false", bSearchable_5: "true", bSortable_5: "true",
    mDataProp_6: "6", sSearch_6: "", bRegex_6: "false", bSearchable_6: "true", bSortable_6: "true",
    mDataProp_7: "7", sSearch_7: "", bRegex_7: "false", bSearchable_7: "true", bSortable_7: "true",
    mDataProp_8: "8", sSearch_8: "", bRegex_8: "false", bSearchable_8: "true", bSortable_8: "false",
    sSearch: "", bRegex: "false",
    iSortCol_0: sp.get("iSortCol_0") ?? "0",
    sSortDir_0: sp.get("sSortDir_0") ?? "desc",
    iSortingCols: "1",
    _: sp.get("_") ?? "",
  };

  try {
    const result = await imsRequest(auth.username, {
      url: `${BASE_URL}/agent/res/data_smscdr.php`,
      searchParams: params,
      extraHeaders: {
        Referer: `${BASE_URL}/agent/SMSCDRReports`,
        "X-Requested-With": "XMLHttpRequest",
        Accept: "application/json, text/javascript, */*; q=0.01",
      },
    });

    if (!result.data) return NextResponse.json({ error: "IMS error" }, { status: 500 });
    const data = result.data;

    if (isLeader) {
      const allowedIds = await getLeaderClientIdentifiers(auth.username, auth.fixedName);
      const rows: any[] = data.aaData ?? [];
      const filtered = rows.filter((row) => {
        const clientVal = stripHtml(row[4] ?? "");
        return isUnallocated(clientVal) || allowedIds.has(clientVal.toLowerCase());
      });
      data.iTotalRecords = filtered.length;
      data.iTotalDisplayRecords = filtered.length;
      data.aaData = filtered.slice(requestedStart, requestedStart + requestedLength);
    }

    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
