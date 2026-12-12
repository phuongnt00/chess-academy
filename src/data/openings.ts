/**
 * Thư viện khai cuộc. `side` là bên người học luyện tập.
 * Chú thích (comment) gắn với nước đi và được hiển thị trong chế độ khám phá & luyện tập.
 */
export interface OpeningMove {
  san: string;
  comment?: string;
}

export interface Opening {
  id: string;
  name: string;
  eco: string;
  family: string;
  side: 'w' | 'b';
  level: 'beginner' | 'intermediate' | 'advanced';
  description: string;
  ideas: string[];
  moves: OpeningMove[];
}

const m = (line: string, comments: Record<number, string> = {}): OpeningMove[] =>
  line.split(' ').map((san, i) => ({ san, comment: comments[i + 1] }));

export const OPENINGS: Opening[] = [
  {
    id: 'italian-giuoco',
    name: 'Italian Game – Giuoco Pianissimo',
    eco: 'C54',
    family: 'Italian Game',
    side: 'w',
    level: 'beginner',
    description: 'Khai cuộc cổ điển nhất: phát triển nhanh, Tượng c4 nhắm f7, xây dựng trung tâm chậm mà chắc với c3–d3.',
    ideas: ['Tượng c4 gây áp lực lên f7', 'c3 chuẩn bị d4 đúng thời điểm', 'a4 giành không gian và giữ đường lui cho Tượng', 'Đường vận động Mã b1–d2–f1–g3'],
    moves: m('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O a4 a6 Re1 Ba7', {
      1: 'Chiếm trung tâm, mở đường Hậu và Tượng f1.',
      3: 'Phát triển và tấn công Tốt e5.',
      5: 'Tượng chiếm đường chéo a2–g8, nhắm f7.',
      6: 'Đen đối xứng: Tượng nhắm f2.',
      7: 'Chuẩn bị d4 để lập trung tâm Tốt.',
      9: 'Phiên bản "Pianissimo": giữ e4 chắc chắn, chưa vội d4.',
      11: 'Nhập thành – Vua an toàn.',
      13: 'Giành không gian cánh Hậu, ngăn ...b5.',
      15: 'Xe hỗ trợ trung tâm, chuẩn bị d4.',
      16: 'Tượng lui về a7 an toàn, tránh bị đổi bởi Be3.',
    }),
  },
  {
    id: 'italian-two-knights',
    name: 'Italian – Two Knights (d3)',
    eco: 'C55',
    family: 'Italian Game',
    side: 'w',
    level: 'beginner',
    description: 'Đen phản công Tốt e4 ngay bằng ...Nf6. Trắng giữ thế vững với d3.',
    ideas: ['d3 bảo vệ e4, tránh các biến sắc bén Ng5', 'Re1, Nbd2–f1 như Giuoco', 'Tượng c4 có thể lui b3 khi bị ...Na5'],
    moves: m('e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3 Na5 Bb5 a6 Ba4 b5 Bc2', {
      6: 'Two Knights Defense: tấn công e4 ngay.',
      7: 'Bảo vệ e4 bình tĩnh.',
      14: 'Đuổi Tượng c4 – quân hoạt động nhất của Trắng.',
      15: 'Tượng vẫn tìm vị trí hoạt động.',
      19: 'Tượng về c2 – vẫn nhắm vào cánh Vua Đen.',
    }),
  },
  {
    id: 'ruy-closed',
    name: 'Ruy Lopez – Closed',
    eco: 'C84',
    family: 'Ruy Lopez',
    side: 'w',
    level: 'intermediate',
    description: 'Khai cuộc Tây Ban Nha: gây áp lực dài hạn lên Mã c6 – quân bảo vệ e5.',
    ideas: ['Bb5 gây áp lực lên quân bảo vệ e5', 'c3 + d4 xây trung tâm', 'h3 ngăn ...Bg4', 'Mã b1–d2–f1–g3 tham gia cánh Vua'],
    moves: m('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3', {
      5: 'Tượng tấn công Mã bảo vệ e5.',
      6: 'Morphy Defense: hỏi Tượng ngay.',
      7: 'Giữ đòn ghim, không đổi vội.',
      9: 'Nhập thành; Tốt e4 không thực sự bị đe dọa.',
      11: 'Bảo vệ e4, chuẩn bị Bxc6 + Nxe5.',
      12: 'Giải phóng Mã c6 khỏi áp lực.',
      15: 'Chuẩn bị d4 và tạo đường lui c2 cho Tượng.',
      17: 'Ngăn ...Bg4 ghim Mã f3 trước khi đẩy d4.',
    }),
  },
  {
    id: 'ruy-berlin',
    name: 'Ruy Lopez – Berlin Defense',
    eco: 'C67',
    family: 'Ruy Lopez',
    side: 'b',
    level: 'advanced',
    description: '"Bức tường Berlin" – Kramnik dùng để đánh bại Kasparov năm 2000. Đổi Hậu sớm, tàn cuộc vững chắc cho Đen.',
    ideas: ['Đen chấp nhận mất quyền nhập thành để có cặp Tượng', 'Tàn cuộc không Hậu rất vững', 'Trắng có thế đa số Tốt cánh Vua'],
    moves: m('e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8', {
      6: 'Berlin: phản công Tốt e4.',
      8: 'Đen ăn Tốt – Trắng sẽ lấy lại.',
      10: 'Mã lui, tấn công Tượng b5.',
      12: 'Bắt lại về phía trung tâm, mở đường Tượng c8.',
      14: 'Mã về f5 – vị trí phòng thủ chuẩn.',
      16: 'Vua d8 – tàn cuộc Berlin nổi tiếng.',
    }),
  },
  {
    id: 'scotch',
    name: 'Scotch Game',
    eco: 'C45',
    family: 'Open Game',
    side: 'w',
    level: 'intermediate',
    description: 'Trắng mở trung tâm ngay nước 3 – phát triển tự do, chơi chủ động.',
    ideas: ['d4 mở trung tâm sớm', 'Nxc6 làm Tốt Đen chồng', 'e5 giành không gian'],
    moves: m('e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4', {
      5: 'Mở trung tâm ngay.',
      7: 'Mã chiếm trung tâm.',
      9: 'Biến Mieses: đổi Mã, Tốt Đen bị chồng.',
      11: 'Đẩy Tốt đuổi Mã f6.',
      12: 'Ghim Tốt e5 vào Hậu.',
      15: 'Đuổi Mã d5 khỏi trung tâm.',
    }),
  },
  {
    id: 'qgd',
    name: "Queen's Gambit Declined",
    eco: 'D63',
    family: "Queen's Gambit",
    side: 'w',
    level: 'intermediate',
    description: 'Đen giữ vững d5 bằng ...e6. Thế cờ chiến lược kinh điển của các nhà vô địch thế giới.',
    ideas: ['c4 thách thức trung tâm từ cánh', 'Bg5 ghim Mã f6', 'Cột c nửa mở sau cxd5', 'Kế hoạch tấn công thiểu số b4–b5'],
    moves: m('d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6', {
      3: 'Gambit Hậu: thí Tốt c4 tạm thời.',
      4: 'Declined: giữ d5 vững chắc.',
      7: 'Ghim Mã f6 vào Hậu d8.',
      8: 'Gỡ ghim.',
      13: 'Xe chiếm cột c sẽ mở.',
      14: 'Củng cố d5, chuẩn bị ...dxc4 và ...Nd5.',
    }),
  },
  {
    id: 'qga',
    name: "Queen's Gambit Accepted",
    eco: 'D27',
    family: "Queen's Gambit",
    side: 'w',
    level: 'intermediate',
    description: 'Đen nhận Tốt c4 nhưng không giữ được nó; đổi lại Đen phát triển tự do.',
    ideas: ['Trắng lấy lại Tốt bằng Bxc4', 'Đen phản công trung tâm bằng ...c5', 'Trắng thường có Tốt d4 cô lập (IQP)'],
    moves: m('d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6', {
      4: 'Nhận Tốt.',
      5: 'Ngăn ...e5 giải phóng.',
      7: 'Mở đường Tượng f1 để lấy lại Tốt.',
      9: 'Lấy lại Tốt – cân bằng vật chất.',
      10: 'Phản công trung tâm d4.',
      12: 'Chuẩn bị ...b5 đuổi Tượng.',
    }),
  },
  {
    id: 'slav',
    name: 'Slav Defense',
    eco: 'D17',
    family: "Queen's Gambit",
    side: 'b',
    level: 'advanced',
    description: 'Giữ d5 bằng ...c6 để Tượng c8 có thể ra ngoài – vững chắc và linh hoạt.',
    ideas: ['...c6 không chặn Tượng c8', '...dxc4 rồi ...Bf5', 'Trắng chơi a4 để ngăn ...b5'],
    moves: m('d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4', {
      4: 'Slav: giữ d5 mà không khóa Tượng c8.',
      8: 'Nhận Tốt khi Trắng không còn e4 nhanh.',
      9: 'Ngăn ...b5 giữ Tốt.',
      10: 'Tượng ra ngoài trước khi ...e6.',
      14: 'Ghim Mã c3, kiểm soát e4.',
    }),
  },
  {
    id: 'london',
    name: 'London System',
    eco: 'D02',
    family: "Queen's Pawn",
    side: 'w',
    level: 'beginner',
    description: 'Hệ thống dễ học: Bf4, e3, c3, Nbd2 – cùng một cấu trúc trước hầu hết các phòng thủ.',
    ideas: ['Tượng f4 ra trước khi e3', 'Kim tự tháp Tốt c3–d4–e3', 'Tấn công cánh Vua bằng Ne5, Qf3 hoặc g4'],
    moves: m('d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3', {
      3: 'Tượng ra ngoài chuỗi Tốt.',
      5: 'Mở đường Tượng f1.',
      8: 'Đen phản công d4.',
      9: 'Củng cố d4: cấu trúc "kim tự tháp".',
      11: 'Mã d2 hỗ trợ e4 và giữ c3 trống cho Tốt.',
      13: 'Giữ Tượng, không cho đổi bằng ...Bxf4.',
      15: 'Tượng nhắm h7 – chuẩn bị nhập thành và tấn công.',
    }),
  },
  {
    id: 'sicilian-najdorf',
    name: 'Sicilian – Najdorf',
    eco: 'B90',
    family: 'Sicilian Defense',
    side: 'b',
    level: 'advanced',
    description: 'Biến sắc bén và giàu lý thuyết nhất của Sicilian – vũ khí của Fischer và Kasparov.',
    ideas: ['...a6 kiểm soát b5, chuẩn bị ...e5 hoặc ...b5', 'Đen có 2 Tốt trung tâm đấu 1', 'Phản công cột c'],
    moves: m('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6', {
      2: 'Sicilian: tranh d4 từ cánh, tạo thế mất cân bằng.',
      6: 'Đổi Tốt c lấy Tốt d – Đen có ưu thế trung tâm dài hạn.',
      8: 'Tấn công e4, buộc Nc3.',
      10: 'Najdorf: nước "khiêm tốn" nhưng đa năng.',
      12: 'Đuổi Mã khỏi d4, giành không gian trung tâm.',
      14: 'Phát triển, kiểm soát d5.',
    }),
  },
  {
    id: 'sicilian-dragon',
    name: 'Sicilian – Dragon',
    eco: 'B76',
    family: 'Sicilian Defense',
    side: 'b',
    level: 'advanced',
    description: 'Tượng g7 "phun lửa" trên đường chéo dài; hai bên thường nhập thành khác cánh.',
    ideas: ['Tượng fianchetto g7', 'Phản công cột c và đẩy ...b5', 'Trắng tấn công bằng Yugoslav Attack: f3, Qd2, O-O-O, h4–h5'],
    moves: m('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6', {
      10: 'Dragon: chuẩn bị Tượng g7.',
      12: 'Tượng trên đường chéo lớn a1–h8.',
      13: 'Yugoslav Attack: củng cố e4, chuẩn bị g4.',
      15: 'Chuẩn bị nhập thành xa.',
      16: 'Đen phát triển, chuẩn bị ...Bd7, ...Rc8.',
    }),
  },
  {
    id: 'sicilian-alapin',
    name: 'Sicilian – Alapin (c3)',
    eco: 'B22',
    family: 'Sicilian Defense',
    side: 'w',
    level: 'intermediate',
    description: 'Vũ khí chống Sicilian ít lý thuyết: c3 chuẩn bị d4 để lập trung tâm Tốt.',
    ideas: ['c3 chuẩn bị d4', 'e5 đuổi Mã', 'Tránh lý thuyết Open Sicilian'],
    moves: m('e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6', {
      3: 'Alapin: chuẩn bị d4.',
      4: 'Tấn công e4 ngay.',
      5: 'Đuổi Mã, giành không gian.',
      7: 'Lập trung tâm.',
      11: 'Bắt lại – Trắng có cặp Tốt trung tâm.',
      12: 'Đen phá Tốt e5.',
    }),
  },
  {
    id: 'french-advance',
    name: 'French – Advance',
    eco: 'C02',
    family: 'French Defense',
    side: 'b',
    level: 'intermediate',
    description: 'Trắng khóa trung tâm bằng e5; Đen tấn công gốc d4 của chuỗi Tốt.',
    ideas: ['...c5 tấn công gốc d4', '...Qb6 thêm áp lực lên d4 và b2', 'Phá chuỗi bằng ...f6 khi cần'],
    moves: m('e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4', {
      2: 'French: chuẩn bị ...d5.',
      5: 'Advance: khóa trung tâm, giành không gian.',
      6: 'Đánh vào gốc chuỗi Tốt d4.',
      8: 'Áp lực thứ hai lên d4.',
      10: 'Áp lực thứ ba lên d4, nhắm b2.',
      11: 'Chuẩn bị b4 giành không gian.',
      12: 'Khóa cánh Hậu, ngăn b4.',
    }),
  },
  {
    id: 'french-winawer',
    name: 'French – Winawer',
    eco: 'C18',
    family: 'French Defense',
    side: 'b',
    level: 'advanced',
    description: 'Đen ghim Mã c3 và sẵn sàng đổi Tượng để làm hỏng cấu trúc Tốt Trắng.',
    ideas: ['...Bb4 ghim Mã c3', 'Đổi Tượng lấy Mã → Tốt c chồng cho Trắng', 'Đen phản công cánh Hậu, Trắng tấn công cánh Vua'],
    moves: m('e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7', {
      6: 'Winawer: ghim Mã c3.',
      7: 'Khóa trung tâm.',
      8: 'Phá gốc d4.',
      9: 'Hỏi Tượng ngay.',
      10: 'Đổi Tượng – Trắng có cặp Tượng nhưng Tốt chồng.',
      12: 'Mã e7 linh hoạt (đi f5 hoặc c6).',
    }),
  },
  {
    id: 'caro-classical',
    name: 'Caro-Kann – Classical',
    eco: 'B19',
    family: 'Caro-Kann Defense',
    side: 'b',
    level: 'intermediate',
    description: 'Phòng thủ vững chắc: Tượng c8 ra f5 trước khi ...e6.',
    ideas: ['...c6 chuẩn bị ...d5 không khóa Tượng', 'Bf5–g6 trước khi ...e6', 'Cấu trúc Tốt không có điểm yếu'],
    moves: m('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7', {
      2: 'Caro-Kann: chuẩn bị ...d5.',
      6: 'Đổi Tốt trung tâm.',
      8: 'Tượng ra ngoài chuỗi Tốt.',
      9: 'Đuổi Tượng có nhịp độ.',
      11: 'Đe dọa h5 bẫy Tượng.',
      12: 'Tạo đường lui h7 cho Tượng.',
      16: 'Tượng lui về h7, vẫn kiểm soát đường chéo b1–h7.',
    }),
  },
  {
    id: 'caro-advance',
    name: 'Caro-Kann – Advance',
    eco: 'B12',
    family: 'Caro-Kann Defense',
    side: 'b',
    level: 'intermediate',
    description: 'Trắng giành không gian bằng e5; Đen phát triển Tượng ra f5 rồi phá bằng ...c5.',
    ideas: ['...Bf5 trước ...e6', '...c5 tấn công gốc d4 (mất một nhịp nhưng đáng)', 'Mã g8–e7–f5 hoặc c6'],
    moves: m('e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O Ne7', {
      5: 'Advance: giành không gian.',
      6: 'Tượng ra ngoài trước khi đóng bằng ...e6.',
      10: 'Phá gốc d4.',
      12: 'Hỗ trợ ...c5, không chặn Tốt f.',
      14: 'Mã e7 hướng về f5 hoặc c6.',
    }),
  },
  {
    id: 'kings-indian',
    name: "King's Indian Defense",
    eco: 'E97',
    family: "King's Indian",
    side: 'b',
    level: 'advanced',
    description: 'Đen nhường trung tâm rồi phản công: ...e5 và tấn công cánh Vua bằng ...f5.',
    ideas: ['Tượng g7 fianchetto', '...e5 tranh trung tâm', 'Sau d5: Đen tấn công cánh Vua (...Ne7, ...f5), Trắng tấn công cánh Hậu (c5)'],
    moves: m('d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7', {
      4: 'Chuẩn bị Tượng g7.',
      7: 'Trắng chiếm trung tâm lớn.',
      8: 'Đen chấp nhận – sẽ phản công sau.',
      12: 'Thách thức trung tâm.',
      14: 'Áp lực lên d4.',
      15: 'Khóa trung tâm – hai bên đua cánh.',
      16: 'Mã chuẩn bị ...f5 tấn công cánh Vua.',
    }),
  },
];

export function findOpening(id: string): Opening | undefined {
  return OPENINGS.find((o) => o.id === id);
}

/** Nhận diện khai cuộc từ chuỗi nước SAN (dài nhất trùng khớp). */
export function detectOpening(sans: string[]): { opening: Opening; depth: number } | null {
  let best: { opening: Opening; depth: number } | null = null;
  for (const o of OPENINGS) {
    let d = 0;
    while (d < o.moves.length && d < sans.length && o.moves[d].san === sans[d]) d++;
    if (d >= 4 && (!best || d > best.depth)) best = { opening: o, depth: d };
  }
  return best;
}
