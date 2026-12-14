import { useMemo, useState } from 'react';
import { Calendar, Grid3X3, Sparkles } from 'lucide-react';
import { resolveTeamForYear } from '../../data/nflHistory';
import {
  SCORIGAMI_TIERS,
  SCORIGAMI_TIER_META,
  classifyScorigamiTier,
  type ScorigamiEntry,
  type ScorigamiTier,
} from '../../engine/franchiseMeta';

interface ScorigamiGridProps {
  scorigamis: ScorigamiEntry[];
  scoreCounts: Record<string, number>;
  activeTierFilter: ScorigamiTier | 'ALL' | 'USER';
  onSelectTierFilter: (tier: ScorigamiTier | 'ALL' | 'USER') => void;
  selectedKey: string | null;
  onSelectKey: (key: string | null) => void;
}

/** Mathematically impossible NFL final scores (e.g. 1-0, 1-1, 2-1, 3-1, 4-1, 5-1, 7-1) */
function isImpossibleNflScore(winner: number, loser: number): boolean {
  if (loser > winner) return true;
  if (winner === 1) return true;
  if (loser === 1 && (winner <= 5 || winner === 7)) return true;
  return false;
}

export function ScorigamiGrid({
  scorigamis,
  scoreCounts,
  activeTierFilter,
  onSelectTierFilter,
  selectedKey,
  onSelectKey,
}: ScorigamiGridProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const entryByKey = useMemo(() => {
    const map = new Map<string, ScorigamiEntry>();
    for (const entry of scorigamis) {
      map.set(entry.scoreKey, entry);
    }
    return map;
  }, [scorigamis]);

  const tierCounts = useMemo(() => {
    const counts: Record<ScorigamiTier, number> = {
      NORMAL: 0,
      UNCOMMON: 0,
      RARE: 0,
      SPECIAL: 0,
      LEGENDARY: 0,
    };
    for (const entry of scorigamis) {
      const t = entry.tier ?? classifyScorigamiTier(entry.homeScore, entry.awayScore);
      counts[t] += 1;
    }
    return counts;
  }, [scorigamis]);

  const { maxWinner, maxLoser } = useMemo(() => {
    let wMax = 49;
    let lMax = 38;
    for (const e of scorigamis) {
      const w = e.winnerScore ?? Math.max(e.homeScore, e.awayScore);
      const l = e.loserScore ?? Math.min(e.homeScore, e.awayScore);
      if (w > wMax) wMax = w;
      if (l > lMax) lMax = l;
    }
    return {
      maxWinner: Math.min(60, Math.max(49, wMax + 1)),
      maxLoser: Math.min(50, Math.max(38, lMax + 1)),
    };
  }, [scorigamis]);

  const activeKey = hoveredKey ?? selectedKey ?? scorigamis[0]?.scoreKey ?? null;
  const inspectedEntry = activeKey ? entryByKey.get(activeKey) ?? null : null;

  const winnerCols = useMemo(
    () => Array.from({ length: maxWinner + 1 }, (_, i) => i),
    [maxWinner]
  );
  const loserRows = useMemo(
    () => Array.from({ length: maxLoser + 1 }, (_, i) => i),
    [maxLoser]
  );

  return (
    <div
      data-testid="scorigami-matrix-container"
      className="rounded-xl bg-[#0C121D] border border-white/[0.08] p-3.5 sm:p-4 space-y-3.5"
    >
      {/* Matrix Header + 5-Tier Interactive Legend */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Grid3X3 className="w-4 h-4 text-fuchsia-400 shrink-0" />
          <div>
            <h4 className="text-sm font-bold text-white">
              NFL 스코리가미 매트릭스 (가로: 승자 점수 · 세로: 패자 점수)
            </h4>
            <p className="text-[11px] text-slate-400">
              색이 채워진 칸에 마우스를 올리거나 클릭하면 최초 달성 시즌·주차와 경기 결과를 확인할 수 있습니다.
            </p>
          </div>
        </div>

        {/* 5-Tier Legend & Quick Filter */}
        <div
          data-testid="scorigami-tier-legend"
          className="flex flex-wrap items-center gap-1.5"
        >
          {SCORIGAMI_TIERS.map((tier) => {
            const meta = SCORIGAMI_TIER_META[tier];
            const active = activeTierFilter === tier;
            return (
              <button
                key={tier}
                type="button"
                data-testid={`tier-legend-${tier}`}
                title={meta.description}
                onClick={() =>
                  onSelectTierFilter(active ? 'ALL' : tier)
                }
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-mono-num font-bold border transition-all cursor-pointer ${
                  active
                    ? `${meta.badgeClass} ring-1 ring-white/50`
                    : 'bg-[#121B2B] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: meta.cellColor }}
                />
                <span>{meta.labelKo}</span>
                <span className="text-slate-400">{tierCounts[tier]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Match Detail Inspector Bar (Hover or Click any filled cell) */}
      <div
        data-testid="scorigami-cell-inspector"
        className="rounded-lg bg-[#121B2B] border border-white/[0.09] px-3.5 py-2.5 min-h-[60px] flex flex-wrap items-center justify-between gap-3"
      >
        {inspectedEntry ? (
          (() => {
            const entryMode =
              inspectedEntry.seasonYear < 2026 ? 'historical' : 'modern';
            const home = resolveTeamForYear(
              inspectedEntry.homeTeamId,
              inspectedEntry.seasonYear,
              entryMode
            );
            const away = resolveTeamForYear(
              inspectedEntry.awayTeamId,
              inspectedEntry.seasonYear,
              entryMode
            );
            const tier =
              inspectedEntry.tier ??
              classifyScorigamiTier(
                inspectedEntry.homeScore,
                inspectedEntry.awayScore
              );
            const meta = SCORIGAMI_TIER_META[tier];
            const totalOccurrences = scoreCounts[inspectedEntry.scoreKey] ?? 1;

            return (
              <>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="px-2.5 py-1 rounded font-display text-xl font-extrabold text-slate-950 leading-none tabular-nums"
                    style={{ backgroundColor: meta.cellColor }}
                  >
                    {inspectedEntry.scoreKey}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-bold ${meta.badgeClass}`}
                  >
                    {meta.labelKo} ({meta.labelEn})
                  </span>
                  {inspectedEntry.isUserGame && (
                    <span className="px-2 py-0.5 rounded bg-white/15 border border-white/40 text-[10px] font-bold text-white">
                      ★ 내 팀 경기 달성
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs font-mono-num text-amber-300 font-semibold">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      최초 달성: {inspectedEntry.seasonYear} 시즌 ·{' '}
                      {inspectedEntry.stageLabel}
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="inline-flex items-center gap-1.5 font-bold text-white bg-[#0B111C] border border-white/10 rounded-md px-2.5 py-1">
                    <span
                      className="px-1.5 py-0.5 rounded font-display text-[11px]"
                      style={{ backgroundColor: away.primaryColor }}
                    >
                      {away.abbr}
                    </span>
                    <span className="font-mono-num text-sm font-extrabold">
                      {inspectedEntry.awayScore}
                    </span>
                    <span className="text-slate-500">@</span>
                    <span className="font-mono-num text-sm font-extrabold">
                      {inspectedEntry.homeScore}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded font-display text-[11px]"
                      style={{ backgroundColor: home.primaryColor }}
                    >
                      {home.abbr}
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    세션 누적{' '}
                    <strong className="text-slate-200">{totalOccurrences}회</strong>{' '}
                    발생
                  </span>
                </div>
              </>
            );
          })()
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0" />
            <span>
              아직 기록된 점수가 없습니다. 주차를 진행하거나 시뮬레이션하면 매트릭스에 스코리가미 칸이 색칠됩니다.
            </span>
          </div>
        )}
      </div>

      {/* Triangular Scorigami Matrix Table */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-full">
          {/* X-Axis Top Label */}
          <div className="flex items-center justify-between text-[10px] font-mono-num font-bold text-slate-400 mb-1.5 px-1">
            <span>↓ 패자 점수 (LOSER) \ 승자 점수 (WINNER) →</span>
            <span className="text-slate-500">
              흰색 테두리 = 내 팀 경기 · 짙은 빈칸 = 불가능한 조합
            </span>
          </div>

          <table
            data-testid="scorigami-grid-table"
            className="border-collapse select-none"
            aria-label="NFL 스코리가미 승자 대 패자 점수표"
          >
            <thead>
              <tr>
                <th className="sticky left-0 z-20 bg-[#0C121D] w-7 h-5 text-[9px] font-mono-num text-slate-500 text-center border-b border-r border-white/10">
                  L\W
                </th>
                {winnerCols.map((w) => (
                  <th
                    key={`col-${w}`}
                    className={`w-[22px] min-w-[22px] h-5 text-[9px] font-mono-num text-center border-b border-white/10 ${
                      w % 5 === 0
                        ? 'text-slate-200 font-bold bg-[#111A2A]'
                        : 'text-slate-500 font-normal'
                    }`}
                  >
                    {w}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loserRows.map((l) => (
                <tr key={`row-${l}`}>
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 w-7 h-[20px] text-[9px] font-mono-num text-center border-r border-white/10 ${
                      l % 5 === 0
                        ? 'bg-[#111A2A] text-slate-200 font-bold'
                        : 'bg-[#0C121D] text-slate-500 font-normal'
                    }`}
                  >
                    {l}
                  </th>
                  {winnerCols.map((w) => {
                    if (l > w) {
                      return (
                        <td
                          key={`${w}-${l}`}
                          className="w-[22px] h-[20px] bg-[#070A10] border border-white/[0.015]"
                        />
                      );
                    }

                    if (isImpossibleNflScore(w, l)) {
                      return (
                        <td
                          key={`${w}-${l}`}
                          title={`${w}-${l} (NFL 규칙상 불가능한 점수)`}
                          className="w-[22px] h-[20px] bg-[#090D15] border border-white/[0.02]"
                        />
                      );
                    }

                    const key = `${w}-${l}`;
                    const entry = entryByKey.get(key);

                    if (!entry) {
                      return (
                        <td
                          key={key}
                          title={`${key} (미달성)`}
                          className="w-[22px] h-[20px] bg-[#111927] border border-white/[0.04]"
                        />
                      );
                    }

                    const tier =
                      entry.tier ??
                      classifyScorigamiTier(entry.homeScore, entry.awayScore);
                    const meta = SCORIGAMI_TIER_META[tier];
                    const isDimmed =
                      (activeTierFilter === 'USER' && !entry.isUserGame) ||
                      (activeTierFilter !== 'ALL' &&
                        activeTierFilter !== 'USER' &&
                        tier !== activeTierFilter);
                    const isSelected = activeKey === key;
                    const count = scoreCounts[key] ?? 1;

                    return (
                      <td
                        key={key}
                        className="p-0 w-[22px] h-[20px] border border-[#0B1018]"
                      >
                        <button
                          type="button"
                          data-testid={`scorigami-cell-${key}`}
                          data-tier={tier}
                          onMouseEnter={() => setHoveredKey(key)}
                          onMouseLeave={() => setHoveredKey(null)}
                          onFocus={() => setHoveredKey(key)}
                          onClick={() =>
                            onSelectKey(selectedKey === key ? null : key)
                          }
                          title={`${key} · ${meta.labelKo} · 최초 ${entry.seasonYear} ${entry.stageLabel} (${count}회)`}
                          className={`w-full h-full flex items-center justify-center text-[8px] font-mono-num font-extrabold leading-none transition-all cursor-pointer ${
                            isDimmed ? 'opacity-20' : 'opacity-100 hover:scale-125 hover:z-20 relative'
                          } ${
                            isSelected
                              ? 'ring-2 ring-white z-10 relative'
                              : entry.isUserGame
                                ? 'ring-1 ring-inset ring-white/90'
                                : ''
                          }`}
                          style={{
                            backgroundColor: meta.cellColor,
                            color: '#070B12',
                          }}
                        >
                          {count > 1 ? count : ''}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
