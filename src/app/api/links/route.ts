import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    const links = db
      .prepare(
        `SELECT l.*, u.username as owner_name FROM links l JOIN users u ON l.user_id = u.id WHERE l.user_id = ? OR ? = 'admin' ORDER BY l.created_at DESC`
      )
      .all(user.id, user.role);

    return NextResponse.json({ links });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal mengambil data link" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      action,
      shortId,
      shortName,
      longUrl,
      m3uContent,
      linkType,
      blacklist,
      blacklistGroup,
    } = body;

    const db = getDb();

    if (action === "edit" && shortId) {
      const existing = db
        .prepare("SELECT * FROM links WHERE id = ?")
        .get(shortId) as Record<string, unknown> | undefined;
      if (!existing) {
        return NextResponse.json({ error: "Link tidak ditemukan" }, { status: 404 });
      }

      db.prepare(
        `UPDATE links SET short_name = ?, long_url = ?, m3u_content = ?, link_type = ?, blacklist = ?, blacklist_group = ? WHERE id = ?`
      ).run(
        shortName,
        longUrl || null,
        m3uContent || null,
        linkType || "url",
        blacklist || "",
        blacklistGroup || "",
        shortId
      );

      return NextResponse.json({ success: true, message: "Link berhasil diupdate" });
    }

    if (action === "delete" && shortId) {
      db.prepare("DELETE FROM links WHERE id = ?").run(shortId);
      return NextResponse.json({ success: true, message: "Link berhasil dihapus" });
    }

    if (!shortName) {
      return NextResponse.json(
        { error: "Nama shortlink wajib diisi" },
        { status: 400 }
      );
    }

    const nameExists = db
      .prepare("SELECT id FROM links WHERE short_name = ?")
      .get(shortName);
    if (nameExists) {
      return NextResponse.json(
        { error: "Nama shortlink sudah digunakan" },
        { status: 400 }
      );
    }

    db.prepare(
      `INSERT INTO links (user_id, short_name, long_url, m3u_content, link_type, blacklist, blacklist_group) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      user.id,
      shortName,
      longUrl || null,
      m3uContent || null,
      linkType || "url",
      blacklist || "",
      blacklistGroup || ""
    );

    return NextResponse.json({ success: true, message: "Shortlink berhasil dibuat" });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan link" },
      { status: 500 }
    );
  }
}
