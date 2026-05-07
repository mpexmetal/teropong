import { NextRequest, NextResponse } from "next/server";
import { filterM3U } from "@/lib/m3u";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, userAgent, blacklist, blacklistGroup } = body;

    if (!url) {
      return NextResponse.json({ error: "URL wajib diisi" }, { status: 400 });
    }

    const ua = userAgent || "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

    const response = await fetch(url, {
      headers: {
        "User-Agent": ua,
        Accept: "*/*",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Gagal mengambil URL (HTTP ${response.status})` },
        { status: 400 }
      );
    }

    let content = await response.text();

    const isM3U =
      content.includes("#EXTM3U") ||
      content.includes("#EXTINF") ||
      url.endsWith(".m3u") ||
      url.endsWith(".m3u8");

    const blacklistArr = (blacklist || "")
      .split(/[,\n]/)
      .map((s: string) => s.trim())
      .filter(Boolean);
    const blacklistGroupArr = (blacklistGroup || "")
      .split(/[,\n]/)
      .map((s: string) => s.trim())
      .filter(Boolean);

    let extractedContent = content;
    let contentType = "raw";

    if (isM3U) {
      contentType = "m3u";
      if (blacklistArr.length > 0 || blacklistGroupArr.length > 0) {
        extractedContent = filterM3U(content, blacklistArr, blacklistGroupArr);
      }
    } else {
      const m3uUrls = extractM3UUrls(content, url);
      if (m3uUrls.length > 0) {
        contentType = "m3u_urls";
        extractedContent = m3uUrls.join("\n");
      } else {
        const redirectUrl = response.url !== url ? response.url : "";
        const foundLinks = extractLinks(content, url);
        contentType = "html";
        extractedContent =
          (redirectUrl ? `Redirect URL: ${redirectUrl}\n\n` : "") +
          (foundLinks.length > 0
            ? "Links found:\n" + foundLinks.join("\n")
            : content.substring(0, 5000));
      }
    }

    const finalUrl = response.url !== url ? response.url : url;

    return NextResponse.json({
      success: true,
      content: extractedContent,
      contentType,
      finalUrl,
      userAgent: ua,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Terjadi kesalahan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function extractM3UUrls(html: string, baseUrl: string): string[] {
  const urls: string[] = [];
  const patterns = [
    /https?:\/\/[^\s"'<>]+\.m3u8?/gi,
    /(?:src|href|url)\s*[=:]\s*["']([^"']*\.m3u8?)["']/gi,
  ];

  patterns.forEach((pattern) => {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const found = match[1] || match[0];
      if (!urls.includes(found)) urls.push(found);
    }
  });

  return urls;
}

function extractLinks(html: string, baseUrl: string): string[] {
  const links: string[] = [];
  const pattern = /href\s*=\s*["']([^"']+)["']/gi;
  let match;
  while ((match = pattern.exec(html)) !== null) {
    const href = match[1];
    if (
      href &&
      !href.startsWith("#") &&
      !href.startsWith("javascript:") &&
      !links.includes(href)
    ) {
      links.push(href.startsWith("http") ? href : new URL(href, baseUrl).href);
    }
  }
  return links.slice(0, 50);
}
