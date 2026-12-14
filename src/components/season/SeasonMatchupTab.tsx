import {
  Play,
  FastForward,
  ChevronsRight,
  Calendar,
  Trophy,
  Shield,
  Zap,
  Coffee,
  Crown,
  RotateCcw,
} from 'lucide-react';
import {
  getPlayoffRoundLabel,
  getSuperBowlRoman,
  getUserCurrentPlayoffMatchup,
  getUserPostseasonStatus,
  type PlayoffMatchup,
} from '../../engine/playoffs';
import {
  ensureSeasonKeyPlayers,
  formatRecord,
  getSeasonEraRules,
  getSeasonTeam,
  getUserFullSchedule,
  getUserWeekGame,
  type FranchiseSeasonState,
  type PlayoffSeedEntry,
  type ScheduledGame,
  type TeamStanding,
} from '../../engine/season';
import { getOpponentMatchupNarrative } from '../../engine/rivalryAndChronicle';
import type { BoxScoreSnapshot } from '../../engine/types';
import { KeyPlayersSection } from './KeyPlayersSection';

interface SeasonMatchupTabProps {
  season: FranchiseSeasonState;
  standings: Record<string, TeamStanding>;
  userPlayoffEntry: PlayoffSeedEntry | undefined;
  onPlayGame: (game: ScheduledGame) => void;
  onQuickSimWeek: () => void;
  onSimRestOfRegularSeason: () => void;
  onEnterPostseason: () => void;
  onPlayPlayoffGame: (matchup: PlayoffMatchup) => void;
  onSimPlayoffRound: () => void;
  onGoToPlayoffsTab: () => void;
  onOpenCelebration: () => void;
  onOpenBoxScore: (boxScore: BoxScoreSnapshot, subtitle: string) => void;
  onStartNewSeason: () => void;
}

export function SeasonMatchupTab({
  season,
  standings,
  userPlayoffEntry,
  onPlayGame,
  onQuickSimWeek,
  onSimRestOfRegularSeason,
  onEnterPostseason,
  onPlayPlayoffGame,
  onSimPlayoffRound,
  onGoToPlayoffsTab,
  onOpenCelebration,
  onOpenBoxScore,
  onStartNewSeason,
}: SeasonMatchupTabProps) {
  const eraRules = getSeasonEraRules(season);
  const totalWeeks = season.totalWeeks ?? eraRules.totalWeeks;
  const gamesPerTeam = season.gamesPerTeam ?? eraRules.gamesPerTeam;
  const byeCount = Math.max(0, totalWeeks - gamesPerTeam);
  const userTeam = getSeasonTeam(season, season.userTeamId);
  const userStanding = standings[season.userTeamId];
  const isSeasonComplete = season.currentWeek > totalWeeks;
  const po = season.postseason;
  const userPlayoffMatch = getUserCurrentPlayoffMatchup(season);
  const userPoStatus = getUserPostseasonStatus(season);
  const userConfLabel = eraRules.conferenceLabels[userTeam.conference];
  const userDivLabel = eraRules.divisionLabels[userTeam.division];

  const currentWeekGame = !isSeasonComplete
    ? getUserWeekGame(season, season.currentWeek)
    : null;
  const fullSchedule = getUserFullSchedule(season);
  const keyPlayers = ensureSeasonKeyPlayers(season);

  const otherGamesCount = !isSeasonComplete
    ? (season.weeks[season.currentWeek - 1]?.games.filter(
        (g) => g.id !== currentWeekGame?.id
      ).length ?? 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Primary Spotlight Card: Postseason Active / Season Complete -> Enter Postseason / Regular Week */}
      {po ? (
        po.currentRound === 'COMPLETE' && po.championTeamId ? (
          (() => {
            const champ = getSeasonTeam(season, po.championTeamId);
            const sbBox = po.superBowlBoxScore;
            return (
              <section
                className="rounded-xl p-6 border flex flex-col md:flex-row md:items-center md:justify-between gap-5"
                style={{
                  backgroundColor: '#131A26',
                  borderColor: champ.secondaryColor,
                }}
              >
                <div className="flex items-start gap-4">
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-xl font-extrabold text-white border-2 shrink-0"
                    style={{
                      backgroundColor: champ.primaryColor,
                      borderColor: champ.secondaryColor,
                    }}
                  >
                    {champ.abbr}
                  </div>
                  <div>
                    <div className="text-xs font-mono-num font-bold text-amber-400">
                      {season.seasonYear} SUPER BOWL {getSuperBowlRoman(season.seasonYear)} CHAMPION
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
                      {champ.name} 우승!
                    </h2>
                    {sbBox && (
                      <p className="text-sm text-slate-300 font-mono-num mt-1">
                        슈퍼볼 최종 스코어: {sbBox.awayTeam.abbr}{' '}
                        {sbBox.awayScore} - {sbBox.homeScore}{' '}
                        {sbBox.homeTeam.abbr} ({sbBox.statusLabel})
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenCelebration}
                    className="px-4 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Crown className="w-4 h-4" />
                    <span>우승 축하 화면</span>
                  </button>
                  <button
                    type="button"
                    data-testid="matchup-start-offseason-btn"
                    onClick={onStartNewSeason}
                    className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-100 bg-[#1C2638] hover:bg-[#27354E] border border-white/15 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>오프시즌 진행 → 새 시즌 시작</span>
                  </button>
                </div>
              </section>
            );
          })()
        ) : userPlayoffMatch ? (
          (() => {
            const homeTeam = getSeasonTeam(season, userPlayoffMatch.homeTeamId);
            const awayTeam = getSeasonTeam(season, userPlayoffMatch.awayTeamId);
            const homeStanding = standings[homeTeam.id];
            const awayStanding = standings[awayTeam.id];
            const roundInfo = getPlayoffRoundLabel(
              userPlayoffMatch.round,
              season.seasonYear
            );

            const poOppId =
              homeTeam.id === season.userTeamId ? awayTeam.id : homeTeam.id;
            const poNarrative = getOpponentMatchupNarrative(season, poOppId);

            return (
              <section
                aria-label="포스트시즌 매치업"
                className="bg-[#131A26] border border-amber-400/45 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-3 bg-[#101723] border-b border-amber-400/20 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-num">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span className="font-bold text-amber-400">
                      {roundInfo.en}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-200 font-sans font-semibold">
                      {userPlayoffMatch.slotLabel}
                    </span>
                    {poNarrative && (
                      <span
                        data-testid="matchup-narrative-badge"
                        className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/60 text-[11px] font-bold text-rose-200"
                      >
                        {poNarrative.badgeText} · 승리 보상 2배
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono-num text-amber-300">
                    단판 승부 · 무승부 없음 (무제한 연장)
                  </span>
                </div>

                <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  {/* Away */}
                  <div className="lg:col-span-4 flex items-center gap-4">
                    <div
                      className="w-16 h-14 rounded-lg flex items-center justify-center font-display text-2xl font-extrabold text-white border-2 shrink-0"
                      style={{
                        backgroundColor: awayTeam.primaryColor,
                        borderColor: awayTeam.secondaryColor,
                      }}
                    >
                      {awayTeam.abbr}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono-num text-slate-400">
                        #{userPlayoffMatch.awaySeed} SEED ·{' '}
                        {userPlayoffMatch.neutralSite
                          ? eraRules.conferenceLabels.AFC
                          : 'AWAY'}
                        {awayTeam.id === season.userTeamId ? ' · MY TEAM' : ''}
                      </div>
                      <div className="text-lg font-bold text-white truncate">
                        {awayTeam.name}
                      </div>
                      <div className="flex items-center gap-3 text-xs font-mono-num text-slate-300 mt-1">
                        <span className="font-bold text-white">
                          {formatRecord(awayStanding)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Zap className="w-3 h-3" /> {awayTeam.offenseRating}
                        </span>
                        <span className="inline-flex items-center gap-1 text-sky-300">
                          <Shield className="w-3 h-3" /> {awayTeam.defenseRating}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Center Actions */}
                  <div className="lg:col-span-4 flex flex-col items-center text-center gap-3">
                    <div className="font-display text-3xl font-extrabold text-amber-400 tracking-widest">
                      {userPlayoffMatch.neutralSite ? 'VS' : '@'}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
                      <button
                        type="button"
                        onClick={() => onPlayPlayoffGame(userPlayoffMatch)}
                        className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>직접 경기 플레이</span>
                      </button>
                      <button
                        type="button"
                        onClick={onSimPlayoffRound}
                        className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-100 bg-[#1C2638] hover:bg-[#26344D] border border-white/15 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <FastForward className="w-4 h-4 text-amber-400" />
                        <span>라운드 시뮬레이션</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={onGoToPlayoffsTab}
                      className="text-xs text-sky-400 hover:text-sky-300 underline-offset-2 hover:underline cursor-pointer"
                    >
                      전체 플레이오프 브래킷 보기 →
                    </button>
                  </div>

                  {/* Home */}
                  <div className="lg:col-span-4 flex items-center lg:justify-end gap-4">
                    <div className="min-w-0 lg:text-right order-2 lg:order-1">
                      <div className="text-[11px] font-mono-num text-amber-400">
                        #{userPlayoffMatch.homeSeed} SEED ·{' '}
                        {userPlayoffMatch.neutralSite
                          ? eraRules.conferenceLabels.NFC
                          : 'HOME'}
                        {homeTeam.id === season.userTeamId ? ' · MY TEAM' : ''}
                      </div>
                      <div className="text-lg font-bold text-white truncate">
                        {homeTeam.name}
                      </div>
                      <div className="flex items-center lg:justify-end gap-3 text-xs font-mono-num text-slate-300 mt-1">
                        <span className="font-bold text-white">
                          {formatRecord(homeStanding)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Zap className="w-3 h-3" /> {homeTeam.offenseRating}
                        </span>
                        <span className="inline-flex items-center gap-1 text-sky-300">
                          <Shield className="w-3 h-3" /> {homeTeam.defenseRating}
                        </span>
                      </div>
                    </div>
                    <div
                      className="w-16 h-14 rounded-lg flex items-center justify-center font-display text-2xl font-extrabold text-white border-2 shrink-0 order-1 lg:order-2"
                      style={{
                        backgroundColor: homeTeam.primaryColor,
                        borderColor: homeTeam.secondaryColor,
                      }}
                    >
                      {homeTeam.abbr}
                    </div>
                  </div>
                </div>
              </section>
            );
          })()
        ) : (
          /* User has BYE or Eliminated/Missed during active postseason */
          <section className="bg-[#131A26] border border-sky-400/35 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-mono-num font-bold text-amber-400">
                  POSTSEASON · {getPlayoffRoundLabel(po.currentRound, season.seasonYear).en}
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white mt-1">
                  {userPoStatus === 'BYE'
                    ? `${userTeam.name} #${userPlayoffEntry?.seed ?? 1} 시드 부전승 (FIRST-ROUND BYE)`
                    : `${getPlayoffRoundLabel(po.currentRound, season.seasonYear).ko} 진행 중`}
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  {userPoStatus === 'BYE'
                    ? '와일드카드 라운드를 시뮬레이션하면 디비저널 라운드에서 리시딩된 상대와 홈 경기를 펼칩니다.'
                    : '포스트시즌 브래킷에서 남은 라운드를 시뮬레이션하며 슈퍼볼 우승 팀을 확인하세요.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onSimPlayoffRound}
                className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                <span>
                  {getPlayoffRoundLabel(po.currentRound, season.seasonYear).ko} 시뮬레이션
                </span>
              </button>
              <button
                type="button"
                onClick={onGoToPlayoffsTab}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-100 bg-[#1C2638] hover:bg-[#27354E] border border-white/15 transition-colors whitespace-nowrap cursor-pointer"
              >
                브래킷 보기
              </button>
            </div>
          </section>
        )
      ) : isSeasonComplete ? (
        /* Regular Season Finished -> [포스트시즌 진입] CTA */
        <section className="bg-[#131A26] border border-amber-400/50 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-lg bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-mono-num font-bold text-amber-400">
                {season.seasonYear} REGULAR SEASON COMPLETE ({totalWeeks} WEEKS)
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
                {userTeam.name} 최종 성적 {formatRecord(userStanding)}
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                {userPlayoffEntry &&
                userPlayoffEntry.seed <= eraRules.playoffTeamsPerConf
                  ? `${userConfLabel} #${userPlayoffEntry.seed} 시드로 플레이오프 진출 확정! (${
                      userPlayoffEntry.status === 'BYE'
                        ? '1라운드 부전승 획득'
                        : userPlayoffEntry.isDivisionLeader
                          ? '디비전 우승'
                          : '와일드카드 진출'
                    })`
                  : `${userConfLabel} ${userPlayoffEntry?.seed ?? '-'}위로 정규시즌을 마감했습니다. 포스트시즌에 진입해 슈퍼볼 ${getSuperBowlRoman(season.seasonYear)} 토너먼트를 관전하세요.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="enter-postseason-btn"
            onClick={onEnterPostseason}
            className="px-6 py-3 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>포스트시즌 진입</span>
          </button>
        </section>
      ) : currentWeekGame ? (
        (() => {
          const homeTeam = getSeasonTeam(season, currentWeekGame.homeTeamId);
          const awayTeam = getSeasonTeam(season, currentWeekGame.awayTeamId);
          const homeStanding = standings[homeTeam.id];
          const awayStanding = standings[awayTeam.id];
          const isUserHome = homeTeam.id === season.userTeamId;

          const oppTeamId = isUserHome ? awayTeam.id : homeTeam.id;
          const weekNarrative = getOpponentMatchupNarrative(season, oppTeamId);

          return (
            <section
              aria-label="이번 주 매치업"
              className="bg-[#131A26] border border-white/[0.09] rounded-xl overflow-hidden"
            >
              {/* Subheader */}
              <div className="px-5 py-3 bg-[#101723] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-num">
                  <span className="font-bold text-amber-400">
                    WEEK {season.currentWeek} / {totalWeeks}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-300 font-sans">
                    {isUserHome ? '홈 경기 (HOME ADVANTAGE)' : '원정 경기 (AWAY)'}
                  </span>
                  {currentWeekGame.isDivisionGame && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-sky-400 font-bold">
                        ⚔️ {userConfLabel} {userDivLabel} 디비전 라이벌전
                      </span>
                    </>
                  )}
                  {weekNarrative && (
                    <span
                      data-testid="matchup-narrative-badge"
                      className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                        weekNarrative.kind === 'NEMESIS'
                          ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                          : weekNarrative.kind === 'COACHING_TREE'
                            ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                            : 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      }`}
                    >
                      {weekNarrative.badgeText} · 승리 보상 2배
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400 font-mono-num">
                  동시 진행 타 구장 {otherGamesCount}경기
                </span>
              </div>

              {/* Main Matchup Visual */}
              <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                {/* Away Team */}
                <div className="lg:col-span-4 flex items-center gap-4">
                  <div
                    className="w-16 h-14 rounded-lg flex items-center justify-center font-display text-2xl font-extrabold text-white border-2 shrink-0"
                    style={{
                      backgroundColor: awayTeam.primaryColor,
                      borderColor: awayTeam.secondaryColor,
                    }}
                  >
                    {awayTeam.abbr}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono-num text-slate-400">
                      AWAY {awayTeam.id === season.userTeamId ? '· MY TEAM' : ''}
                    </div>
                    <div className="text-lg font-bold text-white truncate">
                      {awayTeam.name}
                    </div>
                    <div className="flex items-center gap-3 text-xs font-mono-num text-slate-300 mt-1">
                      <span className="font-bold text-white">
                        {formatRecord(awayStanding)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Zap className="w-3 h-3" /> {awayTeam.offenseRating}
                      </span>
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <Shield className="w-3 h-3" /> {awayTeam.defenseRating}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Center @ & Actions */}
                <div className="lg:col-span-4 flex flex-col items-center text-center gap-3">
                  <div className="font-display text-3xl font-extrabold text-slate-500 tracking-widest">
                    @
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => onPlayGame(currentWeekGame)}
                      className="px-4 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>직접 경기 플레이</span>
                    </button>
                    <button
                      type="button"
                      onClick={onQuickSimWeek}
                      className="px-3.5 py-2.5 rounded-lg text-sm font-semibold text-slate-100 bg-[#1C2638] hover:bg-[#26344D] border border-white/15 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <FastForward className="w-4 h-4 text-amber-400" />
                      <span>빠른 시뮬레이션</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="sim-rest-regular-btn"
                    onClick={onSimRestOfRegularSeason}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
                  >
                    <ChevronsRight className="w-3.5 h-3.5 text-amber-400" />
                    <span>정규시즌 빠른 완료 (트레이드 데드라인 시 일시 정지)</span>
                  </button>
                  <p className="text-[11px] text-slate-400">
                    경기 종료 또는 빠른 시뮬레이션 시 이번 주 타 구장 {otherGamesCount}경기도 자동 계산됩니다
                  </p>
                </div>

                {/* Home Team */}
                <div className="lg:col-span-4 flex items-center lg:justify-end gap-4">
                  <div className="min-w-0 lg:text-right order-2 lg:order-1">
                    <div className="text-[11px] font-mono-num text-amber-400">
                      HOME {homeTeam.id === season.userTeamId ? '· MY TEAM' : ''}
                    </div>
                    <div className="text-lg font-bold text-white truncate">
                      {homeTeam.name}
                    </div>
                    <div className="flex items-center lg:justify-end gap-3 text-xs font-mono-num text-slate-300 mt-1">
                      <span className="font-bold text-white">
                        {formatRecord(homeStanding)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Zap className="w-3 h-3" /> {homeTeam.offenseRating}
                      </span>
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <Shield className="w-3 h-3" /> {homeTeam.defenseRating}
                      </span>
                    </div>
                  </div>
                  <div
                    className="w-16 h-14 rounded-lg flex items-center justify-center font-display text-2xl font-extrabold text-white border-2 shrink-0 order-1 lg:order-2"
                    style={{
                      backgroundColor: homeTeam.primaryColor,
                      borderColor: homeTeam.secondaryColor,
                    }}
                  >
                    {homeTeam.abbr}
                  </div>
                </div>
              </div>
            </section>
          );
        })()
      ) : (
        /* BYE WEEK Card */
        <section
          aria-label="휴식 주 안내"
          className="bg-[#131A26] border border-sky-400/35 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-lg bg-sky-400/15 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
              <Coffee className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-mono-num font-bold text-sky-400">
                WEEK {season.currentWeek} / {totalWeeks} · BYE WEEK
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white mt-1">
                {userTeam.name} 공식 휴식 주 (Bye Week)
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                이번 주는 선수단 회복 기간입니다. 타 구장 {otherGamesCount}경기를 시뮬레이션하고 다음 주차로 진행하세요.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onQuickSimWeek}
              className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              <span>휴식 주 진행 (타 구장 시뮬레이션)</span>
            </button>
            <button
              type="button"
              data-testid="sim-rest-regular-btn"
              onClick={onSimRestOfRegularSeason}
              className="px-3.5 py-2.5 rounded-lg text-sm font-semibold text-slate-100 bg-[#1C2638] hover:bg-[#26344D] border border-white/15 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ChevronsRight className="w-4 h-4 text-amber-400" />
              <span>정규시즌 빠른 완료</span>
            </button>
          </div>
        </section>
      )}

      {/* Franchise Key Players (핵심 스타 3인방) Dashboard */}
      <KeyPlayersSection
        team={userTeam}
        keyPlayers={keyPlayers}
        seasonYear={season.seasonYear}
        mode={season.mode}
      />

      {/* User's Complete Season Schedule Grid */}
      <section
        aria-label={`팀 ${totalWeeks}주 정규시즌 일정표`}
        className="bg-[#131A26] border border-white/[0.08] rounded-xl overflow-hidden"
      >
        <div className="px-5 py-3 bg-[#101723] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {userTeam.name} {totalWeeks}주 정규시즌 일정 ({gamesPerTeam}경기
              {byeCount > 0 ? ` + ${byeCount} Bye` : ''})
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono-num">
            완료된 경기 클릭 시 박스스코어 확인
          </span>
        </div>

        <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {fullSchedule.map(({ week, game }) => {
            const isCurrent = week === season.currentWeek;

            if (!game) {
              return (
                <div
                  key={`sch-w${week}`}
                  className={`rounded-lg p-3 border text-left ${
                    isCurrent
                      ? 'bg-sky-500/10 border-sky-400'
                      : 'bg-[#0E1521] border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className="text-slate-400">WK {week}</span>
                    <span className="text-sky-400 font-bold">BYE</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-300 mt-2">
                    휴식 주
                  </div>
                </div>
              );
            }

            const isHome = game.homeTeamId === season.userTeamId;
            const opp = getSeasonTeam(
              season,
              isHome ? game.awayTeamId : game.homeTeamId
            );
            const awayDisplay = getSeasonTeam(season, game.awayTeamId);
            const homeDisplay = getSeasonTeam(season, game.homeTeamId);
            const myPts = isHome ? game.homeScore : game.awayScore;
            const oppPts = isHome ? game.awayScore : game.homeScore;
            const outcome = !game.played
              ? null
              : myPts > oppPts
                ? 'W'
                : myPts < oppPts
                  ? 'L'
                  : 'T';

            const canOpenBox = Boolean(game.played && game.boxScore);

            return (
              <button
                key={game.id}
                type="button"
                disabled={!canOpenBox}
                onClick={() => {
                  if (game.boxScore) {
                    onOpenBoxScore(
                      game.boxScore,
                      `WEEK ${week} · ${awayDisplay.abbr} @ ${homeDisplay.abbr}`
                    );
                  }
                }}
                className={`rounded-lg p-3 border text-left transition-colors ${
                  isCurrent
                    ? 'bg-[#1B273B] border-amber-400 ring-1 ring-amber-400/30'
                    : canOpenBox
                      ? 'bg-[#101826] border-white/[0.08] hover:border-white/25 cursor-pointer'
                      : 'bg-[#0E1521] border-white/[0.06] cursor-default'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono-num">
                  <span
                    className={
                      isCurrent ? 'text-amber-400 font-bold' : 'text-slate-400'
                    }
                  >
                    WK {week}
                  </span>
                  <span className="text-slate-500">
                    {isHome ? 'vs' : '@'} {game.isDivisionGame ? 'DIV' : ''}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <span
                    className="w-7 h-6 rounded flex items-center justify-center font-display text-xs font-extrabold text-white border shrink-0"
                    style={{
                      backgroundColor: opp.primaryColor,
                      borderColor: opp.secondaryColor,
                    }}
                  >
                    {opp.abbr}
                  </span>
                  <span className="text-xs font-semibold text-slate-200 truncate flex-1">
                    {opp.nickname}
                  </span>
                  {(season.nemesisList ?? []).some((n) => n.teamId === opp.id) && (
                    <span title="숙적 (NEMESIS)" className="text-[11px] shrink-0">
                      🔥
                    </span>
                  )}
                  {!(season.nemesisList ?? []).some((n) => n.teamId === opp.id) &&
                    (season.coachingTree ?? []).some((c) => c.teamId === opp.id) && (
                      <span title="제자 감독 구단" className="text-[11px] shrink-0">
                        🎓
                      </span>
                    )}
                </div>

                <div className="mt-2 text-xs font-mono-num flex items-center justify-between gap-1">
                  {outcome ? (
                    <span
                      className={`font-bold ${
                        outcome === 'W'
                          ? 'text-emerald-400'
                          : outcome === 'L'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                      }`}
                    >
                      {outcome} {myPts}-{oppPts}
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      {isCurrent ? '예정 (이번 주)' : '예정'}
                    </span>
                  )}
                  {game.isScorigami && (
                    <span
                      data-testid="scorigami-badge"
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/60 text-fuchsia-300"
                    >
                      🚨 SG
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

