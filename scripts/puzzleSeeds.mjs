// Thế cờ gốc của puzzle. scripts/buildPuzzles.mjs dùng Stockfish để dựng đường giải đầy đủ
// (nước của đối phương = nước tốt nhất của engine) và kiểm tra tính duy nhất của lời giải.
// first: nước đầu (SAN) mong đợi – builder báo lỗi nếu Stockfish không đồng ý.
// plies: số nước của người giải (mặc định: đến khi chiếu hết, hoặc 1).
export const SEEDS = [
  // ── Mate in 1 ──
  { id: 'm1-01', fen: '6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1', first: 'Qd8#', rating: 600, title: 'Chiếu hết hàng cuối', explain: 'Hàng 8 không có quân bảo vệ, ba Tốt f7–g7–h7 nhốt chặt Vua Đen. Qd8# là mẫu chiếu hết hàng cuối kinh điển.' },
  { id: 'm1-02', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', first: 'Nf7#', rating: 750, title: 'Chiếu hết ngạt thở', explain: 'Vua h8 bị chính quân của mình (Xe g8, Tốt g7, h7) bao vây. Mã f7 chiếu – không có ô thoát, không thể bắt Mã. Đây là "smothered mate".' },
  { id: 'm1-03', fen: '6k1/5p1p/5BpQ/8/8/8/5PPP/6K1 w - - 0 1', first: 'Qg7#', rating: 700, title: 'Nụ hôn của Hậu', explain: 'Hậu đứng sát Vua ở g7, được Tượng f6 bảo vệ nên Vua không thể bắt. Mọi ô quanh Vua đều bị khống chế.' },
  { id: 'm1-04', fen: '7k/7p/5N2/8/8/8/8/6RK w - - 0 1', first: 'Rg8#', rating: 800, title: 'Chiếu hết Ả Rập', explain: 'Mẫu chiếu hết Ả Rập: Mã f6 bảo vệ Xe g8 và khóa ô h7; Xe chiếu theo hàng 8 và khóa cột g.' },
  { id: 'm1-05', fen: '3r2k1/4Pppp/8/8/8/8/8/6K1 w - - 0 1', first: 'exd8=Q#', rating: 750, title: 'Phong cấp chiếu hết', explain: 'Tốt e7 bắt Xe d8 và phong Hậu – chiếu theo hàng 8, Vua bị Tốt của mình chặn.' },
  { id: 'm1-06', fen: '6k1/5ppp/8/8/8/8/1r3PPP/6K1 b - - 0 1', first: 'Rb1#', rating: 600, title: 'Đen chiếu hết hàng cuối', explain: 'Lần này Đen tận dụng hàng 1 trống: Rb1# – Vua Trắng không có "lỗ thở".' },
  { id: 'm1-07', fen: '6k1/1b3ppp/8/8/8/5q2/5P1P/6K1 b - - 0 1', first: 'Qg2#', rating: 850, title: 'Hậu và Tượng trên đường chéo', explain: 'Tượng b7 bảo vệ ô g2 qua đường chéo dài. Hậu đứng sát Vua mà không thể bị bắt.' },
  { id: 'm1-08', fen: '5rk1/5p1p/5PpQ/8/8/8/8/6K1 w - - 0 1', first: 'Qg7#', rating: 650, title: 'Tốt hỗ trợ Hậu', explain: 'Tốt f6 bảo vệ ô g7. Hậu chiếu hết vì Vua bị Xe f8 và các Tốt của mình chặn.' },
  { id: 'm1-09', fen: '1k6/8/1K6/8/8/8/8/7R w - - 0 1', first: 'Rh8#', rating: 600, title: 'Xe và Vua', explain: 'Vua b6 khống chế a7, b7, c7; Xe chiếu theo hàng 8 – mẫu chiếu hết cơ bản bằng Xe.' },
  { id: 'm1-10', fen: '7k/5B2/6K1/8/8/8/8/2B5 w - - 0 1', first: 'Bb2#', rating: 900, title: 'Cặp Tượng', explain: 'Tượng f7 khống chế g8, Vua g6 khống chế g7 và h7. Tượng còn lại chiếu theo đường chéo lớn a1–h8.' },
  // ── Mate in 2 ──
  { id: 'm2-01', fen: '3r3k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1', first: 'Qg8+', rating: 1250, title: 'Thí Hậu – chiếu hết ngạt thở', explain: 'Qg8+! Vua không thể bắt Hậu vì Mã h6 bảo vệ g8, nên Xe buộc phải bắt. Sau đó Nf7# – Vua bị chính Xe g8 và các Tốt bao vây.' },
  { id: 'm2-02', fen: '2r4k/4N1pp/8/7Q/8/5R2/6PP/6K1 w - - 0 1', first: 'Qxh7+', rating: 1350, title: 'Chiếu hết Anastasia', explain: 'Qxh7+! Kxh7 buộc Vua ra h7, rồi Rh3# – Mã e7 khóa g8 và g6, Xe chiếu dọc cột h.' },
  { id: 'm2-03', fen: '3qr1k1/5ppp/8/8/Q7/8/5PPP/4R1K1 w - - 0 1', first: 'Qxe8+', rating: 1150, title: 'Quân bị quá tải', explain: 'Hậu d8 vừa phải bảo vệ Xe e8 vừa phải canh hàng cuối. Qxe8+ Qxe8 Rxe8# (Rxe8+ trước cũng thắng).' },
  { id: 'm2-04', fen: 'k7/8/8/8/8/8/8/K5RR w - - 0 1', first: 'Rg7', rating: 1000, title: 'Bậc thang hai Xe', explain: 'Một Xe cắt hàng 7, Xe kia chiếu hết ở hàng 8. Lưu ý: Vua Đen phải đi ...Kb8, rồi Rh8#.' },
  // ── Mate in 3+ ──
  { id: 'm3-01', fen: '3r3k/6pp/8/6N1/2Q5/8/6PP/5RK1 w - - 0 1', first: 'Nf7+', rating: 1650, title: 'Chiếu mở rồi chiếu hàng cuối', explain: 'Nf7+ Kg8 buộc Vua ra g8. Nxd8+ là chiếu mở: Mã rời f7 để Hậu c4 chiếu theo đường chéo, đồng thời ăn Xe d8 – quân duy nhất canh hàng cuối. Kh8 Rf8#.' },
  // ── Tactics ──
  { id: 't-01', fen: '6k1/5ppp/2q5/3N4/8/8/5PPP/6K1 w - - 0 1', first: 'Ne7+', plies: 2, rating: 1000, themes: ['fork'], title: 'Mã chĩa Vua và Hậu', explain: 'Ne7+ chiếu Vua g8 và tấn công Hậu c6 cùng lúc. Vua chạy, Mã ăn Hậu.' },
  { id: 't-02', fen: '6k1/5ppp/2n1n3/8/3P4/5N2/4BPPP/6K1 w - - 0 1', first: 'd5', plies: 1, rating: 1050, themes: ['fork'], title: 'Tốt chĩa đôi', explain: 'd5 tấn công đồng thời hai Mã c6 và e6. Mã không bắt được Tốt d5 – Đen mất một quân.' },
  { id: 't-03', fen: '4k3/8/3p4/4n3/8/8/5P2/4R1K1 w - - 0 1', first: 'f4', plies: 1, rating: 1150, themes: ['pin'], title: 'Tấn công quân bị ghim', explain: 'Mã e5 bị ghim tuyệt đối vào Vua e8. f4 tấn công nó bằng Tốt; Mã không thể chạy. Đừng đi Rxe5+? vì dxe5.' },
  { id: 't-04', fen: '8/8/2k4q/8/8/8/R7/6K1 w - - 0 1', first: 'Ra6+', plies: 2, rating: 1100, themes: ['skewer'], title: 'Xiên Vua và Hậu', explain: 'Ra6+ chiếu theo hàng 6. Vua buộc phải rời hàng, để lộ Hậu h6 phía sau.' },
  { id: 't-05', fen: '6q1/8/8/3k4/8/8/8/3B3K w - - 0 1', first: 'Bb3+', plies: 2, rating: 1200, themes: ['skewer'], title: 'Tượng xiên', explain: 'Vua d5 và Hậu g8 cùng nằm trên đường chéo a2–g8. Bb3+ buộc Vua rời đường chéo, rồi Bxg8.' },
  { id: 't-06', fen: '7k/8/2q5/4N3/8/8/1B6/6K1 w - - 0 1', first: 'Nxc6+', plies: 1, rating: 1100, themes: ['discoveredAttack'], title: 'Chiếu mở', explain: 'Mã rời e5 mở đường chéo cho Tượng b2 chiếu Vua h8, đồng thời ăn Hậu c6.' },
  { id: 't-07', fen: 'rq2k3/8/8/4B3/8/8/5PPP/4R1K1 w - - 0 1', first: 'Bxb8+', plies: 1, rating: 1200, themes: ['discoveredAttack'], title: 'Tượng ăn Hậu kèm chiếu mở', explain: 'Tượng e5 chắn đường Xe e1. Bxb8+ ăn Hậu và mở đường cho Xe chiếu Vua e8.' },
  { id: 't-08', fen: '3q1bk1/6p1/8/6N1/8/8/PP6/1K5R w - - 0 1', first: 'Rh8+', plies: 3, rating: 1550, themes: ['decoy', 'fork'], title: 'Dụ Vua vào ô chĩa', explain: 'Rh8+! Kxh8 kéo Vua vào h8, rồi Nf7+ chĩa Vua và Hậu d8. Trắng đổi Xe lấy Hậu.' },
  { id: 't-09', fen: 'r2q1rk1/pp3ppp/5n2/6B1/8/7Q/PP3PPP/RB3RK1 w - - 0 1', first: 'Bxf6', plies: 1, rating: 1450, themes: ['removeDefender'], title: 'Loại bỏ quân phòng thủ', explain: 'Mã f6 là quân duy nhất bảo vệ h7. Bxf6 – nếu Đen bắt lại, Qxh7# theo sau.' },
  { id: 't-10', fen: '8/8/8/2k3q1/8/8/8/R6K w - - 0 1', first: 'Ra5+', plies: 2, rating: 1050, themes: ['skewer'], title: 'Xiên theo hàng ngang', explain: 'Vua c5 và Hậu g5 cùng hàng 5. Ra5+ và Rxg5.' },
  { id: 't-11', fen: 'r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/4K2R w Kk - 0 1', first: 'Nc7+', plies: 2, rating: 1000, themes: ['fork'], title: 'Chĩa Vua và Xe', explain: 'Nc7+ chiếu Vua e8 và tấn công Xe a8.' },
  { id: 't-12', fen: 'r5k1/6pp/8/8/8/8/3Q2PP/6K1 w - - 0 1', first: 'Qd5+', plies: 2, rating: 1050, themes: ['fork'], title: 'Hậu chĩa đôi', explain: 'Qd5+ chiếu Vua g8 theo đường chéo và cùng lúc tấn công Xe a8 trên đường chéo còn lại. Vua chạy, Hậu ăn Xe.' },
  { id: 't-13', fen: '4q1k1/5ppp/8/8/4B3/8/5PPP/4R1K1 w - - 0 1', first: 'Bxh7+', plies: 2, rating: 1300, themes: ['discoveredAttack'], title: 'Thí Tượng – tấn công mở', explain: 'Bxh7+! Tượng chiếu Vua và đồng thời mở cột e cho Xe e1 tấn công Hậu e8. Đen phải lo thoát chiếu, Trắng ăn Hậu.' },
  { id: 'm3-02', fen: '8/8/8/8/k7/8/8/K5RR w - - 0 1', first: 'Rb1', rating: 1500, title: 'Hai Xe dồn Vua', explain: 'Rb1! nhốt Vua Đen ở cột a. Xe còn lại chuyển sang hàng 6 (Rh6) để khóa đường lên, rồi chiếu hết ở a6 – hai Xe phối hợp như bậc thang.' },
  // ── Endgame ──
  { id: 'e-01', fen: '8/8/8/4k3/8/8/3KP3/8 w - - 0 1', first: 'Ke3', plies: 1, rating: 1300, themes: ['endgame', 'opposition'], title: 'Thế đối mặt', explain: 'Ke3! chiếm đối mặt với Vua e5 mà vẫn giữ Tốt e2 còn "nước chờ". Sau ...Kd5 Kf4 hoặc ...Kf5 Kd4, Vua Trắng vượt lên trước Tốt. Kd3? Kd5! thì Đen giữ đối mặt và hòa.' },
  { id: 'e-02', fen: '6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1', first: 'b6', plies: 1, rating: 1600, themes: ['endgame', 'pawnBreakthrough'], title: 'Đột phá Tốt', explain: 'b6!! Nếu axb6 thì c6! bxc6 a6 và Tốt a phong cấp; nếu cxb6 thì a6! bxa6 c6. Ba Tốt thắng ba Tốt nhờ đòn đột phá.' },
  { id: 'e-04', fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', first: 'Qg7#', rating: 800, themes: ['endgame'], title: 'Đừng để hết nước', explain: 'Qg7# được Vua f6 bảo vệ. Cẩn thận: Qg6?? là hết nước – hòa.' },
];
