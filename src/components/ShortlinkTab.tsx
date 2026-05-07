"use client";

import { useState, useEffect, useCallback } from "react";

interface User {
  id: number;
  username: string;
  role: string;
}

interface Link {
  id: number;
  short_name: string;
  long_url: string | null;
  m3u_content: string | null;
  link_type: string;
  blacklist: string;
  blacklist_group: string;
  owner_name: string;
  created_at: string;
}

interface Channel {
  id: number;
  name: string;
  group: string;
  raw: string;
  _checked?: boolean;
}

interface SLGroup {
  group: string;
  channels: Channel[];
}

interface ShortlinkTabProps {
  user: User | null;
  setUser: (user: User | null) => void;
  showToast: (msg: string, isError?: boolean) => void;
}

export default function ShortlinkTab({ user, setUser, showToast }: ShortlinkTabProps) {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [links, setLinks] = useState<Link[]>([]);
  const [users, setUsers] = useState<(User & { created_at: string })[]>([]);

  // Link form
  const [editId, setEditId] = useState<number | null>(null);
  const [shortName, setShortName] = useState("");
  const [longUrl, setLongUrl] = useState("");
  const [m3uContent, setM3uContent] = useState("");
  const [linkType, setLinkType] = useState<"url" | "m3u">("url");
  const [blacklistSl, setBlacklistSl] = useState("");
  const [blacklistGroupSl, setBlacklistGroupSl] = useState("");
  const [linkAction, setLinkAction] = useState<"create" | "edit">("create");

  // M3U visual editor
  const [slGroups, setSlGroups] = useState<SLGroup[]>([]);
  const [slHeader, setSlHeader] = useState("#EXTM3U\n\n");

  // User management
  const [editUserId, setEditUserId] = useState<number | null>(null);
  const [mUsername, setMUsername] = useState("");
  const [mPassword, setMPassword] = useState("");
  const [mRole, setMRole] = useState("user");
  const [userAction, setUserAction] = useState<"create" | "edit">("create");

  const loadLinks = useCallback(async () => {
    try {
      const res = await fetch("/api/links");
      const data = await res.json();
      if (data.links) setLinks(data.links);
    } catch {}
  }, []);

  const loadUsers = useCallback(async () => {
    if (user?.role !== "admin") return;
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (data.users) setUsers(data.users);
    } catch {}
  }, [user]);

  useEffect(() => {
    if (user) {
      loadLinks();
      if (user.role === "admin") loadUsers();
    }
  }, [user, loadLinks, loadUsers]);

  const parseM3UShortlink = useCallback((text: string) => {
    if (!text.includes("#EXTINF")) {
      setSlGroups([]);
      return;
    }
    const channelList: Channel[] = [];
    let channelId = 0;
    const blocks = text.split(/(?=#EXTINF)/);
    if (blocks.length > 0 && !blocks[0].includes("#EXTINF")) {
      setSlHeader(blocks.shift()!.trim() + "\n\n");
    } else {
      setSlHeader("#EXTM3U\n\n");
    }
    const groupMap: Record<string, Channel[]> = {};
    blocks.forEach((block) => {
      const clean = block.trim();
      if (!clean) return;
      const firstLine = clean.split("\n")[0];
      const gMatch = firstLine.match(/group-title="([^"]*)"/i);
      const groupName = gMatch ? gMatch[1] : "Uncategorized";
      const parts = firstLine.split(",");
      const name = parts.length > 1 ? parts.slice(1).join(",").trim() : "Unknown Channel";
      const ch: Channel = { id: channelId++, name, group: groupName, raw: clean + "\n\n" };
      if (!groupMap[groupName]) groupMap[groupName] = [];
      groupMap[groupName].push(ch);
    });
    setSlGroups(Object.entries(groupMap).map(([group, channels]) => ({ group, channels })));
  }, []);

  useEffect(() => {
    if (linkType === "m3u" && m3uContent) {
      parseM3UShortlink(m3uContent);
    } else {
      setSlGroups([]);
    }
  }, [linkType, m3uContent, parseM3UShortlink]);

  // Auth
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (data.error) {
        showToast(data.error, true);
        return;
      }
      setUser(data.user);
      showToast(`Selamat datang, ${data.user.username}!`);
    } catch {
      showToast("Gagal terhubung ke server", true);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, confirmPassword }),
      });
      const data = await res.json();
      if (data.error) {
        showToast(data.error, true);
        return;
      }
      setUser(data.user);
      showToast("Registrasi berhasil!");
    } catch {
      showToast("Gagal terhubung ke server", true);
    } finally {
      setAuthLoading(false);
    }
  };

  // Link CRUD
  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: linkAction,
          shortId: editId,
          shortName,
          longUrl,
          m3uContent,
          linkType,
          blacklist: blacklistSl,
          blacklistGroup: blacklistGroupSl,
        }),
      });
      const data = await res.json();
      if (data.error) {
        showToast(data.error, true);
        return;
      }
      showToast(data.message);
      resetLinkForm();
      loadLinks();
    } catch {
      showToast("Gagal menyimpan link", true);
    }
  };

  const resetLinkForm = () => {
    setEditId(null);
    setShortName("");
    setLongUrl("");
    setM3uContent("");
    setLinkType("url");
    setBlacklistSl("");
    setBlacklistGroupSl("");
    setLinkAction("create");
  };

  const editLink = (link: Link) => {
    setEditId(link.id);
    setShortName(link.short_name);
    setLinkType(link.link_type as "url" | "m3u");
    setLongUrl(link.long_url || "");
    setM3uContent(link.m3u_content || "");
    setBlacklistSl(link.blacklist || "");
    setBlacklistGroupSl(link.blacklist_group || "");
    setLinkAction("edit");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteLink = async (id: number) => {
    if (!confirm("Yakin ingin menghapus link ini?")) return;
    try {
      await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", shortId: id }),
      });
      showToast("Link berhasil dihapus");
      loadLinks();
    } catch {
      showToast("Gagal menghapus", true);
    }
  };

  const copyShortlink = (name: string) => {
    const fullUrl = `${window.location.origin}/${name}`;
    navigator.clipboard.writeText(fullUrl).then(
      () => showToast(`Shortlink disalin: ${fullUrl}`),
      () => showToast("Gagal menyalin link!", true)
    );
  };

  // Visual editor delete
  const toggleSlGroup = (gIndex: number, checked: boolean) => {
    setSlGroups((prev) => {
      const updated = [...prev];
      updated[gIndex] = { ...updated[gIndex], channels: updated[gIndex].channels.map((ch) => ({ ...ch, _checked: checked } as Channel)) };
      return updated;
    });
  };

  const toggleSlChannel = (gIndex: number, chIndex: number, checked: boolean) => {
    setSlGroups((prev) => {
      const updated = [...prev];
      const channels = [...updated[gIndex].channels];
      channels[chIndex] = { ...channels[chIndex], _checked: checked } as Channel;
      updated[gIndex] = { ...updated[gIndex], channels };
      return updated;
    });
  };

  const deleteSelectedSl = () => {
    const idsToDelete = new Set<number>();
    slGroups.forEach((g) => g.channels.forEach((ch) => { if (ch._checked) idsToDelete.add(ch.id); }));
    if (idsToDelete.size === 0) { showToast("Pilih minimal satu siaran!", true); return; }
    let newText = slHeader;
    slGroups.forEach((g) => g.channels.forEach((ch) => { if (!idsToDelete.has(ch.id)) newText += ch.raw; }));
    setM3uContent(newText.trim());
    showToast(`${idsToDelete.size} siaran berhasil dihapus!`);
  };

  // User management
  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: userAction, userId: editUserId, username: mUsername, password: mPassword, role: mRole }),
      });
      const data = await res.json();
      if (data.error) { showToast(data.error, true); return; }
      showToast(data.message);
      resetUserForm();
      loadUsers();
    } catch { showToast("Gagal menyimpan pengguna", true); }
  };

  const resetUserForm = () => {
    setEditUserId(null);
    setMUsername("");
    setMPassword("");
    setMRole("user");
    setUserAction("create");
  };

  const editUserFn = (u: User & { created_at: string }) => {
    setEditUserId(u.id);
    setMUsername(u.username);
    setMPassword("");
    setMRole(u.role);
    setUserAction("edit");
  };

  const deleteUser = async (id: number) => {
    if (!confirm("Yakin ingin menghapus pengguna ini?")) return;
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", userId: id }),
      });
      const data = await res.json();
      if (data.error) { showToast(data.error, true); return; }
      showToast(data.message);
      loadUsers();
    } catch { showToast("Gagal menghapus", true); }
  };

  // AUTH FORM
  if (!user) {
    return (
      <div className="max-w-[450px] mx-auto my-10 bg-[#1e293b] p-8 rounded-xl border border-[#334155] relative overflow-hidden">
        {authMode === "login" ? (
          <div>
            <h2 className="text-center mb-5 text-[1.5rem] text-white">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2" className="align-middle mr-2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              Login Akses
            </h2>
            <form onSubmit={handleLogin}>
              <div className="mb-5 relative">
                <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Username</label>
                <div className="relative flex items-center">
                  <svg className="absolute left-4 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="Masukkan Username"
                    className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none" />
                </div>
              </div>
              <div className="mb-5 relative">
                <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Password</label>
                <div className="relative flex items-center">
                  <svg className="absolute left-4 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Masukkan Password"
                    className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none" />
                </div>
              </div>
              <button type="submit" disabled={authLoading}
                className="w-full py-3.5 bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] border-none rounded-lg text-white text-base font-semibold cursor-pointer flex justify-center items-center gap-2 disabled:opacity-70">
                {authLoading ? "Memproses..." : "Masuk"}
              </button>
            </form>
            <div onClick={() => { setAuthMode("register"); setPassword(""); setConfirmPassword(""); }}
              className="text-center mt-5 text-[0.9rem] text-[#94a3b8] cursor-pointer underline hover:text-[#6366f1]">
              Belum punya akun? Daftar di sini.
            </div>
          </div>
        ) : (
          <div>
            <h2 className="text-center mb-5 text-[1.5rem] text-white">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2" className="align-middle mr-2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
              Pendaftaran Akun
            </h2>
            <form onSubmit={handleRegister}>
              <div className="mb-5 relative">
                <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Username Baru</label>
                <div className="relative flex items-center">
                  <svg className="absolute left-4 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="Buat username tanpa spasi"
                    className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none" />
                </div>
              </div>
              <div className="mb-5 relative">
                <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Password Baru</label>
                <div className="relative flex items-center">
                  <svg className="absolute left-4 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Buat password yang kuat"
                    className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none" />
                </div>
              </div>
              <div className="mb-5 relative">
                <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Konfirmasi Password</label>
                <div className="relative flex items-center">
                  <svg className="absolute left-4 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required placeholder="Ulangi password di atas"
                    className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none" />
                </div>
              </div>
              <button type="submit" disabled={authLoading}
                className="w-full py-3.5 bg-gradient-to-br from-[#10b981] to-[#059669] border-none rounded-lg text-white text-base font-semibold cursor-pointer flex justify-center items-center gap-2 disabled:opacity-70">
                {authLoading ? "Memproses..." : "Daftar Sekarang"}
              </button>
            </form>
            <div onClick={() => { setAuthMode("login"); setPassword(""); setConfirmPassword(""); }}
              className="text-center mt-5 text-[0.9rem] text-[#94a3b8] cursor-pointer underline hover:text-[#6366f1]">
              Sudah punya akun? Kembali ke Login.
            </div>
          </div>
        )}
      </div>
    );
  }

  // LOGGED IN - LINK MANAGEMENT
  return (
    <div>
      {/* Create/Edit Link Form */}
      <div className="bg-[#0d1117] border border-[#30363d] rounded-lg p-5 mb-6">
        <h3 className="text-white font-semibold mb-4 text-[1.1rem]">
          {linkAction === "create" ? (
            <span className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Buat Shortlink Baru
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              Edit Shortlink
            </span>
          )}
        </h3>
        <form onSubmit={handleLinkSubmit}>
          <div className="flex gap-4 flex-wrap mb-4">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Nama Shortlink</label>
              <input type="text" value={shortName} onChange={(e) => setShortName(e.target.value)} required placeholder="contoh: playlist-1"
                className="w-full py-3 px-4 bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none" />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Tipe Link</label>
              <select value={linkType} onChange={(e) => setLinkType(e.target.value as "url" | "m3u")}
                className="w-full py-3 px-4 bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] cursor-pointer transition-all focus:bg-[#1e293b] focus:border-[#6366f1] outline-none [&>option]:bg-[#1e293b] [&>option]:text-white">
                <option value="url">URL Redirect</option>
                <option value="m3u">M3U Playlist</option>
              </select>
            </div>
          </div>

          {linkType === "url" ? (
            <div className="mb-4">
              <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">URL Tujuan</label>
              <input type="text" value={longUrl} onChange={(e) => setLongUrl(e.target.value)} required={linkType === "url"} placeholder="https://example.com"
                className="w-full py-3 px-4 bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none" />
            </div>
          ) : (
            <>
              <div className="mb-4">
                <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Konten M3U</label>
                <textarea value={m3uContent} onChange={(e) => setM3uContent(e.target.value)} required={linkType === "m3u"} rows={6} placeholder="#EXTM3U&#10;#EXTINF:-1,Channel Name&#10;http://stream.url"
                  className="w-full py-3 px-4 bg-[#334155] border border-transparent rounded-lg text-white text-base font-mono transition-all resize-y focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none" />
              </div>

              {slGroups.length > 0 && (
                <div className="mb-4 bg-[#161b22] border border-[#30363d] rounded-lg p-4 max-h-[300px] overflow-y-auto">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-[0.85rem] text-[#94a3b8] font-semibold uppercase tracking-wider">Visual Editor</span>
                    <button type="button" onClick={deleteSelectedSl}
                      className="py-1 px-2.5 text-[0.75rem] rounded-md border border-[rgba(239,68,68,0.4)] bg-[rgba(239,68,68,0.1)] text-[#fca5a5] font-semibold cursor-pointer hover:bg-[#ef4444] hover:text-white hover:border-[#ef4444]">
                      Hapus Terpilih
                    </button>
                  </div>
                  {slGroups.map((g, gIndex) => (
                    <div key={gIndex} className="mb-2">
                      <div className="flex items-center py-2 px-3 rounded bg-[#0d1117] border border-[#30363d]">
                        <input type="checkbox" onChange={(e) => toggleSlGroup(gIndex, e.target.checked)} className="mr-3 cursor-pointer accent-[#6366f1]" />
                        <label className="text-[0.9rem] font-semibold text-[#e2e8f0] cursor-pointer flex-1">📂 {g.group} <span className="text-[0.8em] text-[#94a3b8]">({g.channels.length})</span></label>
                      </div>
                      <div className="pl-6 mt-1 flex flex-col gap-0.5">
                        {g.channels.map((ch, chIndex) => (
                          <div key={ch.id} className="flex items-center py-1 px-2 rounded hover:bg-white/5">
                            <input type="checkbox" checked={ch._checked || false} onChange={(e) => toggleSlChannel(gIndex, chIndex, e.target.checked)} className="mr-2 cursor-pointer accent-[#8b5cf6]" />
                            <label className="text-[0.8rem] text-[#cbd5e1] cursor-pointer font-mono">{ch.name}</label>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-4 flex-wrap mb-4">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Blacklist Siaran</label>
                  <textarea value={blacklistSl} onChange={(e) => setBlacklistSl(e.target.value)} rows={2} placeholder="Pisahkan dg koma/baris"
                    className="w-full py-2.5 px-3 bg-[#334155] border border-transparent rounded-lg text-white text-sm font-[inherit] transition-all resize-y focus:bg-[#1e293b] focus:border-[#6366f1] outline-none" />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">Blacklist Grup</label>
                  <textarea value={blacklistGroupSl} onChange={(e) => setBlacklistGroupSl(e.target.value)} rows={2} placeholder="Pisahkan dg koma/baris"
                    className="w-full py-2.5 px-3 bg-[#334155] border border-transparent rounded-lg text-white text-sm font-[inherit] transition-all resize-y focus:bg-[#1e293b] focus:border-[#6366f1] outline-none" />
                </div>
              </div>
            </>
          )}

          <div className="flex gap-3">
            <button type="submit"
              className="flex-1 py-3.5 bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] border-none rounded-lg text-white text-base font-semibold cursor-pointer flex justify-center items-center gap-2 hover:-translate-y-0.5 transition-all">
              {linkAction === "create" ? (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Buat Shortlink
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  Update Data Link
                </>
              )}
            </button>
            {linkAction === "edit" && (
              <button type="button" onClick={resetLinkForm}
                className="py-3.5 px-6 border border-[#334155] bg-[#1e293b] rounded-lg text-white cursor-pointer hover:bg-[#334155] transition-all">
                Batal
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Links Table */}
      {links.length > 0 && (
        <div className="w-full overflow-x-auto bg-[#1e293b] rounded-lg border border-[#334155] mb-6">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className="py-3.5 px-4 border-b border-[#334155] text-[0.9rem] text-[#94a3b8] font-semibold bg-[#161b22]">Nama</th>
                <th className="py-3.5 px-4 border-b border-[#334155] text-[0.9rem] text-[#94a3b8] font-semibold bg-[#161b22]">Tipe</th>
                <th className="py-3.5 px-4 border-b border-[#334155] text-[0.9rem] text-[#94a3b8] font-semibold bg-[#161b22]">Target / Isi</th>
                {user.role === "admin" && (
                  <th className="py-3.5 px-4 border-b border-[#334155] text-[0.9rem] text-[#94a3b8] font-semibold bg-[#161b22]">Pemilik</th>
                )}
                <th className="py-3.5 px-4 border-b border-[#334155] text-[0.9rem] text-[#94a3b8] font-semibold bg-[#161b22] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {links.map((link) => (
                <tr key={link.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3.5 px-4 border-b border-[#334155] text-[0.9rem]">
                    <span className="font-mono text-[#6ee7b7]">/{link.short_name}</span>
                  </td>
                  <td className="py-3.5 px-4 border-b border-[#334155]">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                      link.link_type === "m3u"
                        ? "bg-[rgba(139,92,246,0.1)] text-[#8b5cf6] border border-[rgba(139,92,246,0.3)]"
                        : "bg-[rgba(99,102,241,0.1)] text-[#6366f1] border border-[rgba(99,102,241,0.3)]"
                    }`}>
                      {link.link_type.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 border-b border-[#334155] text-[0.85rem] text-[#94a3b8] max-w-[200px] truncate">
                    {link.link_type === "url" ? link.long_url : `${(link.m3u_content || "").split("#EXTINF").length - 1} channels`}
                  </td>
                  {user.role === "admin" && (
                    <td className="py-3.5 px-4 border-b border-[#334155] text-[0.85rem] text-[#94a3b8]">
                      {link.owner_name}
                    </td>
                  )}
                  <td className="py-3.5 px-4 border-b border-[#334155]">
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => copyShortlink(link.short_name)}
                        className="py-1 px-2.5 text-[0.75rem] rounded border border-[#334155] bg-[#1e293b] text-white cursor-pointer hover:bg-[#334155] transition-all flex items-center gap-1">
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                        Copy
                      </button>
                      <button onClick={() => editLink(link)}
                        className="py-1 px-2.5 text-[0.75rem] rounded border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.1)] text-[#fcd34d] cursor-pointer hover:bg-[#f59e0b] hover:text-black transition-all">
                        Edit
                      </button>
                      <button onClick={() => deleteLink(link.id)}
                        className="py-1 px-2.5 text-[0.75rem] rounded border border-[rgba(239,68,68,0.4)] bg-[rgba(239,68,68,0.1)] text-[#fca5a5] cursor-pointer hover:bg-[#ef4444] hover:text-white transition-all">
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Admin User Management */}
      {user.role === "admin" && (
        <div className="mt-8">
          <h3 className="text-white font-semibold mb-4 text-[1.1rem] flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            Manajemen Pengguna
          </h3>

          <div className="bg-[#0d1117] border border-[#30363d] rounded-lg p-5 mb-5">
            <form onSubmit={handleUserSubmit} className="flex gap-3 flex-wrap items-end">
              <div className="flex-1 min-w-[150px]">
                <label className="block text-[0.8rem] text-[#94a3b8] mb-1.5 font-medium ml-1">Username</label>
                <input type="text" value={mUsername} onChange={(e) => setMUsername(e.target.value)} required
                  placeholder={userAction === "edit" ? mUsername : "Username"}
                  className="w-full py-2.5 px-3 bg-[#334155] border border-transparent rounded-lg text-white text-sm font-[inherit] focus:bg-[#1e293b] focus:border-[#6366f1] outline-none" />
              </div>
              <div className="flex-1 min-w-[150px]">
                <label className="block text-[0.8rem] text-[#94a3b8] mb-1.5 font-medium ml-1">
                  Password {userAction === "edit" && <span className="text-[#6ee7b7]">(kosongkan jika tidak diubah)</span>}
                </label>
                <input type="password" value={mPassword} onChange={(e) => setMPassword(e.target.value)}
                  required={userAction === "create"}
                  placeholder={userAction === "edit" ? "Kosongkan jika tidak diubah" : "Password"}
                  className="w-full py-2.5 px-3 bg-[#334155] border border-transparent rounded-lg text-white text-sm font-[inherit] focus:bg-[#1e293b] focus:border-[#6366f1] outline-none" />
              </div>
              <div className="min-w-[100px]">
                <label className="block text-[0.8rem] text-[#94a3b8] mb-1.5 font-medium ml-1">Role</label>
                <select value={mRole} onChange={(e) => setMRole(e.target.value)}
                  className="w-full py-2.5 px-3 bg-[#334155] border border-transparent rounded-lg text-white text-sm cursor-pointer focus:bg-[#1e293b] focus:border-[#6366f1] outline-none [&>option]:bg-[#1e293b]">
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button type="submit"
                  className="py-2.5 px-5 bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] border-none rounded-lg text-white text-sm font-semibold cursor-pointer">
                  {userAction === "create" ? "Tambah" : "Update"}
                </button>
                {userAction === "edit" && (
                  <button type="button" onClick={resetUserForm}
                    className="py-2.5 px-4 border border-[#334155] bg-[#1e293b] rounded-lg text-white text-sm cursor-pointer hover:bg-[#334155]">
                    Batal
                  </button>
                )}
              </div>
            </form>
          </div>

          {users.length > 0 && (
            <div className="w-full overflow-x-auto bg-[#1e293b] rounded-lg border border-[#334155]">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr>
                    <th className="py-3 px-4 border-b border-[#334155] text-[0.85rem] text-[#94a3b8] font-semibold bg-[#161b22]">ID</th>
                    <th className="py-3 px-4 border-b border-[#334155] text-[0.85rem] text-[#94a3b8] font-semibold bg-[#161b22]">Username</th>
                    <th className="py-3 px-4 border-b border-[#334155] text-[0.85rem] text-[#94a3b8] font-semibold bg-[#161b22]">Role</th>
                    <th className="py-3 px-4 border-b border-[#334155] text-[0.85rem] text-[#94a3b8] font-semibold bg-[#161b22] text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-4 border-b border-[#334155] text-[0.85rem] text-[#94a3b8]">{u.id}</td>
                      <td className="py-3 px-4 border-b border-[#334155] text-[0.85rem] text-white font-semibold">{u.username}</td>
                      <td className="py-3 px-4 border-b border-[#334155]">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          u.role === "admin"
                            ? "bg-[rgba(239,68,68,0.1)] text-[#ef4444] border border-[rgba(239,68,68,0.3)]"
                            : "bg-[rgba(16,185,129,0.1)] text-[#10b981] border border-[rgba(16,185,129,0.3)]"
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 border-b border-[#334155]">
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => editUserFn(u)}
                            className="py-1 px-2.5 text-[0.75rem] rounded border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.1)] text-[#fcd34d] cursor-pointer hover:bg-[#f59e0b] hover:text-black transition-all">
                            Edit
                          </button>
                          {u.id !== user.id && (
                            <button onClick={() => deleteUser(u.id)}
                              className="py-1 px-2.5 text-[0.75rem] rounded border border-[rgba(239,68,68,0.4)] bg-[rgba(239,68,68,0.1)] text-[#fca5a5] cursor-pointer hover:bg-[#ef4444] hover:text-white transition-all">
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
