import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { filterM3U } from "@/lib/m3u";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ shortname: string }> }
) {
  const { shortname } = await params;

  const db = getDb();
  const link = db
    .prepare("SELECT * FROM links WHERE short_name = ?")
    .get(shortname) as Record<string, unknown> | undefined;

  if (!link) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const linkType = link.link_type as string;
  const longUrl = link.long_url as string | null;
  const m3uContent = link.m3u_content as string | null;
  const blacklist = (link.blacklist as string) || "";
  const blacklistGroup = (link.blacklist_group as string) || "";

  if (linkType === "url" && longUrl) {
    return NextResponse.redirect(longUrl);
  }

  if (linkType === "m3u" && m3uContent) {
    const blacklistArr = blacklist
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const blacklistGroupArr = blacklistGroup
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    let content = m3uContent;
    if (blacklistArr.length > 0 || blacklistGroupArr.length > 0) {
      content = filterM3U(m3uContent, blacklistArr, blacklistGroupArr);
    }

    return new NextResponse(content, {
      headers: {
        "Content-Type": "audio/x-mpegurl",
        "Content-Disposition": `inline; filename="${shortname}.m3u"`,
      },
    });
  }

  return NextResponse.redirect(new URL("/", request.url));
}
