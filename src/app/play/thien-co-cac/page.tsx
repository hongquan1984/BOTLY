import React from "react";
import ThienCoCacGameView from "@/components/healthclues/thien-co-cac/ThienCoCacGameView";

export const metadata = {
  title: "Thiên Cơ Các - Bạch Hạc Tiên Sinh | HealthClues",
  description: "Khai mở bản mệnh, nhận lời nhắn mỗi ngày và cân bằng năng lượng ngũ hành.",
};

export default function ThienCoCacPage() {
  return (
    <main className="min-h-screen bg-[#070814] flex items-center justify-center p-2 sm:p-4">
      <ThienCoCacGameView />
    </main>
  );
}
