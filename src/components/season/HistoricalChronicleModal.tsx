import { BookOpen, Calendar, ChevronRight, Flag, Shield, Trophy } from 'lucide-react';
import {
  type HistoricalEraRules,
  type HistoricalSeasonEvent,
} from '../../data/nflHistory';
import { getSuperBowlRoman } from '../../engine/playoffs';
import { getSeasonTeam, type FranchiseSeasonState } from '../../engine/season';

interface HistoricalChronicleModalProps {
  season: FranchiseSeasonState;
  eraRules: HistoricalEraRules;
  onDismiss: () => void;
}

const CATEGORY_META: Record<
  HistoricalSeasonEvent['category'],
  { label: string; badgeClass: string }
> = {
  ERA: {
    label: '역사 개막',
    badgeClass: 'bg-amber-400/15 text-amber-300 border-amber-400/40',
  },
  EXPANSION: {
    label: '신생 구단 창단',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40',
  },
  RELOCATION: {
    label: '연고지 이전 · 개명',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/40',
  },
  MERGER: {
    label: '리그 합병 · 지구 재편',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-400/40',
  },
  RULES: {
    label: '규정 · 포맷 개편',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-400/40',
  },
};

export function HistoricalChronicleModal({
  season,
  eraRules,
  onDismiss,
}: HistoricalChronicleModalProps) {
  const sbRoman = getSuperBowlRoman(season.seasonYear);
  const totalPlayoffTeams = eraRules.playoffTeamsPerConf * 2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="historical-chronicle-title"
      data-testid="historical-chronicle-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#0F1624] border border-amber-400/40 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Editorial Chronicle Header */}
        <div className="px-6 py-5 bg-[#121C2E] border-b border-white/[0.08]">
          <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-400 tracking-wider uppercase">
              <BookOpen className="w-4 h-4" />
              <span>NFL HISTORICAL CHRONICLE · {season.seasonYear}</span>
            </span>
            <span className="font-bold text-amber-300">
              SUPER BOWL {sbRoman}
            </span>
          </div>

          <h2
            id="historical-chronicle-title"
            className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-wide mt-2 leading-none"
          >
            {season.seasonYear} 시즌 · {eraRules.eraName}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
            {eraRules.eraSubtitle}
          </p>

          {/* Compact Era Parameters Strip */}
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-xs font-mono-num">
            <div className="rounded-lg bg-[#0B111C] border border-white/[0.08] px-3 py-2">
              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <Shield className="w-3 h-3 text-sky-400" />
                <span>참가 구단</span>
              </div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {season.activeTeamIds.length}개 팀
              </div>
            </div>

            <div className="rounded-lg bg-[#0B111C] border border-white/[0.08] px-3 py-2">
              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-amber-400" />
                <span>정규시즌</span>
              </div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {eraRules.gamesPerTeam}경기 ({eraRules.totalWeeks}주)
              </div>
            </div>

            <div className="rounded-lg bg-[#0B111C] border border-white/[0.08] px-3 py-2">
              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <Trophy className="w-3 h-3 text-emerald-400" />
                <span>플레이오프</span>
              </div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {totalPlayoffTeams}팀 ·{' '}
                {eraRules.twoPointConversionAllowed ? '2PT 허용' : 'XP 전용'}
              </div>
            </div>
          </div>
        </div>

        {/* Milestone Events Body */}
        <div className="p-6 space-y-3.5 max-h-[55vh] overflow-y-auto">
          {season.eraEvents.map((evt) => {
            const cat = CATEGORY_META[evt.category];
            return (
              <article
                key={evt.id}
                className="rounded-xl bg-[#131C2D] border border-white/[0.08] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-bold ${cat.badgeClass}`}
                  >
                    {cat.label}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {evt.year} SEASON BRIEFING
                  </span>
                </div>

                <h3 className="text-base font-bold text-white leading-snug">
                  {evt.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {evt.detail}
                </p>

                {evt.teamIds && evt.teamIds.length > 0 && (
                  <div className="pt-1.5 flex flex-wrap items-center gap-2">
                    {evt.teamIds
                      .filter((id) => season.activeTeamIds.includes(id))
                      .slice(0, 6)
                      .map((id) => {
                        const t = getSeasonTeam(season, id);
                        return (
                          <span
                            key={`${evt.id}-${id}`}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#0B111C] border border-white/10 text-[11px] font-semibold text-slate-200"
                          >
                            <span
                              className="w-5 h-4 rounded flex items-center justify-center font-display text-[10px] font-extrabold text-white"
                              style={{ backgroundColor: t.primaryColor }}
                            >
                              {t.abbr}
                            </span>
                            <span>{t.name}</span>
                          </span>
                        );
                      })}
                  </div>
                )}
              </article>
            );
          })}

          <div className="rounded-lg bg-[#0C1320] border border-white/[0.06] px-4 py-2.5 flex items-center gap-2 text-xs text-slate-400">
            <Flag className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{eraRules.ruleSummary}</span>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-6 py-4 bg-[#0B1018] border-t border-white/[0.08] flex items-center justify-end">
          <button
            type="button"
            data-testid="dismiss-chronicle-btn"
            onClick={onDismiss}
            className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>{season.seasonYear} 시즌 개막하기</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
