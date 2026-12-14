import type { PlayLogEntry } from '../engine/types';

export type BigPlayKind =
  | 'SACK'
  | 'INTERCEPTION'
  | 'FUMBLE'
  | 'FOURTH_DOWN_STOP'
  | 'TOUCHDOWN'
  | 'FIELD_GOAL'
  | 'SAFETY';

export interface BigPlayVisualMeta {
  kind: BigPlayKind;
  badgeLabel: string;
  toastTitle: string;
  toastSubline?: string;
  badgeClass: string;
  cardClass: string;
  toastClass: string;
  glowColor: string;
  glowSoft: string;
  suppressedTagLabels: string[];
}

/**
 * Pure UI classifier that maps an existing PlayLogEntry to big-play / clutch
 * presentation metadata (badges, card borders, glow colors, and 2D field toast).
 */
export function getBigPlayVisualMeta(
  entry: PlayLogEntry | undefined
): BigPlayVisualMeta | null {
  if (!entry) return null;

  const hasLabel = (needle: string) =>
    entry.tags.some((t) => t.label.toUpperCase().includes(needle));
  const hasType = (type: string) => entry.tags.some((t) => t.type === type);

  // 1. Scoring Plays (Gold / yellow-400)
  if (hasType('SAFETY')) {
    return {
      kind: 'SAFETY',
      badgeLabel: '⚠️ SAFETY',
      toastTitle: '⚠️ SAFETY! +2 PTS',
      toastSubline: entry.possessionAbbr ? `${entry.possessionAbbr} 엔드존 저지` : undefined,
      badgeClass:
        'bg-yellow-400/20 text-yellow-200 border border-yellow-400/90 font-extrabold shadow-[0_0_12px_rgba(250,204,21,0.45)]',
      cardClass:
        'border-l-4 border-l-yellow-400 bg-yellow-950/25 ring-1 ring-inset ring-yellow-400/40',
      toastClass:
        'bg-[#171306]/95 border-yellow-400 text-yellow-200 shadow-[0_0_24px_rgba(250,204,21,0.45)]',
      glowColor: 'rgba(250, 204, 21, 0.85)',
      glowSoft: 'rgba(250, 204, 21, 0.35)',
      suppressedTagLabels: ['SAFETY +2'],
    };
  }

  if (hasType('TOUCHDOWN') && hasLabel('TOUCHDOWN')) {
    const ydText =
      typeof entry.yardsDelta === 'number' && entry.yardsDelta > 0
        ? `+${entry.yardsDelta} YDS`
        : '+6 PTS';
    return {
      kind: 'TOUCHDOWN',
      badgeLabel: '🏈 TOUCHDOWN',
      toastTitle: `🏈 TOUCHDOWN! ${entry.possessionAbbr}`,
      toastSubline: ydText,
      badgeClass:
        'bg-yellow-400/20 text-yellow-200 border border-yellow-400/90 font-extrabold shadow-[0_0_14px_rgba(250,204,21,0.5)]',
      cardClass:
        'border-l-4 border-l-yellow-400 bg-yellow-950/20 ring-1 ring-inset ring-yellow-400/40',
      toastClass:
        'bg-[#171306]/95 border-yellow-400 text-yellow-200 shadow-[0_0_26px_rgba(250,204,21,0.5)]',
      glowColor: 'rgba(250, 204, 21, 0.85)',
      glowSoft: 'rgba(250, 204, 21, 0.35)',
      suppressedTagLabels: ['TOUCHDOWN +6'],
    };
  }

  if (hasType('FIELD_GOAL')) {
    const distTag = entry.tags.find((t) => t.label.includes('YD'));
    return {
      kind: 'FIELD_GOAL',
      badgeLabel: '🎯 FIELD GOAL GOOD',
      toastTitle: '🎯 FIELD GOAL GOOD!',
      toastSubline: distTag ? `${distTag.label} · +3 PTS` : '+3 PTS',
      badgeClass:
        'bg-yellow-400/20 text-yellow-200 border border-yellow-400/85 font-extrabold shadow-[0_0_12px_rgba(250,204,21,0.42)]',
      cardClass:
        'border-l-4 border-l-yellow-400 bg-yellow-950/15 ring-1 ring-inset ring-yellow-400/35',
      toastClass:
        'bg-[#171306]/95 border-yellow-400 text-yellow-200 shadow-[0_0_22px_rgba(250,204,21,0.42)]',
      glowColor: 'rgba(250, 204, 21, 0.8)',
      glowSoft: 'rgba(250, 204, 21, 0.3)',
      suppressedTagLabels: ['FIELD GOAL +3'],
    };
  }

  // 2. Turnovers: Interception / Fumble Recovery (Red / red-500)
  if (hasLabel('INTERCEPTION')) {
    return {
      kind: 'INTERCEPTION',
      badgeLabel: '🚨 INTERCEPTION',
      toastTitle: '🚨 TURNOVER! INTERCEPTION',
      toastSubline: '공수 교대',
      badgeClass:
        'bg-red-500/25 text-red-200 border border-red-500 font-extrabold shadow-[0_0_14px_rgba(239,68,68,0.65)]',
      cardClass:
        'border-l-4 border-l-red-500 bg-red-950/30 ring-1 ring-inset ring-red-500/45 shadow-[inset_0_0_24px_rgba(239,68,68,0.18)]',
      toastClass:
        'bg-[#1D090B]/95 border-red-500 text-red-200 shadow-[0_0_28px_rgba(239,68,68,0.6)]',
      glowColor: 'rgba(239, 68, 68, 0.9)',
      glowSoft: 'rgba(239, 68, 68, 0.42)',
      suppressedTagLabels: ['INTERCEPTION', 'TURNOVER'],
    };
  }

  if (hasLabel('FUMBLE')) {
    return {
      kind: 'FUMBLE',
      badgeLabel: '🚨 FUMBLE RECOVERY',
      toastTitle: '🚨 TURNOVER! FUMBLE',
      toastSubline: '볼 탈취 · 공수 교대',
      badgeClass:
        'bg-red-500/25 text-red-200 border border-red-500 font-extrabold shadow-[0_0_14px_rgba(239,68,68,0.65)]',
      cardClass:
        'border-l-4 border-l-red-500 bg-red-950/30 ring-1 ring-inset ring-red-500/45 shadow-[inset_0_0_24px_rgba(239,68,68,0.18)]',
      toastClass:
        'bg-[#1D090B]/95 border-red-500 text-red-200 shadow-[0_0_28px_rgba(239,68,68,0.6)]',
      glowColor: 'rgba(239, 68, 68, 0.9)',
      glowSoft: 'rgba(239, 68, 68, 0.42)',
      suppressedTagLabels: ['FUMBLE', 'TURNOVER'],
    };
  }

  // 3. 4th Down Stop / Turnover on Downs (Cyan / cyan-400)
  if (hasLabel('TURNOVER ON DOWNS')) {
    return {
      kind: 'FOURTH_DOWN_STOP',
      badgeLabel: '🛡️ 4TH DOWN STOP',
      toastTitle: '🛡️ 4TH DOWN STOP!',
      toastSubline: '턴오버 온 다운스',
      badgeClass:
        'bg-cyan-400/20 text-cyan-200 border border-cyan-400/90 font-extrabold shadow-[0_0_14px_rgba(34,211,238,0.5)]',
      cardClass:
        'border-l-4 border-l-cyan-400 bg-cyan-950/25 ring-1 ring-inset ring-cyan-400/40',
      toastClass:
        'bg-[#061A20]/95 border-cyan-400 text-cyan-200 shadow-[0_0_24px_rgba(34,211,238,0.5)]',
      glowColor: 'rgba(34, 211, 238, 0.85)',
      glowSoft: 'rgba(34, 211, 238, 0.35)',
      suppressedTagLabels: ['TURNOVER ON DOWNS'],
    };
  }

  // 4. Quarterback Sack (Amber / amber-500)
  if (hasLabel('SACK')) {
    const lossStr =
      typeof entry.yardsDelta === 'number' && entry.yardsDelta < 0
        ? `${entry.yardsDelta} YDS`
        : 'LOSS';
    return {
      kind: 'SACK',
      badgeLabel: '🔥 SACK',
      toastTitle: `🔥 SACK! ${lossStr}`,
      toastSubline: '쿼터백 색 저지',
      badgeClass:
        'bg-amber-500/25 text-amber-200 border border-amber-500 font-extrabold shadow-[0_0_14px_rgba(245,158,11,0.55)]',
      cardClass:
        'border-l-4 border-l-amber-500 bg-amber-950/20 ring-1 ring-inset ring-amber-500/30',
      toastClass:
        'bg-[#1B1205]/95 border-amber-500 text-amber-200 shadow-[0_0_24px_rgba(245,158,11,0.5)]',
      glowColor: 'rgba(245, 158, 11, 0.88)',
      glowSoft: 'rgba(245, 158, 11, 0.38)',
      suppressedTagLabels: ['SACK'],
    };
  }

  return null;
}
