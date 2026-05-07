"use client";

import { useState, useCallback } from "react";

interface Channel {
  id: number;
  name: string;
  group: string;
  raw: string;
  _checked?: boolean;
}

interface Group {
  group: string;
  channels: Channel[];
}

const UA_PRESETS = [
  { label: "Browser PC Standar (Chrome)", value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36" },
  { label: "VLC Media Player", value: "VLC/3.0.16 LibVLC/3.0.16" },
  { label: "TiviMate 4.6 (Android)", value: "TiviMate/4.6.1 (Android 10)" },
  { label: "OTT Navigator (Android)", value: "OTT Navigator/1.6.9.3 (Linux;Android 11)" },
  { label: "ExoPlayer (Android)", value: "ExoPlayerDemo/2.15.1 (Linux;Android 11) ExoPlayerLib/2.15.1" },
  { label: "Kodi 19 Matrix", value: "Kodi/19.3 (Windows NT 10.0; Win64; x64) App_Bitness/64 Version/19.3-Matrix" },
  { label: "Perfect Player", value: "PerfectPlayer/1.5.0" },
  { label: "Samsung Smart TV", value: "Mozilla/5.0 (SmartHub; SMART-TV; U; Linux/SmartTV)" },
];

interface ExtractorTabProps {
  showToast: (msg: string, isError?: boolean) => void;
}

export default function ExtractorTab({ showToast }: ExtractorTabProps) {
  const [url, setUrl] = useState("");
  const [uaPreset, setUaPreset] = useState(UA_PRESETS[0].value);
  const [uaCustom, setUaCustom] = useState("");
  const [blacklist, setBlacklist] = useState("");
  const [blacklistGroup, setBlacklistGroup] = useState("");
  const [loading, setLoading] = useState(false);

  const [resultContent, setResultContent] = useState("");
  const [resultType, setResultType] = useState("");
  const [finalUrl, setFinalUrl] = useState("");
  const [usedUA, setUsedUA] = useState("");
  const [showResult, setShowResult] = useState(false);

  const [groups, setGroups] = useState<Group[]>([]);
  const [header, setHeader] = useState("#EXTM3U\n\n");

  const parseM3U = useCallback((text: string) => {
    if (!text.includes("#EXTINF")) {
      setGroups([]);
      return;
    }

    const channelList: Channel[] = [];
    let channelId = 0;
    const blocks = text.split(/(?=#EXTINF)/);
    const hdr = blocks.shift()?.trim() || "#EXTM3U";
    setHeader(hdr + "\n\n");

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

    const resultGroups = Object.entries(groupMap).map(([group, channels]) => ({ group, channels }));
    setGroups(resultGroups);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setLoading(true);
    setShowResult(false);
    setGroups([]);

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          userAgent: uaCustom || uaPreset,
          blacklist,
          blacklistGroup,
        }),
      });

      const data = await res.json();
      if (data.error) {
        showToast(data.error, true);
        return;
      }

      setResultContent(data.content);
      setResultType(data.contentType);
      setFinalUrl(data.finalUrl);
      setUsedUA(data.userAgent);
      setShowResult(true);

      if (data.contentType === "m3u") {
        parseM3U(data.content);
      }
    } catch (err) {
      showToast("Gagal terhubung ke server", true);
    } finally {
      setLoading(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => showToast("Berhasil menyalin ke clipboard!"),
      () => showToast("Gagal menyalin text", true)
    );
  };

  const downloadM3U = () => {
    const blob = new Blob([resultContent], { type: "audio/x-mpegurl" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "playlist.m3u";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast("Mengunduh playlist.m3u...");
  };

  const toggleGroup = (gIndex: number, checked: boolean) => {
    setGroups((prev) => {
      const updated = [...prev];
      updated[gIndex] = {
        ...updated[gIndex],
        channels: updated[gIndex].channels.map((ch) => ({ ...ch, _checked: checked } as Channel)),
      };
      return updated;
    });
  };

  const toggleChannel = (gIndex: number, chIndex: number, checked: boolean) => {
    setGroups((prev) => {
      const updated = [...prev];
      const channels = [...updated[gIndex].channels];
      channels[chIndex] = { ...channels[chIndex], _checked: checked };
      updated[gIndex] = { ...updated[gIndex], channels };
      return updated;
    });
  };

  const deleteSelected = () => {
    const idsToDelete = new Set<number>();
    groups.forEach((g) => {
      g.channels.forEach((ch) => {
        if (ch._checked) idsToDelete.add(ch.id);
      });
    });

    if (idsToDelete.size === 0) {
      showToast("Pilih minimal satu siaran atau grup untuk dihapus!", true);
      return;
    }

    let newText = header;
    groups.forEach((g) => {
      g.channels.forEach((ch) => {
        if (!idsToDelete.has(ch.id)) newText += ch.raw;
      });
    });

    setResultContent(newText.trim());
    parseM3U(newText.trim());
    showToast(`${idsToDelete.size} siaran berhasil dihapus!`);
  };

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <div className="mb-5 relative">
          <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">
            URL Target (Playlist / Web / Shortlink)
          </label>
          <div className="relative flex items-center">
            <svg className="absolute left-4 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Contoh: https://semar25.short.gy"
              required
              className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none"
            />
          </div>
        </div>

        <div className="flex gap-5 flex-wrap">
          <div className="flex-1 min-w-[250px] mb-5 relative">
            <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">
              Pilih Senjata (User-Agent Rotator)
            </label>
            <div className="relative flex items-center">
              <svg className="absolute left-4 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              <select
                value={uaPreset}
                onChange={(e) => setUaPreset(e.target.value)}
                className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] cursor-pointer appearance-none transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none [&>option]:bg-[#1e293b] [&>option]:text-white"
              >
                {UA_PRESETS.map((ua) => (
                  <option key={ua.label} value={ua.value}>
                    {ua.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex-1 min-w-[250px] mb-5 relative">
            <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">
              Atau Custom UA (Opsional)
            </label>
            <div className="relative flex items-center">
              <svg className="absolute left-4 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
              <input
                type="text"
                value={uaCustom}
                onChange={(e) => setUaCustom(e.target.value)}
                placeholder="Isi ini akan mengabaikan pilihan di atas"
                className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-5 flex-wrap">
          <div className="flex-1 min-w-[250px] mb-5 relative">
            <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">
              Blacklist Siaran (Pisahkan dg koma/baris)
            </label>
            <div className="relative flex items-start">
              <svg className="absolute left-4 top-3.5 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
              </svg>
              <textarea
                value={blacklist}
                onChange={(e) => setBlacklist(e.target.value)}
                rows={3}
                placeholder={"Contoh:\nTRANS TV\nSCTV"}
                className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all resize-y focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none"
              />
            </div>
          </div>
          <div className="flex-1 min-w-[250px] mb-5 relative">
            <label className="block text-[0.85rem] text-[#94a3b8] mb-2 font-medium ml-1">
              Blacklist GRUP (Pisahkan dg koma/baris)
            </label>
            <div className="relative flex items-start">
              <svg className="absolute left-4 top-3.5 text-[#94a3b8] pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
              </svg>
              <textarea
                value={blacklistGroup}
                onChange={(e) => setBlacklistGroup(e.target.value)}
                rows={3}
                placeholder={"Contoh:\nLOKAL ID\nSPORT TV"}
                className="w-full py-3.5 px-4 pl-[45px] bg-[#334155] border border-transparent rounded-lg text-white text-base font-[inherit] transition-all resize-y focus:bg-[#1e293b] focus:border-[#6366f1] focus:shadow-[0_0_0_4px_rgba(99,102,241,0.15)] outline-none"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 mt-2.5 bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] border-none rounded-lg text-white text-base font-semibold cursor-pointer transition-all flex justify-center items-center gap-2 hover:-translate-y-0.5 hover:shadow-[0_10px_20px_-10px_rgba(99,102,241,0.5)] disabled:opacity-70 disabled:cursor-wait disabled:transform-none"
        >
          {loading ? (
            <>
              <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="2" x2="12" y2="6" />
                <line x1="12" y1="18" x2="12" y2="22" />
                <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
                <line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
                <line x1="2" y1="12" x2="6" y2="12" />
                <line x1="18" y1="12" x2="22" y2="12" />
                <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" />
                <line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
              </svg>
              Membedah &amp; Ekstrak M3U...
            </>
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
              Ambil &amp; Ekstrak Konten
            </>
          )}
        </button>
      </form>

      {showResult && (
        <div className="mt-8 animate-[slideUp_0.4s_ease-out]">
          <div className="bg-[rgba(99,102,241,0.05)] border border-[rgba(99,102,241,0.3)] rounded-lg p-4 mb-5">
            <h3 className="text-[#6366f1] text-[0.9rem] mb-3 flex items-center gap-2 font-semibold">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              Info Target
            </h3>
            <p className="font-mono text-[0.85rem] text-[#6ee7b7] break-all m-0 bg-black/20 py-2 px-3 rounded-md border-l-3 border-[#10b981]" style={{ borderLeftWidth: 3 }}>
              URL Final: {finalUrl}
            </p>
            <p className="font-mono text-[0.85rem] text-[#6ee7b7] break-all mt-2 bg-black/20 py-2 px-3 rounded-md border-l-3 border-[#10b981]" style={{ borderLeftWidth: 3 }}>
              User-Agent: {usedUA}
            </p>
          </div>

          {resultType === "m3u" && (
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2 px-1">
                <span className="text-[0.85rem] text-[#94a3b8] font-semibold uppercase tracking-wider">
                  Hasil M3U
                </span>
                <div className="flex gap-2.5">
                  <button
                    onClick={() => copyText(resultContent)}
                    className="py-1.5 px-3 text-[0.8rem] rounded-md border border-[#334155] bg-[#1e293b] text-white cursor-pointer transition-all flex items-center gap-1.5 hover:bg-[#334155] hover:border-[#94a3b8]"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    Copy
                  </button>
                  <button
                    onClick={downloadM3U}
                    className="py-1.5 px-3 text-[0.8rem] rounded-md border border-[#334155] bg-[#1e293b] text-white cursor-pointer transition-all flex items-center gap-1.5 hover:bg-[#334155] hover:border-[#94a3b8]"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    Download
                  </button>
                </div>
              </div>
              <div className="bg-[#0d1117] border border-[#30363d] rounded-lg overflow-hidden shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]">
                <div className="bg-[#161b22] py-2 px-3 border-b border-[#30363d] flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
                </div>
                <pre className="p-5 text-[#c9d1d9] font-mono text-[0.85rem] leading-relaxed whitespace-pre-wrap break-words max-h-[350px] overflow-y-auto scrollbar-thin">
                  {resultContent}
                </pre>
              </div>
            </div>
          )}

          {resultType !== "m3u" && (
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2 px-1">
                <span className="text-[0.85rem] text-[#94a3b8] font-semibold uppercase tracking-wider">
                  Raw Content
                </span>
                <button
                  onClick={() => copyText(resultContent)}
                  className="py-1.5 px-3 text-[0.8rem] rounded-md border border-[#334155] bg-[#1e293b] text-white cursor-pointer transition-all flex items-center gap-1.5 hover:bg-[#334155] hover:border-[#94a3b8]"
                >
                  Copy
                </button>
              </div>
              <div className="bg-[#0d1117] border border-[#30363d] rounded-lg overflow-hidden shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]">
                <div className="bg-[#161b22] py-2 px-3 border-b border-[#30363d] flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
                </div>
                <pre className="p-5 text-[#94a3b8] font-mono text-[0.85rem] leading-relaxed whitespace-pre-wrap break-words max-h-[250px] overflow-y-auto">
                  {resultContent}
                </pre>
              </div>
            </div>
          )}

          {groups.length > 0 && (
            <div className="mt-6">
              <div className="flex justify-between items-center mb-3 px-1">
                <span className="text-[0.85rem] text-[#94a3b8] font-semibold uppercase tracking-wider">
                  Visual Editor
                </span>
                <button
                  onClick={deleteSelected}
                  className="py-1.5 px-3 text-[0.8rem] rounded-md border border-[rgba(239,68,68,0.4)] bg-[rgba(239,68,68,0.1)] text-[#fca5a5] font-semibold cursor-pointer transition-all flex items-center gap-1.5 hover:bg-[#ef4444] hover:text-white hover:border-[#ef4444]"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  Hapus Terpilih
                </button>
              </div>
              <div className="bg-[#0d1117] border border-[#30363d] rounded-lg max-h-[400px] overflow-y-auto p-4">
                {groups.map((g, gIndex) => (
                  <div key={gIndex} className="mb-2.5">
                    <div className="flex items-center bg-[#161b22] py-2.5 px-4 rounded-md border border-[#30363d] cursor-pointer hover:bg-[#1f2937] transition-colors">
                      <input
                        type="checkbox"
                        onChange={(e) => toggleGroup(gIndex, e.target.checked)}
                        className="mr-3 cursor-pointer scale-110 accent-[#6366f1]"
                      />
                      <label className="text-[0.95rem] font-semibold text-[#e2e8f0] cursor-pointer m-0 flex-1">
                        📂 {g.group}{" "}
                        <span className="text-[0.8em] text-[#94a3b8]">
                          ({g.channels.length} siaran)
                        </span>
                      </label>
                    </div>
                    <div className="pl-8 mt-1 flex flex-col gap-1">
                      {g.channels.map((ch, chIndex) => (
                        <div
                          key={ch.id}
                          className="flex items-center py-1.5 px-2.5 rounded hover:bg-white/5 transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={ch._checked || false}
                            onChange={(e) => toggleChannel(gIndex, chIndex, e.target.checked)}
                            className="mr-2.5 cursor-pointer accent-[#8b5cf6]"
                          />
                          <label className="text-[0.85rem] text-[#cbd5e1] cursor-pointer m-0 font-mono">
                            {ch.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
