export interface FurnitureShopItem {
  id: string;
  nameVi: string;
  nameEn: string;
  room: "living" | "bedroom" | "kitchen";
  roomLabel: string;
  roomLabelEn: string;
  priceCoins: number;
  descVi: string;
  descEn: string;
  isUnlockedDefault?: boolean;
}

export const FURNITURE_CATALOG: FurnitureShopItem[] = [
  {
    id: "sofa_luxury",
    nameVi: "Sofa Hoàng Gia Êm Ái",
    nameEn: "Plush Royal Sofa",
    room: "living",
    roomLabel: "Phòng Khách",
    roomLabelEn: "Living Room",
    priceCoins: 0,
    descVi: "Sofa bọc nhung cao cấp, nâng đỡ cột sống sau ngày dài thám hiểm.",
    descEn: "Velvet-upholstered luxury sofa supporting spinal posture after long explorations.",
    isUnlockedDefault: true,
  },
  {
    id: "table_coffee",
    nameVi: "Bàn Trà Gỗ Sồi Alpine",
    nameEn: "Alpine Oak Tea Table",
    room: "living",
    roomLabel: "Phòng Khách",
    roomLabelEn: "Living Room",
    priceCoins: 50,
    descVi: "Bàn trà mộc mạc để nhâm nhi tách trà thảo mộc ấm trước khi ngủ.",
    descEn: "Rustic oak tea table for sipping warm herbal infusions before bedtime.",
  },
  {
    id: "fireplace_stone",
    nameVi: "Lò Sưởi Đá Nguyên Khối",
    nameEn: "Monolith Stone Fireplace",
    room: "living",
    roomLabel: "Phòng Khách",
    roomLabelEn: "Living Room",
    priceCoins: 80,
    descVi: "Lò sưởi củi thông tí tách sưởi ấm toàn bộ căn phòng gỗ tuyết.",
    descEn: "Crackling pine-wood hearth warming the entire snowy timber chalet.",
  },
  {
    id: "piano_grand",
    nameVi: "Đàn Grand Piano Cổ Điển",
    nameEn: "Classic Grand Piano",
    room: "living",
    roomLabel: "Phòng Khách",
    roomLabelEn: "Living Room",
    priceCoins: 120,
    descVi: "Đàn dương cầm tấu lên những bản nhạc êm dịu giúp thư giãn não bộ.",
    descEn: "Acoustic grand piano playing soothing melodies to calm the mind.",
  },
  {
    id: "painting_fireplace",
    nameVi: "Tranh Sơn Dầu Dãy Núi Tuyết",
    nameEn: "Snowy Alps Oil Painting",
    room: "living",
    roomLabel: "Phòng Khách",
    roomLabelEn: "Living Room",
    priceCoins: 40,
    descVi: "Khung tranh phong cảnh nguyên bản mang lại cảm giác bình yên, tĩnh tại.",
    descEn: "Original alpine landscape artwork bringing serenity and visual calm.",
  },
  {
    id: "bed_master",
    nameVi: "Giường Ngủ Master Dưỡng Sinh",
    nameEn: "Master Wellness Bed",
    room: "bedroom",
    roomLabel: "Phòng Ngủ",
    roomLabelEn: "Bedroom",
    priceCoins: 100,
    descVi: "Nệm cao su thiên nhiên nâng đỡ hoàn hảo, xua tan đau lưng và mất ngủ.",
    descEn: "Natural latex mattress offering orthopedic support for deep, restful sleep.",
  },
  {
    id: "plant_pot_alps",
    nameVi: "Chậu Thông Lùn Thanh Lọc",
    nameEn: "Purifying Dwarf Pine",
    room: "living",
    roomLabel: "Phòng Khách",
    roomLabelEn: "Living Room",
    priceCoins: 30,
    descVi: "Cây xanh bản địa tiết ra phytoncide giúp thanh lọc không khí trong lành.",
    descEn: "Native evergreen releasing phytoncides to naturally purify indoor air.",
  },
  {
    id: "lantern_hanging",
    nameVi: "Đèn Chùm Pha Lê Ấm Áp",
    nameEn: "Warm Amber Chandelier",
    room: "kitchen",
    roomLabel: "Bếp Ăn",
    roomLabelEn: "Kitchen",
    priceCoins: 60,
    descVi: "Ánh sáng vàng dịu dàng không gây chói mắt, giữ gìn giấc ngủ ngon.",
    descEn: "Soft glare-free amber glow preserving natural melatonin and sleep hygiene.",
  },
];
