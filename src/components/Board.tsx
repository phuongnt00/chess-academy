import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess, type Square, type PieceSymbol } from 'chess.js';
import { useProgress } from '../state/ProgressContext';
import { BOARD_THEMES, customPiecesFor } from '../lib/boardThemes';
import { findKing, withTurn } from '../lib/chessUtils';
import type { ArrowSpec } from '../data/lessons/types';

export interface BoardMove {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
}

export interface SquareMark {
  square: string;
  color: string;
  symbol: string;
}

interface Props {
  id?: string;
  fen: string;
  orientation?: 'white' | 'black';
  /** Màu được phép di chuyển. 'none' = chỉ xem. */
  movable?: 'w' | 'b' | 'both' | 'none';
  /** Chế độ tự do: luôn cho bên `movable` đi (dùng trong bài học cách đi của quân). */
  free?: boolean;
  onMove?: (m: BoardMove) => boolean | void;
  lastMove?: [string, string] | null;
  arrows?: ArrowSpec[];
  highlights?: string[];
  /** Hiển thị chấm động tại các ô mà quân ở ô này đi được. */
  showMovesFrom?: string;
  marks?: SquareMark[];
  hintSquare?: string | null;
  className?: string;
}

const PROMO: PieceSymbol[] = ['q', 'r', 'b', 'n'];
const PROMO_ICON: Record<string, string> = { q: '♛', r: '♜', b: '♝', n: '♞' };

export default function Board({
  id = 'board',
  fen,
  orientation = 'white',
  movable = 'none',
  free = false,
  onMove,
  lastMove,
  arrows,
  highlights,
  showMovesFrom,
  marks,
  hintSquare,
  className,
}: Props) {
  const { data } = useProgress();
  const s = data.settings;
  const theme = BOARD_THEMES[s.boardTheme];
  const [selected, setSelected] = useState<Square | null>(null);
  const [promo, setPromo] = useState<{ from: Square; to: Square; color: 'w' | 'b' } | null>(null);

  useEffect(() => {
    setSelected(null);
    setPromo(null);
  }, [fen]);

  /** Thế cờ dùng để sinh nước hợp lệ (free mode: đặt lượt cho bên được đi). */
  const logic = useMemo(() => {
    try {
      const turn = new Chess(fen).turn();
      if (free && movable !== 'none' && movable !== 'both' && movable !== turn) return new Chess(withTurn(fen, movable));
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen, free, movable]);

  const canMoveColor = (c: 'w' | 'b') => {
    if (!logic || movable === 'none') return false;
    if (logic.turn() !== c) return false;
    return movable === 'both' || movable === c;
  };

  const legalFrom = (sq: Square) => {
    if (!logic) return [];
    return logic.moves({ square: sq, verbose: true }).filter((m) => !(free && m.captured === 'k'));
  };

  const tryMove = (from: Square, to: Square, promotion?: PieceSymbol): boolean => {
    if (!logic) return false;
    const piece = logic.get(from);
    if (!piece || !canMoveColor(piece.color)) return false;
    const moves = legalFrom(from).filter((m) => m.to === to);
    if (!moves.length) return false;
    if (moves.some((m) => m.promotion) && !promotion) {
      setPromo({ from, to, color: piece.color });
      return false;
    }
    setSelected(null);
    const res = onMove?.({ from, to, promotion });
    return res !== false;
  };

  const onPieceDrop = (from: Square, to: Square) => tryMove(from, to);

  const onSquareClick = (sq: Square) => {
    if (!logic || promo) return;
    const piece = logic.get(sq);
    if (selected) {
      if (sq === selected) return setSelected(null);
      if (legalFrom(selected).some((m) => m.to === sq)) {
        tryMove(selected, sq);
        return;
      }
    }
    if (piece && canMoveColor(piece.color) && legalFrom(sq).length) setSelected(sq);
    else setSelected(null);
  };

  const squareStyles = useMemo(() => {
    const st: Record<string, CSSProperties> = {};
    const add = (sq: string, style: CSSProperties) => (st[sq] = { ...(st[sq] ?? {}), ...style });
    if (lastMove) {
      add(lastMove[0], { backgroundColor: 'rgba(214, 190, 60, 0.42)' });
      add(lastMove[1], { backgroundColor: 'rgba(214, 190, 60, 0.55)' });
    }
    highlights?.forEach((h) => add(h, { boxShadow: 'inset 0 0 0 4px rgba(31,93,63,0.75)', backgroundColor: 'rgba(116,180,141,0.35)' }));
    if (hintSquare) add(hintSquare, { boxShadow: 'inset 0 0 0 4px rgba(168,116,58,0.95)' });
    try {
      const c = new Chess(fen);
      if (c.inCheck()) {
        const k = findKing(c, c.turn());
        if (k) add(k, { background: 'radial-gradient(circle, rgba(220,38,38,.85) 0%, rgba(220,38,38,.45) 45%, transparent 75%)' });
      }
    } catch {
      /* FEN minh họa */
    }
    const dotsFrom = selected ?? (showMovesFrom as Square | undefined);
    if (dotsFrom && logic && (selected ? s.showLegalMoves : true)) {
      if (selected) add(selected, { backgroundColor: 'rgba(31,93,63,0.45)' });
      const moves = showMovesFrom && !selected ? new Chess(withTurn(fen, logic.get(dotsFrom)?.color ?? 'w')).moves({ square: dotsFrom, verbose: true }) : legalFrom(dotsFrom);
      for (const m of moves) {
        add(
          m.to,
          m.captured
            ? { background: 'radial-gradient(circle, transparent 58%, rgba(24,74,51,.55) 60%)' }
            : { background: 'radial-gradient(circle, rgba(24,74,51,.55) 22%, transparent 24%)', animation: !selected ? 'pulseDot 1.4s ease-in-out infinite' : undefined },
        );
      }
    }
    return st;
  }, [fen, lastMove, highlights, hintSquare, selected, showMovesFrom, logic, s.showLegalMoves]);

  const markOverlay = marks?.length ? marks : null;

  return (
    <div className={`relative w-full select-none ${className ?? ''}`}>
      <div className="rounded-lg overflow-hidden shadow-card" style={{ border: `6px solid ${theme.frame}` }}>
        <Chessboard
          id={id}
          position={fen.split(' ')[0] === '8/8/8/8/8/8/8/8' ? {} : fen}
          boardOrientation={orientation}
          onPieceDrop={onPieceDrop}
          onSquareClick={onSquareClick}
          onPromotionCheck={() => false}
          isDraggablePiece={({ piece }) => canMoveColor(piece[0] as 'w' | 'b')}
          arePiecesDraggable={movable !== 'none'}
          customDarkSquareStyle={{ backgroundColor: theme.dark }}
          customLightSquareStyle={{ backgroundColor: theme.light }}
          customSquareStyles={squareStyles as never}
          customArrows={(arrows ?? []).map(([a, b, c]) => [a, b, c ?? 'rgba(31,93,63,0.75)']) as never}
          customPieces={customPiecesFor(s.pieceSet) as never}
          showBoardNotation={s.showCoordinates}
          animationDuration={s.animationMs}
          areArrowsAllowed
          customNotationStyle={{ fontWeight: '600', fontSize: '11px' }}
        />
      </div>
      {markOverlay && <MarksLayer marks={markOverlay} orientation={orientation} />}
      {promo && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 rounded-lg animate-pop">
          <div className="bg-white rounded-xl p-4 shadow-xl">
            <p className="text-sm font-semibold text-forest-800 mb-3 text-center">Phong cấp thành</p>
            <div className="flex gap-2">
              {PROMO.map((p) => (
                <button
                  key={p}
                  className="w-14 h-14 text-4xl rounded-lg border border-forest-100 hover:bg-forest-50 hover:border-forest-400 transition"
                  style={{ color: promo.color === 'w' ? '#1f2937' : '#111' }}
                  onClick={() => {
                    const { from, to } = promo;
                    setPromo(null);
                    tryMove(from, to, p);
                  }}
                  aria-label={`Phong ${p}`}
                >
                  {PROMO_ICON[p]}
                </button>
              ))}
            </div>
            <button className="mt-3 w-full text-xs text-gray-500 hover:text-gray-700" onClick={() => setPromo(null)}>
              Hủy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MarksLayer({ marks, orientation }: { marks: SquareMark[]; orientation: 'white' | 'black' }) {
  return (
    <div className="pointer-events-none absolute inset-[6px]">
      {marks.map((m) => {
        const file = m.square.charCodeAt(0) - 97;
        const rank = Number(m.square[1]) - 1;
        const col = orientation === 'white' ? file : 7 - file;
        const row = orientation === 'white' ? 7 - rank : rank;
        return (
          <div
            key={m.square + m.symbol}
            className="absolute flex items-center justify-center rounded-full text-white font-bold shadow"
            style={{
              left: `calc(${(col + 1) * 12.5}% - 13px)`,
              top: `calc(${row * 12.5}% - 7px)`,
              width: 22,
              height: 22,
              fontSize: 11,
              backgroundColor: m.color,
              border: '2px solid white',
            }}
          >
            {m.symbol}
          </div>
        );
      })}
    </div>
  );
}
