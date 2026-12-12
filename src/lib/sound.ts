/** Âm thanh tổng hợp bằng Web Audio (không cần file âm thanh). */
let ctx: AudioContext | null = null;

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0) {
  try {
    ctx = ctx ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur);
  } catch {
    /* trình duyệt không hỗ trợ */
  }
}

export type SoundKind = 'move' | 'capture' | 'check' | 'success' | 'error' | 'end';

export function playSound(kind: SoundKind, enabled: boolean) {
  if (!enabled) return;
  switch (kind) {
    case 'move': tone(420, 0.07, 'triangle', 0.09); break;
    case 'capture': tone(260, 0.1, 'square', 0.05); tone(180, 0.08, 'triangle', 0.06, 0.03); break;
    case 'check': tone(660, 0.12, 'sawtooth', 0.04); break;
    case 'success': tone(523, 0.12, 'sine', 0.08); tone(659, 0.12, 'sine', 0.08, 0.1); tone(784, 0.18, 'sine', 0.08, 0.2); break;
    case 'error': tone(220, 0.18, 'sawtooth', 0.04); break;
    case 'end': tone(392, 0.2, 'sine', 0.07); tone(523, 0.3, 'sine', 0.07, 0.18); break;
  }
}

export function soundForSan(san: string): SoundKind {
  if (san.includes('#')) return 'end';
  if (san.includes('+')) return 'check';
  if (san.includes('x')) return 'capture';
  return 'move';
}
