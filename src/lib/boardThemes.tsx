import type { ReactElement } from 'react';
import type { BoardTheme, PieceSet } from '../state/types';

export const BOARD_THEMES: Record<BoardTheme, { name: string; light: string; dark: string; frame: string }> = {
  green: { name: 'Xanh rừng', light: '#eeeed2', dark: '#6f9a57', frame: '#184a33' },
  wood: { name: 'Gỗ sồi', light: '#f0d9b5', dark: '#b58863', frame: '#6c4726' },
  walnut: { name: 'Óc chó', light: '#e8cfa6', dark: '#8a5a33', frame: '#3a2718' },
  slate: { name: 'Đá xanh', light: '#dee3e6', dark: '#8ca2ad', frame: '#2f4450' },
  marble: { name: 'Cẩm thạch', light: '#f3f1ec', dark: '#a7a39a', frame: '#4b4943' },
};

export const PIECE_SETS: Record<PieceSet, string> = {
  classic: 'Cổ điển',
  glyph: 'Staunton gỗ',
  outline: 'Tối giản',
};

const GLYPH: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
const OUTLINE: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' };

type PieceRenderer = (args: { squareWidth: number }) => ReactElement;

function glyphPiece(code: string, set: PieceSet): PieceRenderer {
  const white = code[0] === 'w';
  const type = code[1];
  return ({ squareWidth }) => {
    const useOutline = set === 'outline' && white;
    const ch = useOutline ? OUTLINE[type] : GLYPH[type];
    const fill = set === 'glyph' ? (white ? '#fbf3e4' : '#3a2718') : white ? '#1b1b1b' : '#1b1b1b';
    const stroke = set === 'glyph' ? (white ? '#6c4726' : '#d4b07c') : white ? 'none' : 'none';
    return (
      <svg width={squareWidth} height={squareWidth} viewBox="0 0 100 100" style={{ display: 'block' }} aria-hidden>
        <text
          x="50"
          y="54"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={type === 'P' ? 78 : 86}
          fontFamily='"Segoe UI Symbol","Noto Sans Symbols 2","DejaVu Sans","Apple Symbols",serif'
          fill={fill}
          stroke={stroke}
          strokeWidth={set === 'glyph' ? 2.4 : 0}
          paintOrder="stroke"
          style={{ filter: set === 'glyph' ? 'drop-shadow(0 1.5px 1px rgba(0,0,0,.35))' : undefined, fontVariantEmoji: 'text' } as React.CSSProperties}
        >
          {ch + '︎'}
        </text>
      </svg>
    );
  };
}

const cache = new Map<PieceSet, Record<string, PieceRenderer> | undefined>();

export function customPiecesFor(set: PieceSet): Record<string, PieceRenderer> | undefined {
  if (set === 'classic') return undefined;
  if (!cache.has(set)) {
    const out: Record<string, PieceRenderer> = {};
    for (const c of ['w', 'b']) for (const t of 'KQRBNP') out[c + t] = glyphPiece(c + t, set);
    cache.set(set, out);
  }
  return cache.get(set);
}
