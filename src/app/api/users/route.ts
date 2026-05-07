import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import bcrypt from "bcryptjs";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    const users = db
      .prepare("SELECT id, username, role, created_at FROM users ORDER BY id")
      .all();

    return NextResponse.json({ users });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal mengambil data pengguna" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { action, userId, username, password, role } = body;
    const db = getDb();

    if (action === "edit" && userId) {
      if (password) {
        const hash = bcrypt.hashSync(password, 10);
        db.prepare(
          "UPDATE users SET username = ?, password = ?, role = ? WHERE id = ?"
        ).run(username, hash, role, userId);
      } else {
        db.prepare("UPDATE users SET username = ?, role = ? WHERE id = ?").run(
          username,
          role,
          userId
        );
      }
      return NextResponse.json({
        success: true,
        message: "Pengguna berhasil diupdate",
      });
    }

    if (action === "delete" && userId) {
      if (Number(userId) === user.id) {
        return NextResponse.json(
          { error: "Tidak bisa menghapus akun sendiri" },
          { status: 400 }
        );
      }
      db.prepare("DELETE FROM users WHERE id = ?").run(userId);
      return NextResponse.json({
        success: true,
        message: "Pengguna berhasil dihapus",
      });
    }

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi" },
        { status: 400 }
      );
    }

    const exists = db
      .prepare("SELECT id FROM users WHERE username = ?")
      .get(username);
    if (exists) {
      return NextResponse.json(
        { error: "Username sudah digunakan" },
        { status: 400 }
      );
    }

    const hash = bcrypt.hashSync(password, 10);
    db.prepare(
      "INSERT INTO users (username, password, role) VALUES (?, ?, ?)"
    ).run(username, hash, role || "user");

    return NextResponse.json({
      success: true,
      message: "Pengguna berhasil ditambahkan",
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan pengguna" },
      { status: 500 }
    );
  }
}
