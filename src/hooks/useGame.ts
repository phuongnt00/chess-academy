import { useCallback, useMemo, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import { START_FEN, gameEndState, type GameEnd } from '../lib/chessUtils';
import type { BoardMove } from '../components/Board';

export interface GameState {
  startFen: string;
  moves: string[]; // SAN
  future: string[]; // các nước đã undo (để redo)
}

export interface UseGame {
  state: GameState;
  chess: Chess;
  fen: string;
  history: Move[];
  lastMove: [string, string] | null;
  end: GameEnd;
  turn: 'w' | 'b';
  play: (m: BoardMove | string) => Move | null;
  undo: (plies?: number) => void;
  redo: (plies?: number) => void;
  reset: (fen?: string) => void;
  load: (s: GameState) => void;
}

/** Quản lý một ván cờ: lịch sử SAN, undo/redo, trạng thái kết thúc – luật do chess.js kiểm tra. */
export function useGame(initial?: GameState): UseGame {
  const [state, setState] = useState<GameState>(initial ?? { startFen: START_FEN, moves: [], future: [] });

  const chess = useMemo(() => {
    const c = new Chess(state.startFen);
    for (const san of state.moves) c.move(san);
    return c;
  }, [state.startFen, state.moves]);

  const history = useMemo(() => chess.history({ verbose: true }), [chess]);
  const last = history[history.length - 1];

  const play = useCallback(
    (m: BoardMove | string): Move | null => {
      const c = new Chess(chess.fen());
      let mv: Move;
      try {
        mv = typeof m === 'string' ? c.move(m) : c.move({ from: m.from, to: m.to, promotion: m.promotion });
      } catch {
        return null;
      }
      setState((s) => ({ ...s, moves: [...s.moves, mv.san], future: [] }));
      return mv;
    },
    [chess],
  );

  const undo = useCallback((plies = 1) => {
    setState((s) => {
      const n = Math.min(plies, s.moves.length);
      if (!n) return s;
      const removed = s.moves.slice(s.moves.length - n);
      return { ...s, moves: s.moves.slice(0, s.moves.length - n), future: [...removed, ...s.future] };
    });
  }, []);

  const redo = useCallback((plies = 1) => {
    setState((s) => {
      const n = Math.min(plies, s.future.length);
      if (!n) return s;
      return { ...s, moves: [...s.moves, ...s.future.slice(0, n)], future: s.future.slice(n) };
    });
  }, []);

  const reset = useCallback((fen = START_FEN) => setState({ startFen: fen, moves: [], future: [] }), []);
  const load = useCallback((s: GameState) => setState(s), []);

  return {
    state,
    chess,
    fen: chess.fen(),
    history,
    lastMove: last ? [last.from, last.to] : null,
    end: gameEndState(chess),
    turn: chess.turn(),
    play,
    undo,
    redo,
    reset,
    load,
  };
}

/** Xuất PGN có header. */
export function buildPgn(startFen: string, moves: string[], headers: Record<string, string>): string {
  const c = new Chess(startFen);
  for (const [k, v] of Object.entries(headers)) c.setHeader(k, v);
  if (startFen !== START_FEN) {
    c.setHeader('SetUp', '1');
    c.setHeader('FEN', startFen);
  }
  for (const m of moves) c.move(m);
  return c.pgn();
}
