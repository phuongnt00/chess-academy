import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useProgress } from '../state/ProgressContext';
import { isCloudEnabled } from '../lib/supabase';
import { computeStreak } from '../lib/rating';
import { Modal } from './ui';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '◫' },
  { to: '/learn', label: 'Learn', icon: '♙' },
  { to: '/play', label: 'Play', icon: '♞' },
  { to: '/puzzles', label: 'Puzzles', icon: '✦' },
  { to: '/openings', label: 'Openings', icon: '📖' },
  { to: '/analysis', label: 'Analysis', icon: '⌕' },
  { to: '/progress', label: 'Progress', icon: '▲' },
];

export default function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { data, user, sync, newBadges, dismissBadges } = useProgress();
  const loc = useLocation();
  const streak = computeStreak(Object.keys(data.studySeconds).filter((k) => data.studySeconds[k] >= 60));

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === '/'}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white/15 text-white' : 'text-forest-100/80 hover:bg-white/10 hover:text-white'}`
          }
        >
          <span className="w-6 text-center text-base">{n.icon}</span>
          {n.label}
        </NavLink>
      ))}
    </nav>
  );

  const account = (
    <NavLink to="/settings" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/10">
      <div className="w-9 h-9 rounded-full bg-wood-300 text-forest-900 flex items-center justify-center font-bold">{data.displayName.slice(0, 1).toUpperCase()}</div>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-white truncate">{data.displayName}</div>
        <div className="text-[11px] text-forest-100/70 truncate">
          {user ? (sync === 'synced' ? '☁ Đã đồng bộ' : sync === 'syncing' ? '☁ Đang đồng bộ…' : sync === 'error' ? '⚠ Lỗi đồng bộ' : '☁') : isCloudEnabled ? 'Khách – bấm để đăng nhập' : 'Lưu trên thiết bị này'}
        </div>
      </div>
    </NavLink>
  );

  const brand = (
    <div className="flex items-center gap-2 px-2">
      <div className="w-9 h-9 rounded-xl bg-wood-300 flex items-center justify-center text-2xl text-forest-900">♞</div>
      <div>
        <div className="font-serif text-lg font-bold text-white leading-tight">Chess Academy</div>
        <div className="text-[11px] text-forest-100/70">Học · Chơi · Tiến bộ</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-full lg:flex">
      {/* Sidebar desktop */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col gap-6 bg-forest-800 p-4 bg-[radial-gradient(circle_at_20%_0%,#1f5d3f_0,#123a28_60%)]">
        {brand}
        {nav}
        <div className="mt-auto space-y-3">
          <div className="rounded-xl bg-white/10 p-3 text-white">
            <div className="text-[11px] text-forest-100/70">Chuỗi ngày học</div>
            <div className="text-xl font-bold">🔥 {streak} ngày</div>
          </div>
          {account}
        </div>
      </aside>

      {/* Top bar mobile/tablet */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between bg-forest-800 px-4 py-3">
        {brand}
        <button className="text-white text-2xl px-2" onClick={() => setOpen(true)} aria-label="Mở menu">☰</button>
      </header>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/40" onClick={() => setOpen(false)}>
          <div className="absolute right-0 top-0 bottom-0 w-64 bg-forest-800 p-4 flex flex-col gap-6" onClick={(e) => e.stopPropagation()}>
            {brand}
            {nav}
            <div className="mt-auto">{account}</div>
          </div>
        </div>
      )}

      <main key={loc.pathname} className="lg:ml-60 flex-1 px-4 py-5 md:px-8 md:py-8 max-w-[1400px]">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 bg-white border-t border-[#e6dfd2] md:hidden">
        {NAV.filter((n) => ['/', '/learn', '/play', '/puzzles', '/progress'].includes(n.to)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `flex flex-col items-center py-2 text-[10px] font-semibold ${isActive ? 'text-forest-700' : 'text-[#8a978f]'}`}>
            <span className="text-lg leading-none">{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="h-16 md:hidden" />

      <Modal open={newBadges.length > 0} onClose={dismissBadges} title="Huy hiệu mới!">
        <div className="space-y-3">
          {newBadges.map((b) => (
            <div key={b.id} className="flex items-center gap-3 rounded-xl bg-forest-50 p-3">
              <span className="text-3xl">{b.icon}</span>
              <div>
                <div className="font-semibold text-forest-900">{b.name}</div>
                <div className="text-xs text-[#5f6f66]">{b.description}</div>
              </div>
            </div>
          ))}
          <button className="btn-primary w-full" onClick={dismissBadges}>Tuyệt vời!</button>
        </div>
      </Modal>
    </div>
  );
}
