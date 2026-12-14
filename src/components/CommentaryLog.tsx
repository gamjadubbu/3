import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { LogTagType, MatchState } from '../engine/types';
import { getBigPlayVisualMeta } from '../utils/bigPlayBadge';

interface CommentaryLogProps {
  state: MatchState;
}

function getTagClass(type: LogTagType): string {
  switch (type) {
    case 'FLAG':
      return 'bg-amber-400 text-slate-950 font-extrabold';
    case 'WARNING':
      return 'bg-amber-500/20 text-amber-300 border border-amber-400/50 font-bold';
    case 'TOUCHDOWN':
    case 'FIELD_GOAL':
    case 'PAT':
      return 'bg-yellow-400/20 text-yellow-200 border border-yellow-400/50 font-bold';
    case 'TURNOVER':
    case 'SAFETY':
      return 'bg-red-500/20 text-red-200 border border-red-400/50 font-bold';
    case 'FIRST_DOWN':
      return 'bg-sky-500/20 text-sky-300 border border-sky-400/40 font-bold';
    case 'GAIN':
      return 'bg-emerald-500/15 text-emerald-300 font-semibold';
    case 'LOSS':
      return 'bg-rose-500/15 text-rose-300 font-semibold';
    case 'TIMEOUT':
      return 'bg-amber-500/15 text-amber-300 font-semibold';
    case 'PUNT':
    case 'INCOMPLETE':
    default:
      return 'bg-slate-700/60 text-slate-300 font-medium';
  }
}

export function CommentaryLog({ state }: CommentaryLogProps) {
  const topLog = state.logs[0];
  const prevTopLogIdRef = useRef<string | undefined>(topLog?.id);
  const [animatedBigPlayId, setAnimatedBigPlayId] = useState<string | null>(null);

  useEffect(() => {
    if (!topLog) return;
    if (topLog.id === prevTopLogIdRef.current) return;
    prevTopLogIdRef.current = topLog.id;

    const bigPlay = getBigPlayVisualMeta(topLog);
    if (!bigPlay) {
      setAnimatedBigPlayId(null);
      return;
    }

    setAnimatedBigPlayId(topLog.id);
    const timer = window.setTimeout(() => {
      setAnimatedBigPlayId((curr) => (curr === topLog.id ? null : curr));
    }, 1150);

    return () => window.clearTimeout(timer);
  }, [topLog]);

  return (
    <section
      aria-label="실시간 문자 중계 로그"
      className="bg-[#131A26] border border-white/[0.08] rounded-xl flex flex-col overflow-hidden h-[360px] lg:h-[380px]"
    >
      {/* Header with Live Match Yardage Snapshot */}
      <div className="px-4 py-3 bg-[#101723] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
            실시간 문자 중계
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            최신 플레이 결과가 상단에 기록됩니다
          </p>
        </div>

        <div className="text-right font-mono-num text-[11px] text-slate-300 leading-relaxed shrink-0">
          <div>
            {state.awayTeam.abbr}{' '}
            <span className="text-white font-semibold">
              {state.stats.away.totalYards}Y
            </span>{' '}
            · 1ST {state.stats.away.firstDowns}
          </div>
          <div>
            {state.homeTeam.abbr}{' '}
            <span className="text-amber-300 font-semibold">
              {state.stats.home.totalYards}Y
            </span>{' '}
            · 1ST {state.stats.home.firstDowns}
          </div>
        </div>
      </div>

      {/* Reverse-Chronological Play-by-Play List */}
      <div
        data-testid="commentary-log-list"
        className="flex-1 overflow-y-auto divide-y divide-white/[0.06]"
      >
        {state.logs.map((entry, index) => {
          const bigPlay = getBigPlayVisualMeta(entry);
          const isWarning = entry.tags.some((t) => t.type === 'WARNING');
          const isFlag = entry.tags.some((t) => t.type === 'FLAG');
          const isNewest = index === 0;
          const shouldAnimateBigPlay =
            Boolean(bigPlay) && isNewest && animatedBigPlayId === entry.id;

          const cardToneClass = bigPlay
            ? bigPlay.cardClass
            : isWarning
              ? 'bg-amber-500/[0.09]'
              : isFlag && isNewest
                ? 'bg-amber-400/[0.06]'
                : isNewest
                  ? 'bg-white/[0.03]'
                  : '';

          const glowStyle: CSSProperties | undefined = shouldAnimateBigPlay && bigPlay
            ? ({
                '--bigplay-glow': bigPlay.glowColor,
                '--bigplay-glow-soft': bigPlay.glowSoft,
              } as CSSProperties)
            : undefined;

          const secondaryTags = bigPlay
            ? entry.tags.filter(
                (t) =>
                  !bigPlay.suppressedTagLabels.includes(t.label.toUpperCase())
              )
            : entry.tags;

          return (
            <article
              key={entry.id}
              data-bigplay={bigPlay?.kind ?? undefined}
              style={glowStyle}
              className={`px-4 py-3 transition-colors ${cardToneClass} ${
                shouldAnimateBigPlay ? 'animate-bigplay-entry' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 text-xs font-mono-num">
                  <span className="text-amber-400 font-bold">
                    {entry.quarterLabel}
                  </span>
                  <span className="text-slate-400">{entry.clockLabel}</span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-bold text-slate-200">
                    {entry.possessionAbbr}
                  </span>
                </div>

                {/* Broadcast Event Badges */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {bigPlay && (
                    <span
                      data-testid={`bigplay-badge-${bigPlay.kind}`}
                      className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-mono-num tracking-wider leading-tight inline-flex items-center gap-1 ${bigPlay.badgeClass}`}
                    >
                      {bigPlay.badgeLabel}
                    </span>
                  )}
                  {secondaryTags.map((tag, i) => {
                    const isInjuryTag = tag.label.includes('INJURY');
                    const isNoiseTag = tag.label.includes('CROWD NOISE');
                    const customClass = isInjuryTag
                      ? 'bg-rose-600 text-white border border-rose-300 font-extrabold shadow-[0_0_8px_rgba(244,63,94,0.45)]'
                      : isNoiseTag
                        ? 'bg-orange-500/25 text-orange-200 border border-orange-400/70 font-extrabold'
                        : getTagClass(tag.type);
                    return (
                      <span
                        key={`${entry.id}-tag-${i}`}
                        data-testid={
                          isInjuryTag
                            ? 'injury-alert-badge'
                            : isNoiseTag
                              ? 'crowd-noise-log-badge'
                              : undefined
                        }
                        className={`px-1.5 py-0.5 rounded-[4px] text-[10px] font-mono-num tracking-wide leading-none ${customClass}`}
                      >
                        {tag.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              <h3 className="text-xs sm:text-sm font-bold text-white leading-snug">
                {entry.title}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                {entry.detail}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

