import { useState } from 'react';
import Board from '../components/Board';
import { PageHeader, Segmented } from '../components/ui';
import { BOARD_THEMES, PIECE_SETS } from '../lib/boardThemes';
import { useProgress } from '../state/ProgressContext';
import { isCloudEnabled } from '../lib/supabase';
import type { BoardTheme, PieceSet } from '../state/types';

export default function SettingsPage() {
  const { data, setSettings, update, user, signIn, signUp, signOut, sync, syncError, resetProgress } = useProgress();
  const s = data.settings;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const auth = async (kind: 'in' | 'up') => {
    setBusy(true);
    const err = kind === 'in' ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    setMsg(err ?? (kind === 'up' ? 'Đã tạo tài khoản. Nếu dự án Supabase yêu cầu xác nhận email, hãy kiểm tra hộp thư rồi đăng nhập.' : 'Đăng nhập thành công.'));
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'chess-academy-progress.json';
    a.click();
  };

  return (
    <div>
      <PageHeader title="Tài khoản & cài đặt" />
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <div className="space-y-5">
          <div className="card p-5 space-y-3">
            <div className="label">Tài khoản</div>
            <label className="block text-sm">Tên hiển thị
              <input className="input mt-1" value={data.displayName} maxLength={32} onChange={(e) => update((d) => ({ ...d, displayName: e.target.value || 'Kỳ thủ' }))} />
            </label>
            {!isCloudEnabled && (
              <p className="text-sm text-[#5f6f66] rounded-xl bg-[#f7f4ec] p-3">
                Đang chạy ở <b>chế độ cục bộ</b>: tiến độ được lưu trong trình duyệt này. Để đồng bộ giữa nhiều thiết bị, cấu hình <code>VITE_SUPABASE_URL</code> và <code>VITE_SUPABASE_ANON_KEY</code> (xem README).
              </p>
            )}
            {isCloudEnabled && user && (
              <div className="text-sm space-y-2">
                <div>Đã đăng nhập: <b>{user.email}</b></div>
                <div className="text-xs text-[#6b7a72]">Trạng thái đồng bộ: {sync}{syncError ? ` – ${syncError}` : ''}</div>
                <button className="btn-ghost btn-sm" onClick={signOut}>Đăng xuất</button>
              </div>
            )}
            {isCloudEnabled && !user && (
              <div className="space-y-2">
                <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <input className="input" type="password" placeholder="Mật khẩu (≥ 6 ký tự)" value={password} onChange={(e) => setPassword(e.target.value)} />
                <div className="flex gap-2">
                  <button className="btn-primary btn-sm" disabled={busy || !email || password.length < 6} onClick={() => auth('in')}>Đăng nhập</button>
                  <button className="btn-ghost btn-sm" disabled={busy || !email || password.length < 6} onClick={() => auth('up')}>Tạo tài khoản</button>
                </div>
                <p className="text-xs text-[#6b7a72]">Lần đăng nhập đầu tiên, tiến độ khách trên máy này sẽ được chuyển vào tài khoản.</p>
              </div>
            )}
            {msg && <p className="text-sm text-forest-800">{msg}</p>}
          </div>

          <div className="card p-5 space-y-4">
            <div className="label">Bàn cờ</div>
            <div>
              <div className="text-sm mb-2">Màu ô</div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(BOARD_THEMES) as BoardTheme[]).map((t) => (
                  <button key={t} onClick={() => setSettings({ boardTheme: t })} className={`rounded-xl p-1 border-2 ${s.boardTheme === t ? 'border-forest-600' : 'border-transparent'}`} title={BOARD_THEMES[t].name}>
                    <div className="grid grid-cols-2 w-12 h-12 rounded-lg overflow-hidden">
                      <div style={{ background: BOARD_THEMES[t].light }} /><div style={{ background: BOARD_THEMES[t].dark }} />
                      <div style={{ background: BOARD_THEMES[t].dark }} /><div style={{ background: BOARD_THEMES[t].light }} />
                    </div>
                    <div className="text-[10px] mt-1">{BOARD_THEMES[t].name}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-sm mb-2">Bộ quân cờ</div>
              <Segmented value={s.pieceSet} onChange={(v: PieceSet) => setSettings({ pieceSet: v })} options={(Object.keys(PIECE_SETS) as PieceSet[]).map((p) => ({ value: p, label: PIECE_SETS[p] }))} />
            </div>
            <div className="grid sm:grid-cols-2 gap-2 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-forest-700" checked={s.showCoordinates} onChange={(e) => setSettings({ showCoordinates: e.target.checked })} /> Hiện tọa độ</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-forest-700" checked={s.showLegalMoves} onChange={(e) => setSettings({ showLegalMoves: e.target.checked })} /> Hiện nước đi hợp lệ</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-forest-700" checked={s.sound} onChange={(e) => setSettings({ sound: e.target.checked })} /> Âm thanh</label>
            </div>
            <label className="block text-sm">Tốc độ hoạt ảnh: {s.animationMs} ms
              <input type="range" min={0} max={600} step={50} value={s.animationMs} onChange={(e) => setSettings({ animationMs: Number(e.target.value) })} className="w-full accent-forest-700" />
            </label>
          </div>

          <div className="card p-5 space-y-2">
            <div className="label">Dữ liệu</div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost btn-sm" onClick={exportData}>⬇ Xuất tiến độ (JSON)</button>
              <button className="btn-ghost btn-sm text-red-700" onClick={() => { if (confirm('Xóa toàn bộ tiến độ? Không thể hoàn tác.')) resetProgress(); }}>Xóa tiến độ</button>
            </div>
          </div>
        </div>
        <div className="card p-5">
          <div className="label mb-3">Xem trước</div>
          <Board id="preview" fen="r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3" lastMove={['f1', 'b5']} />
        </div>
      </div>
    </div>
  );
}
