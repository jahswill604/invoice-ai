import type { LaidOutPage, Prim } from '@/lib/invoice/layout';
import { PT_PER_MM, textBaseline } from '@/lib/invoice/layout';

const FAMILY = {
  Helvetica: 'Helvetica, Arial, sans-serif',
  Times: '"Times New Roman", Times, serif',
  Courier: '"Courier New", Courier, monospace',
} as const;

function Shape({ p }: { p: Prim }) {
  switch (p.t) {
    case 'rect':
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} fill={p.fill ?? 'none'} stroke={p.stroke ?? 'none'} strokeWidth={p.sw} />;
    case 'line':
      return <line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={p.stroke} strokeWidth={p.sw} />;
    case 'text': {
      const anchor = p.align === 'center' ? 'middle' : p.align === 'right' ? 'end' : 'start';
      const x = p.align === 'center' ? p.x + p.w / 2 : p.align === 'right' ? p.x + p.w : p.x;
      return (
        <text
          x={x}
          y={textBaseline({ y: p.y, size: p.size })}
          textAnchor={anchor}
          fill={p.color}
          fontSize={p.size / PT_PER_MM}
          fontFamily={FAMILY[p.family]}
          fontWeight={p.weight === 'bold' ? 700 : 400}
          style={{ whiteSpace: 'pre' }}
        >
          {p.text}
        </text>
      );
    }
    case 'image':
      return <image href={p.src} x={p.x} y={p.y} width={p.w} height={p.h} preserveAspectRatio='xMidYMid meet' />;
    case 'qr': {
      // Same geometry as the PDF: one empty cell of margin around the code.
      const n = p.modules.length || 1;
      const cell = p.size / (n + 2);
      return (
        <g>
          <rect x={p.x} y={p.y} width={p.size} height={p.size} fill='#ffffff' />
          {p.modules.flatMap((row, r) =>
            row.map((on, c) =>
              on ? (
                <rect key={`${r}-${c}`} x={p.x + (c + 1) * cell} y={p.y + (r + 1) * cell} width={cell} height={cell} fill='#000000' />
              ) : null,
            ),
          )}
        </g>
      );
    }
    default:
      return null;
  }
}

// Draws one laid-out page. The same drawing instructions are used for the PDF, so the two always match.
export function PagePreview({ page }: { page: LaidOutPage }) {
  return (
    <svg
      viewBox={`0 0 ${page.w} ${page.h}`}
      className='h-auto w-full rounded-lg border border-slate-200 bg-white shadow-sm'
      role='img'
      aria-label='Invoice preview'
    >
      {page.prims.map((p, i) => (
        <Shape key={i} p={p} />
      ))}
    </svg>
  );
}
