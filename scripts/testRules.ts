/**
 * Kiểm thử luật cờ & các trường hợp đặc biệt mà ứng dụng dựa vào (chess.js + lib/chessUtils).
 * Chạy: npm run test:rules
 */
import { Chess } from 'chess.js';
import { gameEndState, replay, withTurn, uciLineToSan, formatLine, materialBalance } from '../src/lib/chessUtils';
import { classify, evalToCp, moveAccuracy, winPercent } from '../src/lib/analysis';
import { updateElo, computeStreak, todayKey } from '../src/lib/rating';

let pass = 0, fail = 0;
function t(name: string, cond: boolean) {
  if (cond) pass++; else { fail++; console.log('✗', name); }
}
const has = (fen: string, san: string) => new Chess(fen).moves().includes(san);

// Nhập thành
t('O-O hợp lệ', has('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'O-O'));
t('O-O-O hợp lệ', has('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'O-O-O'));
t('Không nhập thành qua ô bị tấn công', !has('r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1', 'O-O'));
t('Không nhập thành khi bị chiếu', !has('4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1', 'O-O'));
t('Không nhập thành khi mất quyền', !has('r3k2r/8/8/8/8/8/8/R3K2R w Qkq - 0 1', 'O-O'));
t('Không nhập thành khi có quân chắn', !has('r3k2r/8/8/8/8/8/8/R3KN1R w KQkq - 0 1', 'O-O'));
const castled = replay('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', ['O-O']);
t('Xe nhảy sang f1 sau O-O', castled.get('f1')?.type === 'r' && castled.get('g1')?.type === 'k');
// Bắt qua đường
t('En passant có sẵn', has('k7/8/8/3pP3/8/8/8/7K w - d6 0 1', 'exd6'));
const ep = replay('k7/3p4/8/4P3/8/8/8/7K b - - 0 1', ['d5', 'exd6']);
t('En passant loại Tốt d5', !ep.get('d5') && ep.get('d6')?.type === 'p');
const late = replay('k7/3p4/8/4P3/8/8/8/K7 b - - 0 1', ['d5', 'Ka2', 'Kb8']);
t('Mất quyền en passant nếu không bắt ngay', !late.moves().includes('exd6'));
// Phong cấp
const promo = new Chess('k7/4P3/8/8/8/8/8/7K w - - 0 1').moves({ verbose: true }).filter((m) => m.promotion);
t('4 lựa chọn phong cấp', promo.length === 4);
t('Phong Mã chiếu', new Chess('8/4P1k1/3q4/8/8/8/7P/6K1 w - - 0 1').moves().includes('e8=N+'));
// Chiếu hết / hết nước / hòa
t('Chiếu hết hàng cuối', gameEndState(replay('6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1', ['Rd8#'])).over);
const st = gameEndState(new Chess('k7/2Q5/1K6/8/8/8/8/8 b - - 0 1'));
t('Hết nước = hòa', st.over && st.result === '1/2-1/2');
const ins = gameEndState(new Chess('8/8/4k3/8/8/3NK3/8/8 w - - 0 1'));
t('Không đủ quân = hòa', ins.over && ins.result === '1/2-1/2');
const rep = replay('4k3/8/8/8/8/8/8/4K2R w - - 0 1', ['Kf1', 'Kf8', 'Ke1', 'Ke8', 'Kf1', 'Kf8', 'Ke1', 'Ke8']);
t('Lặp lại 3 lần = hòa', gameEndState(rep).over);
const fifty = gameEndState(new Chess('4k3/8/8/8/8/8/8/4K2R w - - 100 80'));
t('Luật 50 nước', fifty.over && fifty.result === '1/2-1/2');
const fool = replay(new Chess().fen(), ['f3', 'e5', 'g4', 'Qh4#']);
const fe = gameEndState(fool);
t("Fool's mate: Đen thắng", fe.over && fe.result === '0-1');
// Ghim tuyệt đối
t('Quân bị ghim không được đi', !new Chess('4k3/8/8/4n3/8/8/8/4R1K1 b - - 0 1').moves({ square: 'e5' }).length);
// Tiện ích
t('withTurn đổi lượt', withTurn('k7/8/8/8/8/8/8/K7 w - - 0 1', 'b').split(' ')[1] === 'b');
t('uciLineToSan', uciLineToSan(new Chess().fen(), ['e2e4', 'e7e5', 'g1f3']).join(' ') === 'e4 e5 Nf3');
t('formatLine đen đi trước', formatLine('k7/8/8/8/8/8/8/K7 b - - 0 12', ['Kb7', 'Kb1']) === '12… Kb7 13. Kb1');
t('Cân bằng vật chất', materialBalance(new Chess('k7/8/8/8/8/8/8/KQ6 w - - 0 1')) === 9);
// Phân tích
t('winPercent(0)=50', Math.abs(winPercent(0) - 50) < 1e-9);
t('winPercent đơn điệu', winPercent(300) > winPercent(100));
t('Độ chính xác 100 khi không mất', moveAccuracy(60, 60) > 99.9);
t('Phân loại blunder', classify(25, false, false) === 'blunder');
t('Phân loại best', classify(0, true, false) === 'best');
t('Mate cp', evalToCp({ mate: 3 }) > 9000 && evalToCp({ mate: -2 }) < -9000);
// Elo & streak
t('Thắng đối thủ mạnh tăng Elo', updateElo(1000, 1400, 1, 50) > 1000);
t('Thua đối thủ yếu giảm Elo', updateElo(1000, 600, 0, 50) < 1000);
t('Streak 0 khi chưa học', computeStreak([]) === 0);
t('Streak hôm nay', computeStreak([todayKey()]) === 1);

console.log(`\n${pass} đạt, ${fail} lỗi`);
process.exit(fail ? 1 : 0);
