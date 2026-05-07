"use client";

import { useState, useEffect, useCallback } from "react";
import Toast from "@/components/Toast";
import ExtractorTab from "@/components/ExtractorTab";
import ShortlinkTab from "@/components/ShortlinkTab";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"extractor" | "shortlink">("extractor");
  const [user, setUser] = useState<{ id: number; username: string; role: string } | null>(null);
  const [toast, setToast] = useState({ message: "", isError: false, show: false });

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError, show: true });
    setTimeout(() => setToast((t) => ({ ...t, show: false })), 3000);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => setUser(data.user || null))
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    showToast("Berhasil logout");
  };

  return (
    <div className="w-full max-w-[1000px] mx-auto bg-[rgba(30,41,59,0.7)] backdrop-blur-xl border border-white/10 rounded-2xl p-10 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] animate-[fadeIn_0.6s_ease-out]">
      <header className="text-center mb-8">
        <h1 className="text-[2rem] font-bold bg-gradient-to-br from-white to-[#94a3b8] bg-clip-text text-transparent mb-2.5">
          Universal M3U Extractor
        </h1>
        <p className="text-[#94a3b8] text-[0.95rem]">
          Bypass: Token, Session, Web Frameworks, M3U Creator &amp; URL Shortener
        </p>
      </header>

      <div className="flex gap-2.5 mb-6 border-b border-[#334155] pb-4 justify-center flex-wrap">
        <button
          onClick={() => setActiveTab("extractor")}
          className={`flex items-center gap-2 border-none text-[0.95rem] font-semibold px-5 py-2.5 rounded-lg cursor-pointer transition-all ${
            activeTab === "extractor"
              ? "bg-[rgba(99,102,241,0.15)] text-white border border-[rgba(99,102,241,0.3)] shadow-[inset_0_0_15px_rgba(99,102,241,0.1)]"
              : "bg-transparent text-[#94a3b8] hover:text-white hover:bg-white/5"
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
          </svg>
          Extrak &amp; Bypass M3U
        </button>
        <button
          onClick={() => setActiveTab("shortlink")}
          className={`flex items-center gap-2 border-none text-[0.95rem] font-semibold px-5 py-2.5 rounded-lg cursor-pointer transition-all ${
            activeTab === "shortlink"
              ? "bg-[rgba(99,102,241,0.15)] text-white border border-[rgba(99,102,241,0.3)] shadow-[inset_0_0_15px_rgba(99,102,241,0.1)]"
              : "bg-transparent text-[#94a3b8] hover:text-white hover:bg-white/5"
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          Manajemen Link &amp; M3U
        </button>
      </div>

      {user && (
        <div className="flex justify-between items-center mb-5 px-1">
          <div className="text-sm text-[#94a3b8]">
            Login sebagai: <span className="text-white font-semibold">{user.username}</span>
            <span className={`ml-2 px-2 py-0.5 rounded-full text-xs font-bold ${
              user.role === "admin"
                ? "bg-[rgba(239,68,68,0.1)] text-[#ef4444] border border-[rgba(239,68,68,0.3)]"
                : "bg-[rgba(16,185,129,0.1)] text-[#10b981] border border-[rgba(16,185,129,0.3)]"
            }`}>
              {user.role}
            </span>
          </div>
          <button onClick={handleLogout} className="text-sm text-[#94a3b8] hover:text-[#ef4444] underline cursor-pointer bg-transparent border-none">
            Logout
          </button>
        </div>
      )}

      <div className="animate-[fadeIn_0.4s_ease-out]">
        {activeTab === "extractor" && <ExtractorTab showToast={showToast} />}
        {activeTab === "shortlink" && <ShortlinkTab user={user} setUser={setUser} showToast={showToast} />}
      </div>

      <Toast message={toast.message} isError={toast.isError} show={toast.show} />
    </div>
  );
}
