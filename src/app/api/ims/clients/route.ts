import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthContext } from "@/lib/api-auth";
import { imsRequest, getLeaderClientIdentifiers, stripHtml, BASE_URL } from "@/lib/ims";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (!isAuthContext(auth)) return auth;

  const sp = req.nextUrl.searchParams;
  const requestedStart = parseInt(sp.get("iDisplayStart") ?? "0");
  const requestedLength = parseInt(sp.get("iDisplayLength") ?? "25");

  const params: Record<string, string> = {
    sEcho: sp.get("sEcho") ?? "1",
    iColumns: "8", sColumns: ",,,,,,,",
    iDisplayStart: String(requestedStart), iDisplayLength: String(requestedLength),
    mDataProp_0: "0", sSearch_0: "", bRegex_0: "false", bSearchable_0: "true", bSortable_0: "false",
    mDataProp_1: "1", sSearch_1: "", bRegex_1: "false", bSearchable_1: "true", bSortable_1: "true",
    mDataProp_2: "2", sSearch_2: "", bRegex_2: "false", bSearchable_2: "true", bSortable_2: "true",
    mDataProp_3: "3", sSearch_3: "", bRegex_3: "false", bSearchable_3: "true", bSortable_3: "true",
    mDataProp_4: "4", sSearch_4: "", bRegex_4: "false", bSearchable_4: "true", bSortable_4: "true",
    mDataProp_5: "5", sSearch_5: "", bRegex_5: "false", bSearchable_5: "true", bSortable_5: "true",
    mDataProp_6: "6", sSearch_6: "", bRegex_6: "false", bSearchable_6: "true", bSortable_6: "true",
    mDataProp_7: "7", sSearch_7: "", bRegex_7: "false", bSearchable_7: "true", bSortable_7: "false",
    sSearch: sp.get("sSearch") ?? "", bRegex: "false",
    iSortCol_0: sp.get("iSortCol_0") ?? "0",
    sSortDir_0: sp.get("sSortDir_0") ?? "asc",
    iSortingCols: "1",
    _: sp.get("_") ?? "",
  };

  try {
    const result = await imsRequest(auth.username, {
      url: `${BASE_URL}/agent/res/data_clients.php`,
      searchParams: params,
      extraHeaders: { "X-Requested-With": "XMLHttpRequest" },
    });

    if (!result.data) return NextResponse.json({ error: "IMS error" }, { status: 500 });
    const data = result.data;

    // Leader filtering
    if (auth.role === "leader" && auth.fixedName) {
      const rows: any[] = data.aaData ?? [];
      const filtered = rows.filter((row) => {
        const clientName = stripHtml(row[2] ?? "");
        return clientName.toLowerCase() === auth.fixedName.toLowerCase();
      });
      data.aaData = filtered;
      data.iTotalRecords = filtered.length;
      data.iTotalDisplayRecords = filtered.length;
    }

    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (!isAuthContext(auth)) return auth;

  const reqData = await req.json();
  const action = reqData.action;

  const isLeader = auth.role === "leader";

  try {
    if (action === "add") {
      const nameValue = isLeader && auth.fixedName ? auth.fixedName : reqData.name ?? "";
      const formData = new URLSearchParams({
        action: "add",
        username: reqData.username ?? "",
        password: reqData.password ?? "",
        email: reqData.email ?? "",
        skype: reqData.skype ?? "",
        contact: reqData.contact ?? "",
        name: nameValue,
        cname: reqData.cname ?? "",
        address: reqData.address ?? "",
        country: reqData.country ?? "",
      });

      const result = await imsRequest(auth.username, {
        url: `${BASE_URL}/agent/Clients`,
        method: "POST",
        body: formData,
        redirect: "manual",
        extraHeaders: { Referer: `${BASE_URL}/agent/Clients` },
      });

      if (result.status === 200 || result.status === 302) {
        return NextResponse.json({ success: true });
      }
      return NextResponse.json({ error: `Failed with status ${result.status}` }, { status: 400 });
    }

    if (action === "fetch_edit") {
      const clientId = reqData.id;
      if (!clientId) return NextResponse.json({ error: "Missing client ID" }, { status: 400 });

      const result = await imsRequest(auth.username, {
        url: `${BASE_URL}/agent/res/editclient.php`,
        method: "POST",
        body: new URLSearchParams({ id: clientId }),
        extraHeaders: {
          "X-Requested-With": "XMLHttpRequest",
          Referer: `${BASE_URL}/agent/Clients`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      const { load } = await import("cheerio");
      const $ = load(result.text);
      const getVal = (name: string) => {
        const tag = $(`[name="${name}"]`);
        if (!tag.length) return "";
        if (tag.is("select")) return tag.find("option:selected").text().trim();
        if (tag.is("textarea")) return tag.text().trim();
        return tag.val() as string ?? "";
      };

      return NextResponse.json({
        success: true,
        id: clientId,
        username: getVal("username"),
        name: getVal("name"),
        email: getVal("email"),
        skype: getVal("skype"),
        contact: getVal("contact"),
        cname: getVal("cname"),
        address: getVal("address"),
        country: getVal("country"),
        active: $('input[name="active"][checked]').length ? "1" : "0",
      });
    }

    if (action === "update") {
      const updateName = isLeader && auth.fixedName ? auth.fixedName : reqData.name ?? "";
      const formData = new URLSearchParams({
        action: "update",
        id: reqData.id ?? "",
        username: reqData.username ?? "",
        password: reqData.password ?? "",
        email: reqData.email ?? "",
        skype: reqData.skype ?? "",
        contact: reqData.contact ?? "",
        name: updateName,
        cname: reqData.cname ?? "",
        address: reqData.address ?? "",
        country: reqData.country ?? "Afghanistan",
        active: reqData.active ?? "1",
      });

      const result = await imsRequest(auth.username, {
        url: `${BASE_URL}/agent/Clients`,
        method: "POST",
        body: formData,
        redirect: "manual",
        extraHeaders: { Referer: `${BASE_URL}/agent/Clients` },
      });

      if (result.status === 200 || result.status === 302) {
        return NextResponse.json({ success: true });
      }
      return NextResponse.json({ error: "Update failed on server" }, { status: 400 });
    }

    if (action === "remove") {
      const clientEid = reqData.eid;
      if (!clientEid) return NextResponse.json({ error: "Missing client EID" }, { status: 400 });

      const result = await imsRequest(auth.username, {
        url: `${BASE_URL}/agent/Clients`,
        searchParams: { action: "remove", eid: clientEid },
        redirect: "manual",
        extraHeaders: { Referer: `${BASE_URL}/agent/Clients` },
      });

      if (result.status === 200 || result.status === 302) {
        return NextResponse.json({ success: true, message: "Client removed successfully" });
      }
      return NextResponse.json({ error: `IMS returned status ${result.status}` }, { status: 400 });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
