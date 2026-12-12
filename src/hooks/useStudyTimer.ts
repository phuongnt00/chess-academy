import { useEffect } from 'react';
import { useProgress } from '../state/ProgressContext';

/** Cộng thời gian học (mỗi 30 giây) khi trang đang mở và tab đang hiển thị. */
export function useStudyTimer(active = true) {
  const { addStudySeconds } = useProgress();
  useEffect(() => {
    if (!active) return;
    let last = Date.now();
    let idleSince = Date.now();
    const bump = () => (idleSince = Date.now());
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    const t = window.setInterval(() => {
      const now = Date.now();
      // chỉ tính khi tab hiển thị và người dùng có tương tác trong 5 phút gần nhất
      if (document.visibilityState === 'visible' && now - idleSince < 5 * 60_000) addStudySeconds(Math.round((now - last) / 1000));
      last = now;
    }, 30_000);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
    };
  }, [active, addStudySeconds]);
}
