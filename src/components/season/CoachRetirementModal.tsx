import React from 'react';
import { Award, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';
import {
  DEFAULT_COACH_NAME,
  DEFAULT_COACH_START_AGE,
  evaluateRetirementEnding,
  formatCoachDisplayTitle,
  type CoachProfile,
} from '../../engine/coachChronicle';
import type { FranchiseSeasonState } from '../../engine/season';
import { computeStandings, getSeasonTeam } from '../../engine/season';
import { CoachPixelPortrait } from './CoachPixelPortraits';

interface CoachRetirementModalProps {
  season: FranchiseSeasonState;
  onStartNewCareer: () => void;
  onClose: () => void;
}

/**
 * Retro RPG Maker Ending Credits modal displaying the coach's lifetime journey,
 * franchises coached, career stats, Scorigami achievements, and 4-tier Second-Life Ending.
 */
export const CoachRetirementModal: React.FC<CoachRetirementModalProps> = ({
  season,
  onStartNewCareer,
  onClose,
}) => {
  const career = season.career;
  const currentTeam = getSeasonTeam(season, season.userTeamId);
  const standings = computeStandings(season);
  const currentStanding = standings[season.userTeamId];

  // Include current in-progress season stats if this season hasn't been archived yet
  const alreadyArchived = career.seasonHistory.some(
    (s) => s.seasonYear === season.seasonYear
  );
  const extraWins = alreadyArchived ? 0 : currentStanding?.wins ?? 0;
  const extraLosses = alreadyArchived ? 0 : currentStanding?.losses ?? 0;
  const extraTies = alreadyArchived ? 0 : currentStanding?.ties ?? 0;
  const extraSb =
    !alreadyArchived && season.postseason?.championTeamId === season.userTeamId
      ? 1
      : 0;
  const extraPlayoff =
    !alreadyArchived &&
    season.postseason &&
    (season.postseason.seeds.AFC.some(
      (s) => s.standing.team.id === season.userTeamId
    ) ||
      season.postseason.seeds.NFC.some(
        (s) => s.standing.team.id === season.userTeamId
      ))
      ? 1
      : 0;

  const totalWins = career.totalWins + extraWins;
  const totalLosses = career.totalLosses + extraLosses;
  const totalTies = career.totalTies + extraTies;
  const totalGames = totalWins + totalLosses + totalTies;
  const winPct =
    totalGames > 0 ? (totalWins + totalTies * 0.5) / totalGames : 0;
  const playoffAppearances = career.playoffAppearances + extraPlayoff;
  const superBowlWins = career.superBowlWins + extraSb;
  const scorigamiCount = career.scorigamis.length;

  const profile: CoachProfile = career.coachProfile ?? {
    coachName: DEFAULT_COACH_NAME,
    startAge: DEFAULT_COACH_START_AGE,
    currentAge: DEFAULT_COACH_START_AGE + career.seasonsCompleted,
    careerYear: career.seasonsCompleted + 1,
    teamStints: [
      {
        teamId: currentTeam.id,
        teamName: currentTeam.name,
        abbr: currentTeam.abbr,
        primaryColor: currentTeam.primaryColor,
        secondaryColor: currentTeam.secondaryColor,
        fromYear: season.seasonYear,
        toYear: season.seasonYear,
        wins: 0,
        losses: 0,
        ties: 0,
        superBowlWins: 0,
      },
    ],
  };

  // Merge current season's live stats into the latest stint for accurate retirement display
  const displayStints = profile.teamStints.map((stint, idx) => {
    if (idx !== profile.teamStints.length - 1 || alreadyArchived) return stint;
    return {
      ...stint,
      toYear: season.seasonYear,
      wins: stint.wins + extraWins,
      losses: stint.losses + extraLosses,
      ties: stint.ties + extraTies,
      superBowlWins: stint.superBowlWins + extraSb,
    };
  });

  const ending = evaluateRetirementEnding({
    coachName: profile.coachName,
    startAge: profile.startAge,
    currentAge: profile.currentAge,
    superBowlWins,
    totalWins,
    totalLosses,
    totalTies,
    playoffAppearances,
    scorigamiCount,
  });

  const speakerLabel =
    ending.tributeSpeaker === 'GM'
      ? '아서 벤슨 GM'
      : ending.tributeSpeaker === 'DC'
        ? '빅터 스톤 DC'
        : '알렉스 첸 OC';

  return (
    <div
      data-testid="coach-retirement-modal"
      className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-3xl my-auto rounded-lg bg-[#070E22] border-4 border-double border-white/90 shadow-[0_0_60px_rgba(30,64,175,0.45)] overflow-hidden">
        {/* Retro Credits Banner */}
        <div className="px-6 py-5 bg-gradient-to-b from-[#101F47] to-[#081229] border-b-2 border-white/20 text-center relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="absolute right-4 top-4 p-1.5 rounded bg-slate-900/70 hover:bg-slate-800 border border-white/25 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="text-[11px] font-mono font-bold tracking-[0.25em] text-amber-300 uppercase">
            ★ COACH CHRONICLE · ENDING CREDITS ★
          </div>
          <h2 className="mt-2 text-2xl sm:text-3xl font-black text-white tracking-tight">
            {formatCoachDisplayTitle(profile.coachName)} 명예 은퇴
          </h2>
          <p className="mt-1 text-xs sm:text-sm font-mono text-sky-200/90">
            {profile.startAge}세 최연소 데뷔 → {profile.currentAge}세 은퇴 · 총{' '}
            {profile.careerYear}시즌 지휘 · {displayStints.length}개 구단 역임
          </p>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Ending Rank & Title Card */}
          <div
            className="rounded-lg bg-[#0D1A38] border-2 p-4 sm:p-5 text-center"
            style={{ borderColor: ending.accentColor }}
          >
            <div className="flex justify-center mb-2">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-mono font-black tracking-wider bg-slate-950/70 border"
                style={{
                  borderColor: ending.accentColor,
                  color: ending.accentColor,
                }}
              >
                <Award className="w-3.5 h-3.5" />
                {ending.badgeText}
              </span>
            </div>
            <h3
              data-testid="retirement-ending-title"
              className="text-lg sm:text-xl font-black text-white leading-snug"
            >
              {ending.title}
            </h3>
            <p className="mt-1 text-xs font-mono text-slate-300">
              {ending.subtitle}
            </p>

            {/* Epilogue Story */}
            <div className="mt-4 pt-3.5 border-t border-white/15 space-y-2 text-left text-xs sm:text-sm leading-relaxed text-slate-200">
              {ending.epilogueLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </div>

          {/* Lifetime Stats Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded bg-[#0A1530] border border-white/20 p-3 text-center">
              <div className="text-[10px] font-mono text-slate-400 uppercase">
                통산 성적
              </div>
              <div className="mt-1 text-lg font-black font-mono text-white">
                {totalWins}-{totalLosses}
                {totalTies > 0 ? `-${totalTies}` : ''}
              </div>
              <div className="text-[11px] font-mono text-emerald-300">
                승률 {(winPct * 100).toFixed(1)}%
              </div>
            </div>

            <div className="rounded bg-[#0A1530] border border-white/20 p-3 text-center">
              <div className="text-[10px] font-mono text-slate-400 uppercase">
                슈퍼볼 우승
              </div>
              <div className="mt-1 text-lg font-black font-mono text-amber-300 flex items-center justify-center gap-1">
                <Trophy className="w-4 h-4" />
                {superBowlWins}회
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                Lombardi Trophy
              </div>
            </div>

            <div className="rounded bg-[#0A1530] border border-white/20 p-3 text-center">
              <div className="text-[10px] font-mono text-slate-400 uppercase">
                플레이오프 진출
              </div>
              <div className="mt-1 text-lg font-black font-mono text-sky-300">
                {playoffAppearances}회
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                Postseason Berths
              </div>
            </div>

            <div className="rounded bg-[#0A1530] border border-white/20 p-3 text-center">
              <div className="text-[10px] font-mono text-slate-400 uppercase">
                달성 스코리가미
              </div>
              <div className="mt-1 text-lg font-black font-mono text-fuchsia-300 flex items-center justify-center gap-1">
                <Sparkles className="w-4 h-4" />
                {scorigamiCount}회
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                Unique Final Scores
              </div>
            </div>
          </div>

          {/* Franchises Coached Timeline */}
          <div className="rounded bg-[#0A1530] border border-white/20 p-4">
            <div className="text-[11px] font-mono font-bold tracking-wider text-sky-300 uppercase mb-2.5">
              FRANCHISE CHRONICLE · 역임 구단 목록
            </div>
            <div className="space-y-2">
              {displayStints.map((stint, idx) => (
                <div
                  key={`${stint.teamId}-${stint.fromYear}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-slate-950/60 border border-white/10"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-8 h-8 rounded flex items-center justify-center text-[11px] font-black text-white shadow"
                      style={{ backgroundColor: stint.primaryColor }}
                    >
                      {stint.abbr}
                    </span>
                    <div>
                      <div className="text-xs sm:text-sm font-black text-white">
                        {stint.teamName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {stint.fromYear === stint.toYear
                          ? `${stint.fromYear} 시즌`
                          : `${stint.fromYear}–${stint.toYear} 시즌`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono">
                    <span className="text-slate-200 font-bold">
                      {stint.wins}승 {stint.losses}패
                      {stint.ties > 0 ? ` ${stint.ties}무` : ''}
                    </span>
                    {stint.superBowlWins > 0 && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 font-black">
                        🏆 SB ×{stint.superBowlWins}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Retro RPG Staff Farewell Quote */}
          <div className="rounded bg-[#081229] border-4 border-double border-white/70 p-3.5 flex items-center gap-3.5">
            <div className="p-1 rounded bg-[#050B1A] border border-white/40 shrink-0">
              <CoachPixelPortrait role={ending.tributeSpeaker} size={60} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-bold text-amber-300">
                {speakerLabel}의 송별사
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-100 leading-relaxed">
                &ldquo;{ending.tributeQuote}&rdquo;
              </p>
            </div>
          </div>

          {/* Ending Footer Buttons */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[11px] font-mono text-slate-400">
              THANK YOU FOR PLAYING · FIN
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/25 transition-colors cursor-pointer"
              >
                현역 복귀 (계속 플레이)
              </button>
              <button
                type="button"
                data-testid="retirement-new-career-btn"
                onClick={onStartNewCareer}
                className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black border-2 border-amber-200 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                새 감독 커리어 시작
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
