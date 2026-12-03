"use client";

import React, { useState } from "react";
import Image from "next/image";
import { type OracleProfile, type DailyFortune, getElementLore } from "@/features/healthclues/oracle/oracle-engine";

interface Props {
  initialProfile?: OracleProfile | null;
  initialFortune?: DailyFortune | null;
  coins?: number;
  onUpdateCoins?: (delta: number) => void;
  onClose?: () => void;
}

export default function ThienCoCacGameView({
  initialProfile = null,
  initialFortune = null,
  coins: initialCoins = 1250,
  onUpdateCoins,
  onClose,
}: Props) {
  // Coin & Toast State
  const [coins, setCoins] = useState(initialCoins);
  const [dailyClaimed, setDailyClaimed] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form State
  const [fullName, setFullName] = useState(initialProfile?.fullName || "");
  const [birthDate, setBirthDate] = useState(initialProfile?.birthDate || "1998-09-12");
  const [birthTime, setBirthTime] = useState(initialProfile?.birthTime || "09:30");
  const [gender, setGender] = useState<"male" | "female">((initialProfile?.gender as "male" | "female") || "male");
  const [loading, setLoading] = useState(false);

  // Profile & Fortune State
  const [profile, setProfile] = useState<OracleProfile | null>(initialProfile);
  const [fortune, setFortune] = useState<DailyFortune | null>(initialFortune);
  const [activeTab, setActiveTab] = useState<"message" | "chart">("message");

  // Q&A State
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  // Divination Video & Popup State
  const [divinationActive, setDivinationActive] = useState(false);
  const [divinationMode, setDivinationMode] = useState<"natal" | "ask">("natal");
  const [divinationReady, setDivinationReady] = useState(false);
  const [divinationResult, setDivinationResult] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState("");

  // Submit / Nhận Lời Nhắn
  const handleGetMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !birthDate) return;
    
    // 1. Kích hoạt hiệu ứng video 100% full màn hình
    setDivinationMode("natal");
    setDivinationActive(true);
    setDivinationReady(false);
    setLoading(true);

    try {
      const res = await fetch("/api/healthclues/oracle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, birthDate, birthTime, gender }),
      });
      const data = await res.json();
      if (data.ok) {
        setProfile(data.profile);
        setFortune(data.fortune);

        // Chờ 1.5s để video bấm ngón tay tạo hiệu ứng thần bí trước khi đẩy popup
        setTimeout(() => {
          setDivinationReady(true);
        }, 1500);
      } else {
        setDivinationActive(false);
      }
    } catch (err) {
      console.error("Failed to fetch fortune:", err);
      setDivinationActive(false);
    } finally {
      setLoading(false);
    }
  };

  const handleProceedToDailyFromModal = () => {
    setDivinationActive(false);
    setActiveTab("message");

    if (!dailyClaimed) {
      setDailyClaimed(true);
      setCoins((prev) => prev + 20);
      onUpdateCoins?.(20);
      setToastMessage("✨ Khai mở bản mệnh thành công! +20 Xu");
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  // Ask Bạch Hạc Tiên Sinh (30 Xu / lần)
  const handleAsk = async (customQ?: string) => {
    const q = customQ || question;
    if (!q.trim()) return;

    if (coins < 30) {
      setToastMessage("⚠️ Bạn cần ít nhất 30 Xu để thỉnh an thêm Bạch Hạc Tiên Sinh!");
      setTimeout(() => setToastMessage(null), 3500);
      return;
    }

    setAsking(true);
    setAnswer(null);
    setCurrentQuestion(q);
    setDivinationMode("ask");
    setDivinationActive(true);
    setDivinationReady(false);
    setDivinationResult(null);

    // Trừ 30 Xu
    setCoins((prev) => prev - 30);
    onUpdateCoins?.(-30);

    try {
      const res = await fetch("/api/healthclues/oracle/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, profile }),
      });
      const data = await res.json();
      if (data.ok && data.answer) {
        setDivinationResult(data.answer);
        setAnswer(data.answer);
      } else {
        const fallbackMsg = "Tiên Sinh khuyên: Vạn sự do duyên, lúc này tâm tịnh ắt thấy đường đi sáng tỏ.";
        setDivinationResult(fallbackMsg);
        setAnswer(fallbackMsg);
      }
      setTimeout(() => setDivinationReady(true), 1200);
    } catch (err) {
      console.error("Ask oracle error:", err);
      const errMsg = "Bạch Hạc Tiên Sinh đang tịnh tu, vui lòng thử lại sau.";
      setDivinationResult(errMsg);
      setAnswer(errMsg);
      setDivinationReady(true);
    } finally {
      setAsking(false);
      if (!customQ) setQuestion("");
    }
  };

  return (
    <div className="relative w-full max-w-[430px] h-[880px] mx-auto rounded-[32px] overflow-hidden shadow-2xl border-[3px] border-[#926633] bg-[#0c0d18] flex flex-col select-none font-serif">
      
      {/* 1. BACKGROUND SCENE (Stone Arch, Floating Islands, Desk, Armillary Sphere) */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <Image
          src="/healthclues/thien-co-cac/background.jpg"
          alt="Thiên Cơ Các"
          fill
          priority
          className="object-cover object-top"
        />
        {/* Soft atmospheric gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f1d] via-[#0a0f1d]/30 to-black/60" />
      </div>

      {/* 2. CHARACTER SPRITE (Bạch Hạc Tiên Sinh Sitting at Desk) */}
      <div className="absolute top-[80px] left-1/2 -translate-x-1/2 w-[340px] h-[320px] z-10 pointer-events-none">
        <Image
          src="/healthclues/thien-co-cac/bach_hac_tien_sinh.png"
          alt="Bạch Hạc Tiên Sinh"
          fill
          priority
          className="object-contain object-bottom drop-shadow-[0_8px_24px_rgba(0,0,0,0.8)]"
        />
      </div>

      {/* 3. TOP HUD BAR */}
      <div className="relative z-30 pt-6 px-4 pb-2 flex items-center justify-between">
        {/* Avatar Medallion */}
        <div className="w-12 h-12 rounded-full border-2 border-[#d4af37] p-0.5 bg-[#0e1626] shadow-lg relative overflow-hidden">
          <Image
            src="/healthclues/thien-co-cac/bach_hac_tien_sinh.png"
            alt="Avatar"
            width={48}
            height={48}
            className="object-cover object-top scale-125 translate-y-1"
          />
        </div>

        {/* Currency Pill: Sử dụng hệ thống Xu duy nhất */}
        <div className="flex items-center gap-1.5 bg-[#0b1320]/90 border border-[#d4af37]/60 px-3.5 py-1 rounded-full shadow-inner">
          <span className="text-sm">🪙</span>
          <span className="text-xs font-bold text-amber-300 font-sans tracking-wide">{coins.toLocaleString()} Xu</span>
        </div>

        {/* Action Buttons: Sound, Settings, and Close */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-[#111c2e]/90 border border-[#c69239] flex items-center justify-center text-[#e2c076] hover:text-white transition shadow"
            title="Âm thanh"
          >
            🔊
          </button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#381111]/90 border border-[#f87171] flex items-center justify-center text-[#fca5a5] hover:text-white transition shadow font-bold text-sm"
              title="Đóng / Trở về Game"
            >
              ✕
            </button>
          ) : (
            <button
              type="button"
              className="w-8 h-8 rounded-full bg-[#111c2e]/90 border border-[#c69239] flex items-center justify-center text-[#e2c076] hover:text-white transition shadow"
              title="Cài đặt"
            >
              ⚙️
            </button>
          )}
        </div>
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-gradient-to-r from-[#17253b]/95 to-[#0e1726]/95 border border-[#d4af37] text-amber-200 text-xs font-bold shadow-2xl backdrop-blur-md animate-bounce text-center max-w-[90%]">
          {toastMessage}
        </div>
      )}

      {/* 4. TITLE "Thiên Cơ Các" */}
      <div className="relative z-30 text-center mt-1">
        <div className="flex items-center justify-center gap-3">
          <div className="w-12 h-[1px] bg-gradient-to-r from-transparent to-[#d4af37]" />
          <h1 className="text-xl font-bold tracking-widest text-[#f0dfad] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            Thiên Cơ Các
          </h1>
          <div className="w-12 h-[1px] bg-gradient-to-l from-transparent to-[#d4af37]" />
        </div>
      </div>

      {/* Spacer to align character in center */}
      <div className="h-[210px]" />

      {/* 5. SPEECH BUBBLE: "Ta có lời nhắn cho bạn." */}
      <div className="relative z-30 flex justify-center -mb-2.5">
        <div className="relative bg-[#ebe0cc] border border-[#a67c52] px-6 py-1.5 rounded-full shadow-xl">
          <span className="text-xs font-bold text-[#4a2e12] tracking-wide">
            {profile ? `Chào ${profile.fullName}, ta có lời nhắn cho bạn.` : "Ta có lời nhắn cho bạn."}
          </span>
          {/* Top Pointer */}
          <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#ebe0cc] border-t border-l border-[#a67c52] rotate-45" />
        </div>
      </div>

      {/* 6. MAIN CARD ("Lời nhắn mỗi ngày" / Revealed Fortune) */}
      <div className="relative z-20 flex-1 px-3.5 pb-4 overflow-y-auto">
        <div className="bg-[#121c2b]/95 border-2 border-[#b8860b] rounded-2xl p-4 shadow-[0_12px_40px_rgba(0,0,0,0.9)] relative flex flex-col justify-between">
          
          {/* Card Corner Ornaments */}
          <div className="absolute top-1 left-1 text-[10px] text-[#d4af37]/60 pointer-events-none">╔</div>
          <div className="absolute top-1 right-1 text-[10px] text-[#d4af37]/60 pointer-events-none">╗</div>
          <div className="absolute bottom-1 left-1 text-[10px] text-[#d4af37]/60 pointer-events-none">╚</div>
          <div className="absolute bottom-1 right-1 text-[10px] text-[#d4af37]/60 pointer-events-none">╝</div>

          {/* STATE A: ONBOARDING FORM (Khi chưa có Profile hoặc bấm đổi) */}
          {!profile || !fortune ? (
            <form onSubmit={handleGetMessage} className="space-y-3">
              {/* Card Header Title */}
              <div className="text-center pb-1">
                <h2 className="text-lg font-bold text-[#ecd7a1] tracking-wide">
                  Lời nhắn mỗi ngày
                </h2>
                <div className="w-16 h-[1px] bg-gradient-to-r from-transparent via-[#d4af37] to-transparent mx-auto mt-1" />
              </div>

              {/* Field 1: Họ và tên */}
              <div className="flex items-center bg-[#ede3cf] border border-[#a89070] rounded-xl px-3 py-2 shadow-inner">
                <span className="text-sm text-[#785428] mr-2">👤</span>
                <span className="text-[#a89070] mr-2 text-xs">|</span>
                <input
                  type="text"
                  required
                  placeholder="Họ và tên"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#3b2713] placeholder-[#8a7258] focus:outline-none w-full"
                />
              </div>

              {/* Field 2: Ngày sinh */}
              <div className="flex items-center bg-[#ede3cf] border border-[#a89070] rounded-xl px-3 py-2 shadow-inner">
                <span className="text-sm text-[#785428] mr-2">📅</span>
                <span className="text-[#a89070] mr-2 text-xs">|</span>
                <input
                  type="date"
                  required
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#3b2713] focus:outline-none w-full"
                />
              </div>

              {/* Field 3: Giờ sinh (không bắt buộc) */}
              <div className="flex items-center bg-[#ede3cf] border border-[#a89070] rounded-xl px-3 py-2 shadow-inner">
                <span className="text-sm text-[#785428] mr-2">⏰</span>
                <span className="text-[#a89070] mr-2 text-xs">|</span>
                <input
                  type="time"
                  value={birthTime}
                  onChange={(e) => setBirthTime(e.target.value)}
                  placeholder="Giờ sinh (không bắt buộc)"
                  className="bg-transparent text-xs font-semibold text-[#3b2713] placeholder-[#8a7258] focus:outline-none w-full"
                />
                <span className="text-[10px] text-[#785428] ml-1">▼</span>
              </div>

              {/* Field 4: Giới tính (Nam Dương vs Nữ Âm) */}
              <div className="flex items-center justify-between pt-0.5 text-xs">
                {/* Nam (Dương) - Dark Teal Pill */}
                <button
                  type="button"
                  onClick={() => setGender("male")}
                  className={`flex-1 mr-2 py-2 px-3 rounded-xl flex items-center justify-center gap-2 border transition ${
                    gender === "male"
                      ? "bg-[#103b3d] border-[#2dd4bf] text-[#ccfbf1] shadow-md font-bold"
                      : "bg-[#0c1824]/60 border-[#2a4365] text-[#94a3b8]"
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${gender === "male" ? "border-[#2dd4bf]" : "border-slate-500"}`}>
                    {gender === "male" && <span className="w-2 h-2 rounded-full bg-[#2dd4bf]" />}
                  </span>
                  <span className="text-[11px]">Nam (Dương)</span>
                </button>

                {/* Nữ (Âm) */}
                <button
                  type="button"
                  onClick={() => setGender("female")}
                  className={`flex-1 py-2 px-3 rounded-xl flex items-center justify-center gap-2 border transition ${
                    gender === "female"
                      ? "bg-[#38102a] border-[#f472b6] text-[#fce7f3] shadow-md font-bold"
                      : "bg-[#0c1824]/60 border-[#2a4365] text-[#94a3b8]"
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${gender === "female" ? "border-[#f472b6]" : "border-slate-500"}`}>
                    {gender === "female" && <span className="w-2 h-2 rounded-full bg-[#f472b6]" />}
                  </span>
                  <span className="text-[11px]">Nữ (Âm)</span>
                </button>
              </div>

              {/* Submit Button "Nhận lời nhắn" (Gold Embossed) */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-full bg-gradient-to-b from-[#fcd34d] via-[#f59e0b] to-[#b45309] text-[#2c1802] font-black text-sm tracking-wider uppercase shadow-[0_4px_16px_rgba(245,158,11,0.5)] border-2 border-[#fef08a] hover:brightness-110 active:scale-[0.98] transition flex items-center justify-center gap-2"
                >
                  {loading ? "Đang bấm độn..." : "Nhận lời nhắn"}
                </button>
              </div>
            </form>
          ) : (
            /* STATE B: REVEALED FORTUNE & ORACLE INTERACTION */
            <div className="space-y-3 text-xs">
              
              {/* Header with Switcher Tabs */}
              <div className="flex items-center justify-between pb-1 border-b border-[#3b4c6b]/60">
                <div>
                  <h3 className="text-sm font-bold text-[#ecd7a1]">
                    {profile.fullName}
                  </h3>
                  <div className="text-[10px] text-slate-400">
                    {profile.elementDetail} • {profile.zodiacSign}
                  </div>
                </div>

                <div className="flex gap-1 bg-[#0b1320] p-0.5 rounded-lg border border-[#2a4365] text-[10px]">
                  <button
                    type="button"
                    onClick={() => setActiveTab("message")}
                    className={`px-2 py-0.5 rounded font-bold ${activeTab === "message" ? "bg-[#b8860b] text-black" : "text-slate-400"}`}
                  >
                    Hôm Nay
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("chart")}
                    className={`px-2 py-0.5 rounded font-bold ${activeTab === "chart" ? "bg-[#b8860b] text-black" : "text-slate-400"}`}
                  >
                    Lá Số
                  </button>
                </div>
              </div>

              {activeTab === "message" ? (
                <>
                  {/* Energy Relation Badge */}
                  <div className="bg-[#0b1320] p-2.5 rounded-xl border border-[#2a4365] flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-[#d4af37] font-bold uppercase">{fortune.themeTitle}</div>
                      <div className="text-[11px] font-bold text-white">{fortune.elementRelation}</div>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-black text-[#f59e0b]">{fortune.vitalityScore}</span>
                      <span className="text-[9px] text-slate-400">/100</span>
                    </div>
                  </div>

                  {/* 3 Main Lifestyle Pillars */}
                  <div className="space-y-2 text-[11px]">
                    {/* 1. Fashion */}
                    <div className="bg-[#091522] p-2 rounded-lg border border-[#1e3a5f] flex items-start gap-2">
                      <span className="text-base">👘</span>
                      <div>
                        <span className="font-bold text-[#fbbf24]">Y phục may mắn: </span>
                        <span className="text-slate-200">{fortune.luckyColor}</span>
                        <div className="text-[10px] text-slate-400 mt-0.5">{fortune.fashionAdvice}</div>
                      </div>
                    </div>

                    {/* 2. Nutrition */}
                    <div className="bg-[#091522] p-2 rounded-lg border border-[#1e3a5f] flex items-start gap-2">
                      <span className="text-base">🥗</span>
                      <div>
                        <span className="font-bold text-[#34d399]">Dinh dưỡng ({fortune.nutritionNature}): </span>
                        <span className="text-slate-200">{fortune.universalDishes.join(" • ")}</span>
                        <div className="text-[10px] text-slate-400 mt-0.5">{fortune.nutritionAdvice}</div>
                      </div>
                    </div>

                    {/* 3. Golden Hours */}
                    <div className="bg-[#091522] p-2 rounded-lg border border-[#1e3a5f] flex items-start gap-2">
                      <span className="text-base">⏰</span>
                      <div>
                        <span className="font-bold text-[#60a5fa]">Thời khắc vàng: </span>
                        <span className="text-slate-200">{fortune.favorableHours}</span>
                        <div className="text-[10px] text-rose-300 mt-0.5">Lưu ý: {fortune.cautionHours}</div>
                      </div>
                    </div>
                  </div>

                  {/* Cosmic Quote */}
                  <div className="text-center italic text-[#fde68a] text-[10.5px] p-2 bg-[#1b2536]/40 rounded-lg border border-[#3b4c6b]/30">
                    &ldquo;{fortune.cosmicQuote}&rdquo;
                  </div>

                  {/* Ask Bạch Hạc Tiên Sinh */}
                  <div className="pt-1 border-t border-[#3b4c6b]/40">
                    <div className="flex gap-1 overflow-x-auto pb-1 text-[9px]">
                      <button
                        type="button"
                        onClick={() => handleAsk("Hôm nay công việc, đàm phán hợp đồng thế nào?")}
                        className="whitespace-nowrap px-2 py-0.5 rounded bg-[#1e293b] border border-[#475569] text-amber-200 hover:border-amber-400"
                      >
                        💼 Công danh
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAsk("Tình cảm hôm nay nên làm gì để hòa hợp?")}
                        className="whitespace-nowrap px-2 py-0.5 rounded bg-[#1e293b] border border-[#475569] text-pink-200 hover:border-pink-400"
                      >
                        ❤️ Tình cảm
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAsk("Xuất hành hôm nay hướng nào tốt?")}
                        className="whitespace-nowrap px-2 py-0.5 rounded bg-[#1e293b] border border-[#475569] text-blue-200 hover:border-blue-400"
                      >
                        🧭 Xuất hành
                      </button>
                    </div>

                    {/* Answer Display */}
                    {answer && (
                      <div className="p-2 my-1 rounded bg-[#0b1320] border border-[#f59e0b]/50 text-[10px] text-amber-100 leading-relaxed">
                        <span className="font-bold text-amber-300 block mb-0.5">🧙‍♂️ Bạch Hạc Tiên Sinh:</span>
                        {answer}
                      </div>
                    )}

                    {/* Input box */}
                    <div className="flex gap-1 mt-1">
                      <input
                        type="text"
                        placeholder="Hỏi Bạch Hạc Tiên Sinh..."
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAsk()}
                        className="flex-1 bg-[#091522] border border-[#2a4365] rounded-lg px-2.5 py-1 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        disabled={asking}
                        onClick={() => handleAsk()}
                        className="px-3 py-1 bg-[#b8860b] text-slate-950 font-bold rounded-lg text-xs hover:bg-amber-400 transition"
                      >
                        {asking ? "..." : "Gửi"}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                /* TAB LÁ SỐ BẢN MỆNH */
                <div className="space-y-2 text-[11px]">
                  <div className="grid grid-cols-4 gap-1 text-center">
                    <div className="bg-[#0b1320] p-1.5 rounded border border-[#2a4365]">
                      <span className="text-[9px] text-slate-400 block">Năm</span>
                      <span className="font-bold text-amber-300">{profile.canChiYear}</span>
                    </div>
                    <div className="bg-[#0b1320] p-1.5 rounded border border-[#2a4365]">
                      <span className="text-[9px] text-slate-400 block">Tháng</span>
                      <span className="font-bold text-emerald-300">{profile.canChiMonth}</span>
                    </div>
                    <div className="bg-[#0b1320] p-1.5 rounded border border-[#2a4365]">
                      <span className="text-[9px] text-slate-400 block">Ngày</span>
                      <span className="font-bold text-indigo-300">{profile.canChiDay}</span>
                    </div>
                    <div className="bg-[#0b1320] p-1.5 rounded border border-[#2a4365]">
                      <span className="text-[9px] text-slate-400 block">Giờ</span>
                      <span className="font-bold text-rose-300">{profile.canChiHour || "Chưa rõ"}</span>
                    </div>
                  </div>

                  <div className="p-2 bg-[#0b1320] rounded border border-[#2a4365]">
                    <span className="font-bold text-amber-300">Bản Mệnh: </span>
                    <span className="text-white">{profile.elementDetail} (Hành {profile.element})</span>
                    <div className="text-[10px] text-slate-300 mt-1">
                      Chiêm tinh: {profile.zodiacSign} (Nguyên tố {profile.zodiacElement})
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => { setProfile(null); setFortune(null); }}
                    className="w-full py-1.5 text-center text-xs text-slate-400 hover:text-amber-300 underline"
                  >
                    Chỉnh sửa thông tin ngày sinh
                  </button>
                </div>
              )}

            </div>
          )}

        </div>
      </div>

      {/* 7. DIVINATION OVERLAY MODAL (FULL MÀN HÌNH BẤM ĐỘN -> POPUP CAO 74% & CHỮ RÕ RÀNG) */}
      {divinationActive && (
        <div className="absolute inset-0 z-50 bg-black overflow-hidden transition-all duration-500">
          {/* Top Close Button */}
          <button
            type="button"
            onClick={() => setDivinationActive(false)}
            className="absolute top-4 right-4 z-40 w-8 h-8 rounded-full bg-black/60 border border-amber-400/60 text-amber-200 font-bold text-sm flex items-center justify-center hover:bg-black/90 transition shadow-lg"
            title="Đóng"
          >
            ✕
          </button>

          {/* 1. VIDEO LAYER: BẮT ĐẦU FULL 100% TOÀN BỘ MÀN HÌNH, THU NHỎ LÊN TRÊN (26%) KHI CÓ KẾT QUẢ */}
          <div
            className={`absolute inset-x-0 z-10 w-full transition-all duration-700 ease-out flex items-center justify-center overflow-hidden bg-black ${
              divinationReady ? "top-0 h-[26%]" : "top-0 bottom-0 h-full"
            }`}
          >
            <video
              src="/healthclues/thien-co-cac/tien_sinh_bam_don.mp4"
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover transition-all duration-700"
            />
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/80 via-transparent to-black/30" />

            {/* Banner trạng thái ở đáy khi video đang full màn hình */}
            {!divinationReady && (
              <div className="absolute bottom-12 left-4 right-4 z-20 text-center space-y-2">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/80 border border-amber-400/80 text-amber-200 text-xs font-bold shadow-2xl backdrop-blur-md animate-pulse">
                  <span>✨</span>
                  <span>
                    {divinationMode === "natal"
                      ? "Bạch Hạc Tiên Sinh đang bấm đốt ngón tay, định vị Tứ Trụ Bát Tự..."
                      : "Bạch Hạc Tiên Sinh đang bấm đốt ngón tay, thấu thị càn khôn..."}
                  </span>
                </div>
                <p className="text-[11px] text-amber-100/70 italic drop-shadow">
                  {divinationMode === "natal"
                    ? "Đang liên kết Can Chi, Ngũ Hành & Cốt Cách Tiên Thiên"
                    : "Đang thẩm định Tứ Trụ Bát Tự & tương tác Lưu Nhật"}
                </p>
              </div>
            )}
          </div>

          {/* 2. POPUP SLIDE-UP DRAWER (Trượt đẩy từ dưới lên chiếm 74% chiều cao khi có kết quả) */}
          {divinationReady && (
            <div className="absolute bottom-0 inset-x-0 z-30 transition-all duration-700 ease-out h-[74%] rounded-t-[28px] border-t-2 border-[#d4af37] bg-gradient-to-b from-[#101c2e] via-[#0d1624] to-[#070b14] p-4 shadow-[0_-20px_50px_rgba(0,0,0,0.98)] flex flex-col animate-in slide-in-from-bottom duration-500">
              {/* Drag Handle Bar */}
              <div className="w-10 h-1 bg-amber-400/40 rounded-full mx-auto mb-2" />

              {/* Refined Centered Header Block */}
              <div className="text-center pb-2.5 border-b border-amber-500/25 mb-2.5 space-y-1">
                {/* Centered Pill Badge */}
                <div className="flex justify-center">
                  <span
                    className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[10px] font-bold shadow-sm shrink-0 whitespace-nowrap ${
                      divinationMode === "natal"
                        ? "bg-[#0b1626] border border-amber-500/40 text-amber-300"
                        : "bg-[#061e1a] border border-emerald-500/50 text-emerald-300"
                    }`}
                  >
                    {divinationMode === "natal" ? "✨ TỨ TRỤ TIÊN THIÊN" : "✨ BÁT TỰ THỰC CHIẾN"}
                  </span>
                </div>

                {/* Main Title */}
                <h4 className="text-[15px] font-bold text-amber-200 font-serif tracking-wide flex items-center justify-center gap-1.5 pt-0.5">
                  <span>📜</span>
                  <span>
                    {divinationMode === "natal"
                      ? "Lá Số Bản Mệnh Khởi Khái"
                      : "Bạch Hạc Tiên Sinh Luận Giải"}
                  </span>
                </h4>

                {/* Subtitle */}
                <p className="text-[11.5px] text-slate-300 font-medium px-2 leading-tight">
                  {divinationMode === "natal"
                    ? `${profile?.fullName} · ${profile?.elementDetail} (Hành ${profile?.element}) · ${profile?.zodiacSign}`
                    : currentQuestion}
                </p>
              </div>

              {/* Content Area (Scrollable, font size to hơn 1 cỡ: 12.5px, giãn dòng thoáng) */}
              <div className="flex-1 overflow-y-auto space-y-3 text-[12.5px] leading-relaxed text-slate-100 pr-1 font-sans">
                {divinationMode === "natal" && profile ? (
                  (() => {
                    const lore = getElementLore(profile.element);
                    return (
                      <>
                        {/* 4 Trụ Bát Tự Card */}
                        <div className="bg-[#0b1626]/90 p-3 rounded-xl border border-amber-500/30">
                          <div className="text-[11px] text-amber-300 font-bold uppercase tracking-wider mb-2 flex items-center justify-between">
                            <span>Tứ Trụ Bát Tự</span>
                            <span className="text-[9.5px] text-slate-400 font-normal">(Năm · Tháng · Ngày · Giờ)</span>
                          </div>
                          <div className="grid grid-cols-4 gap-2 text-center">
                            <div className="bg-[#070e1a] p-2 rounded-lg border border-[#1e3a5f]">
                              <div className="text-[10px] text-slate-400">Năm</div>
                              <div className="text-xs font-bold text-amber-200 mt-0.5">{profile.canChiYear}</div>
                            </div>
                            <div className="bg-[#070e1a] p-2 rounded-lg border border-[#1e3a5f]">
                              <div className="text-[10px] text-slate-400">Tháng</div>
                              <div className="text-xs font-bold text-amber-200 mt-0.5">{profile.canChiMonth}</div>
                            </div>
                            <div className="bg-[#070e1a] p-2 rounded-lg border border-[#1e3a5f]">
                              <div className="text-[10px] text-slate-400">Ngày</div>
                              <div className="text-xs font-bold text-amber-200 mt-0.5">{profile.canChiDay}</div>
                            </div>
                            <div className="bg-[#070e1a] p-2 rounded-lg border border-[#1e3a5f]">
                              <div className="text-[10px] text-slate-400">Giờ</div>
                              <div className="text-xs font-bold text-amber-200 mt-0.5">{profile.canChiHour || "Chưa rõ"}</div>
                            </div>
                          </div>
                        </div>

                        {/* Cốt cách khí mệnh */}
                        <div className="bg-[#0b1626]/80 p-3 rounded-xl border border-amber-500/20">
                          <div className="font-bold text-amber-300 flex items-center gap-1.5 mb-1 text-[13px]">
                            <span>🌟</span>
                            <span>Cốt Cách Khí Mệnh ({profile.elementDetail})</span>
                          </div>
                          <p className="text-slate-200">{lore.nature}</p>
                        </div>

                        {/* Thế mạnh & Tiết chế */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-[#091522]/90 p-2.5 rounded-xl border border-emerald-500/30">
                            <div className="font-bold text-emerald-300 flex items-center gap-1 mb-1 text-[12px]">
                              <span>⚡</span>
                              <span>Thế Mạnh</span>
                            </div>
                            <p className="text-[11.5px] text-slate-300">{lore.strength}</p>
                          </div>
                          <div className="bg-[#091522]/90 p-2.5 rounded-xl border border-rose-500/30">
                            <div className="font-bold text-rose-300 flex items-center gap-1 mb-1 text-[12px]">
                              <span>⚠️</span>
                              <span>Tiết Chế</span>
                            </div>
                            <p className="text-[11.5px] text-slate-300">{lore.caution}</p>
                          </div>
                        </div>

                        {/* Gốc rễ dưỡng sinh */}
                        <div className="bg-[#0b1626]/80 p-3 rounded-xl border border-cyan-500/30">
                          <div className="font-bold text-cyan-300 flex items-center gap-1.5 mb-1 text-[12.5px]">
                            <span>🌿</span>
                            <span>Gốc Rễ Dưỡng Sinh Tạng Phủ</span>
                          </div>
                          <p className="text-[12px] text-slate-300">{lore.health}</p>
                        </div>
                      </>
                    );
                  })()
                ) : (
                  <div className="whitespace-pre-line font-sans leading-relaxed text-[12.5px] text-slate-100">
                    {divinationResult}
                  </div>
                )}
              </div>

              {/* Bottom Action Button */}
              <div className="pt-2.5 mt-2 border-t border-slate-700/50">
                {divinationMode === "natal" ? (
                  <button
                    type="button"
                    onClick={handleProceedToDailyFromModal}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#d4af37] via-[#f59e0b] to-[#b45309] text-slate-950 font-bold text-xs shadow-lg hover:brightness-110 active:scale-98 transition uppercase font-serif"
                  >
                    XEM LỜI NHẮN HÔM NAY (🪙 NHẬN +20 XU) →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDivinationActive(false)}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#d4af37] via-[#f59e0b] to-[#b45309] text-slate-950 font-bold text-xs shadow-lg hover:brightness-110 active:scale-98 transition uppercase font-serif"
                  >
                    ĐÃ THẤU HIỂU · TRỞ VỀ THIÊN CƠ CÁC
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}</div>
  );
}
