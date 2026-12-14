import {
  ChevronsRight,
  Crown,
  FastForward,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  Trophy,
  Zap,
} from 'lucide-react';
import { CONFERENCES, type Conference } from '../../data/nflTeams';
import type { HistoricalEraRules } from '../../data/nflHistory';
import {
  getPlayoffRoundLabel,
  getRoundMatchups,
  getSuperBowlRoman,
  getUserCurrentPlayoffMatchup,
  getUserPostseasonStatus,
  getWildCardSeedPairs,
  type PlayoffMatchup,
} from '../../engine/playoffs';
import {
  formatRecord,
  formatWinPct,
  getConferencePlayoffPicture,
  getDivisionWinPct,
  getSeasonEraRules,
  getSeasonTeam,
  type FranchiseSeasonState,
  type PlayoffSeedEntry,
  type TeamStanding,
} from '../../engine/season';
import {
  SCORIGAMI_TIER_META,
  classifyScorigamiTier,
} from '../../engine/franchiseMeta';
import type { BoxScoreSnapshot } from '../../engine/types';

interface SeasonPlayoffsTabProps {
  season: FranchiseSeasonState;
  standings: Record<string, TeamStanding>;
  onEnterPostseason: () => void;
  onPlayPlayoffGame: (matchup: PlayoffMatchup) => void;
  onSimPlayoffRound: () => void;
  onSimRestOfPostseason?: () => void;
  onOpenBoxScore: (boxScore: BoxScoreSnapshot, subtitle: string) => void;
  onOpenCelebration: () => void;
  onStartNewSeason: () => void;
}

function BracketTeamLine({
  season,
  teamId,
  seed,
  score,
  isWinner,
  isEliminated,
  isUser,
  recordLabel,
}: {
  season: FranchiseSeasonState;
  teamId: string | null;
  seed?: number;
  score?: number;
  isWinner?: boolean;
  isEliminated?: boolean;
  isUser?: boolean;
  recordLabel?: string;
}) {
  if (!teamId) {
    return (
      <div className="px-2.5 py-2 flex items-center justify-between text-xs text-slate-500">
        <span>TBD</span>
        <span className="font-mono-num">-</span>
      </div>
    );
  }

  const team = getSeasonTeam(season, teamId);
  return (
    <div
      className={`px-2.5 py-1.5 flex items-center justify-between gap-2 transition-opacity ${
        isEliminated ? 'opacity-45' : ''
      } ${isUser ? 'bg-amber-400/[0.10]' : ''}`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        {seed !== undefined && (
          <span
            className={`w-4 text-[10px] font-mono-num font-bold shrink-0 ${
              seed === 1 ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            #{seed}
          </span>
        )}
        <span
          className="w-6 h-5 rounded flex items-center justify-center font-display text-[11px] font-extrabold text-white border shrink-0"
          style={{
            backgroundColor: team.primaryColor,
            borderColor: team.secondaryColor,
          }}
        >
          {team.abbr}
        </span>
        <span
          className={`text-xs truncate ${
            isWinner
              ? 'font-bold text-white'
              : isUser
                ? 'font-bold text-amber-300'
                : 'font-medium text-slate-200'
          }`}
        >
          {team.nickname}
        </span>
      </div>
      <div className="font-mono-num text-xs shrink-0">
        {score !== undefined ? (
          <span
            className={
              isWinner ? 'font-extrabold text-amber-300' : 'text-slate-400'
            }
          >
            {score}
          </span>
        ) : (
          <span className="text-[10px] text-slate-500">{recordLabel ?? ''}</span>
        )}
      </div>
    </div>
  );
}

function BracketMatchCard({
  season,
  matchup,
  userTeamId,
  onOpenBoxScore,
  onPlayPlayoffGame,
  labelOverride,
}: {
  season: FranchiseSeasonState;
  matchup: PlayoffMatchup | null;
  userTeamId: string;
  onOpenBoxScore: (boxScore: BoxScoreSnapshot, subtitle: string) => void;
  onPlayPlayoffGame?: (matchup: PlayoffMatchup) => void;
  labelOverride?: string;
}) {
  if (!matchup) {
    return (
      <div className="rounded-lg bg-[#0E1521] border border-dashed border-white/[0.08] overflow-hidden">
        <div className="px-2.5 py-1 bg-[#111927] border-b border-white/[0.05] text-[10px] font-mono-num text-slate-500">
          {labelOverride ?? 'TBD'}
        </div>
        <div className="divide-y divide-white/[0.05]">
          <BracketTeamLine season={season} teamId={null} />
          <BracketTeamLine season={season} teamId={null} />
        </div>
      </div>
    );
  }

  const involvesUser =
    matchup.homeTeamId === userTeamId || matchup.awayTeamId === userTeamId;
  const clickableBox = Boolean(matchup.played && matchup.boxScore);
  const clickablePlay = Boolean(
    season.postseason?.active &&
      season.postseason.currentRound === matchup.round &&
      involvesUser &&
      !matchup.played &&
      onPlayPlayoffGame
  );
  const homeWon = matchup.played && matchup.winnerTeamId === matchup.homeTeamId;
  const awayWon = matchup.played && matchup.winnerTeamId === matchup.awayTeamId;
  const isSuperBowl = matchup.round === 'SUPER_BOWL';

  const cardInner = (
    <>
      <div
        className={`px-2.5 py-1 border-b flex items-center justify-between gap-1 text-[10px] font-mono-num ${
          isSuperBowl
            ? 'bg-amber-400/15 border-amber-400/30 text-amber-300 font-bold'
            : 'bg-[#101723] border-white/[0.06] text-slate-400'
        }`}
      >
        <span className="truncate">{labelOverride ?? matchup.slotLabel}</span>
        <div className="flex items-center gap-1 shrink-0">
          {matchup.isScorigami &&
            (() => {
              const meta =
                SCORIGAMI_TIER_META[
                  matchup.scorigamiTier ??
                    classifyScorigamiTier(matchup.homeScore, matchup.awayScore)
                ];
              return (
                <span
                  data-testid="scorigami-badge"
                  className={`px-1 py-0.5 rounded border text-[9px] font-extrabold ${meta.badgeClass}`}
                >
                  🚨 {meta.labelKo}
                </span>
              );
            })()}
          {matchup.played && (
            <span className="text-emerald-400 font-bold">
              {matchup.boxScore?.wentToOvertime ? 'F/OT' : 'FINAL'}
            </span>
          )}
        </div>
      </div>
      <div className="divide-y divide-white/[0.06]">
        <BracketTeamLine
          season={season}
          teamId={matchup.awayTeamId}
          seed={matchup.awaySeed}
          score={matchup.played ? matchup.awayScore : undefined}
          isWinner={awayWon}
          isEliminated={matchup.played && !awayWon}
          isUser={matchup.awayTeamId === userTeamId}
        />
        <BracketTeamLine
          season={season}
          teamId={matchup.homeTeamId}
          seed={matchup.homeSeed}
          score={matchup.played ? matchup.homeScore : undefined}
          isWinner={homeWon}
          isEliminated={matchup.played && !homeWon}
          isUser={matchup.homeTeamId === userTeamId}
        />
      </div>
    </>
  );

  const baseBorder = isSuperBowl
    ? 'border-amber-400/60 bg-[#151F31]'
    : involvesUser && !matchup.played
      ? 'border-amber-400/70 bg-[#152033]'
      : 'border-white/[0.09] bg-[#131A26]';

  if (clickableBox) {
    return (
      <button
        type="button"
        onClick={() =>
          matchup.boxScore &&
          onOpenBoxScore(matchup.boxScore, matchup.slotLabel)
        }
        className={`w-full text-left rounded-lg border overflow-hidden hover:border-amber-400/70 transition-colors cursor-pointer ${baseBorder}`}
      >
        {cardInner}
      </button>
    );
  }

  if (clickablePlay && onPlayPlayoffGame) {
    return (
      <button
        type="button"
        data-testid={`bracket-play-${matchup.round.toLowerCase()}`}
        onClick={() => onPlayPlayoffGame(matchup)}
        className={`w-full text-left rounded-lg border-2 border-amber-400 bg-[#162236] overflow-hidden hover:bg-[#1C2B45] transition-colors cursor-pointer shadow-[0_0_20px_rgba(245,158,11,0.18)]`}
      >
        {cardInner}
        <div className="px-2.5 py-1.5 bg-amber-400 text-slate-950 text-[11px] font-extrabold flex items-center justify-center gap-1">
          <Play className="w-3 h-3 fill-current" />
          <span>{isSuperBowl ? '슈퍼볼 직접 플레이' : '직접 경기 플레이'}</span>
        </div>
      </button>
    );
  }

  return (
    <div className={`rounded-lg border overflow-hidden ${baseBorder}`}>
      {cardInner}
    </div>
  );
}

function SeedByeCard({
  season,
  entry,
  userTeamId,
}: {
  season: FranchiseSeasonState;
  entry: PlayoffSeedEntry;
  userTeamId: string;
}) {
  const isUser = entry.standing.team.id === userTeamId;
  return (
    <div
      className={`rounded-lg border overflow-hidden ${
        isUser
          ? 'bg-[#172336] border-amber-400/60'
          : 'bg-[#121926] border-amber-400/25'
      }`}
    >
      <div className="px-2.5 py-1 bg-amber-400/10 border-b border-amber-400/20 flex items-center justify-between text-[10px] font-mono-num font-bold text-amber-300">
        <span>#{entry.seed} SEED BYE</span>
        <span>1R 부전승</span>
      </div>
      <BracketTeamLine
        season={season}
        teamId={entry.standing.team.id}
        seed={entry.seed}
        isUser={isUser}
        recordLabel={formatRecord(entry.standing)}
      />
    </div>
  );
}

function SeedRow({
  entry,
  userTeamId,
  eraRules,
}: {
  entry: PlayoffSeedEntry;
  userTeamId: string;
  eraRules: HistoricalEraRules;
}) {
  const { standing, seed, status } = entry;
  const isUser = standing.team.id === userTeamId;
  const confLabel = eraRules.conferenceLabels[standing.team.conference];
  const divLabel = eraRules.divisionLabels[standing.team.division];

  const statusText =
    status === 'BYE'
      ? '1R BYE'
      : status === 'DIV_LEADER'
        ? `${divLabel} 1위`
        : status === 'WILD_CARD'
          ? 'WILD CARD'
          : 'IN THE HUNT';

  const statusColor =
    status === 'BYE'
      ? 'text-amber-400 font-bold'
      : status === 'DIV_LEADER'
        ? 'text-emerald-400 font-semibold'
        : status === 'WILD_CARD'
          ? 'text-sky-400 font-semibold'
          : 'text-slate-500';

  const divPct = getDivisionWinPct(standing);

  return (
    <div
      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
        isUser ? 'bg-amber-400/[0.09]' : ''
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className={`w-6 text-center font-display text-lg font-extrabold tabular-nums ${
            seed === 1
              ? 'text-amber-400'
              : seed <= eraRules.playoffTeamsPerConf
                ? 'text-white'
                : 'text-slate-500'
          }`}
        >
          #{seed}
        </span>

        <span
          className="w-8 h-6 rounded flex items-center justify-center font-display text-xs font-extrabold text-white border shrink-0"
          style={{
            backgroundColor: standing.team.primaryColor,
            borderColor: standing.team.secondaryColor,
          }}
        >
          {standing.team.abbr}
        </span>

        <div className="min-w-0">
          <div
            className={`text-sm truncate ${
              isUser
                ? 'font-bold text-amber-300'
                : 'font-semibold text-slate-100'
            }`}
          >
            {standing.team.name}
          </div>
          <div className="text-[11px] font-mono-num text-slate-400">
            {confLabel} {divLabel} ·{' '}
            <span className={statusColor}>{statusText}</span>
          </div>
        </div>
      </div>

      <div className="text-right font-mono-num shrink-0">
        <div className="text-sm font-bold text-white">
          {formatRecord(standing)}
        </div>
        <div className="text-[11px] text-slate-400">
          {formatWinPct(standing.winPct)} · DIV {formatWinPct(divPct)} ·{' '}
          <span
            className={
              standing.pointDiff > 0
                ? 'text-emerald-400'
                : standing.pointDiff < 0
                  ? 'text-rose-400'
                  : 'text-slate-400'
            }
          >
            {standing.pointDiff > 0
              ? `+${standing.pointDiff}`
              : standing.pointDiff}
          </span>
        </div>
      </div>
    </div>
  );
}

export function SeasonPlayoffsTab({
  season,
  standings,
  onEnterPostseason,
  onPlayPlayoffGame,
  onSimPlayoffRound,
  onSimRestOfPostseason,
  onOpenBoxScore,
  onOpenCelebration,
  onStartNewSeason,
}: SeasonPlayoffsTabProps) {
  const eraRules = getSeasonEraRules(season);
  const totalWeeks = season.totalWeeks ?? eraRules.totalWeeks;
  const teamsPerConf = eraRules.playoffTeamsPerConf;
  const totalPlayoffTeams = teamsPerConf * 2;
  const byeCount = eraRules.byeCountPerConf;
  const startRound = eraRules.startingPlayoffRound;

  const po = season.postseason;
  const isRegSeasonComplete = season.currentWeek > totalWeeks;
  const userPlayoffMatch = getUserCurrentPlayoffMatchup(season);
  const userStatus = getUserPostseasonStatus(season);

  // Find the exact elimination game if user lost in an earlier postseason round
  const userEliminationGame = po
    ? [...po.matchups]
        .reverse()
        .find(
          (m) =>
            m.played &&
            (m.homeTeamId === season.userTeamId ||
              m.awayTeamId === season.userTeamId) &&
            m.winnerTeamId !== season.userTeamId
        ) ?? null
    : null;

  const liveSeeds: Record<Conference, PlayoffSeedEntry[]> = {
    AFC: getConferencePlayoffPicture(standings, 'AFC', eraRules),
    NFC: getConferencePlayoffPicture(standings, 'NFC', eraRules),
  };

  // Helper to get projected or actual conference matchups for any historical format
  const getBracketColumnData = (conf: Conference) => {
    const confLabel = eraRules.conferenceLabels[conf];
    const seedsN = po ? po.seeds[conf] : liveSeeds[conf].slice(0, teamsPerConf);
    const byeSeeds = seedsN.slice(0, byeCount);

    const wcActual = po
      ? getRoundMatchups(po, 'WILD_CARD').filter((m) => m.conference === conf)
      : null;

    const wcPairs =
      startRound === 'WILD_CARD' ? getWildCardSeedPairs(teamsPerConf) : [];

    const wcProjected: PlayoffMatchup[] = wcPairs
      .filter(([hiSeed, loSeed]) => seedsN[hiSeed - 1] && seedsN[loSeed - 1])
      .map(([hiSeed, loSeed]) => {
        const hi = seedsN[hiSeed - 1];
        const lo = seedsN[loSeed - 1];
        return {
          id: `proj-wc-${conf}-${hi.seed}v${lo.seed}`,
          round: 'WILD_CARD',
          conference: conf,
          slotLabel: `${confLabel} #${hi.seed} vs #${lo.seed}`,
          homeTeamId: hi.standing.team.id,
          awayTeamId: lo.standing.team.id,
          homeSeed: hi.seed,
          awaySeed: lo.seed,
          neutralSite: false,
          played: false,
          homeScore: 0,
          awayScore: 0,
          winnerTeamId: null,
          winnerSeed: null,
          boxScore: null,
        };
      });

    const divActual = po
      ? getRoundMatchups(po, 'DIVISIONAL').filter((m) => m.conference === conf)
      : [];

    const divProjected: PlayoffMatchup[] =
      startRound === 'DIVISIONAL' && seedsN.length >= 4
        ? [
            [0, 3],
            [1, 2],
          ].map(([hiIdx, loIdx]) => {
            const hi = seedsN[hiIdx];
            const lo = seedsN[loIdx];
            return {
              id: `proj-div-${conf}-${hi.seed}v${lo.seed}`,
              round: 'DIVISIONAL',
              conference: conf,
              slotLabel: `${confLabel} #${hi.seed} vs #${lo.seed}`,
              homeTeamId: hi.standing.team.id,
              awayTeamId: lo.standing.team.id,
              homeSeed: hi.seed,
              awaySeed: lo.seed,
              neutralSite: false,
              played: false,
              homeScore: 0,
              awayScore: 0,
              winnerTeamId: null,
              winnerSeed: null,
              boxScore: null,
            };
          })
        : [];

    const confActual = po
      ? getRoundMatchups(po, 'CONFERENCE').find((m) => m.conference === conf) ??
        null
      : null;

    const confProjected: PlayoffMatchup | null =
      startRound === 'CONFERENCE' && seedsN.length >= 2
        ? {
            id: `proj-conf-${conf}-1v2`,
            round: 'CONFERENCE',
            conference: conf,
            slotLabel: `${confLabel} CHAMPIONSHIP (#1 vs #2)`,
            homeTeamId: seedsN[0].standing.team.id,
            awayTeamId: seedsN[1].standing.team.id,
            homeSeed: seedsN[0].seed,
            awaySeed: seedsN[1].seed,
            neutralSite: false,
            played: false,
            homeScore: 0,
            awayScore: 0,
            winnerTeamId: null,
            winnerSeed: null,
            boxScore: null,
          }
        : null;

    return {
      byeSeeds,
      wcGames: wcActual && wcActual.length > 0 ? wcActual : wcProjected,
      divGames: divActual.length > 0 ? divActual : divProjected,
      confGame: confActual ?? confProjected,
    };
  };

  const afcBracket = getBracketColumnData('AFC');
  const nfcBracket = getBracketColumnData('NFC');
  const afcLabel = eraRules.conferenceLabels.AFC;
  const nfcLabel = eraRules.conferenceLabels.NFC;

  const superBowlGame = po
    ? getRoundMatchups(po, 'SUPER_BOWL')[0] ?? null
    : null;
  const championTeam = po?.championTeamId
    ? getSeasonTeam(season, po.championTeamId)
    : null;

  const sbRoman = getSuperBowlRoman(season.seasonYear);
  const currentRoundLabel = po
    ? getPlayoffRoundLabel(po.currentRound, season.seasonYear)
    : null;

  const seedFormulaSummary =
    teamsPerConf === 2
      ? '각 리그 동·서부 1위 (#1~#2) · 리그 챔피언십 → 슈퍼볼 직행'
      : teamsPerConf === 4
        ? '디비전 1위 + 와일드카드 (#1~#4) · 디비저널 라운드 바로 개막'
        : teamsPerConf === 5
          ? '디비전 1위(#1~#3 부전승) + 와일드카드(#4~#5) · 10팀 포스트시즌'
          : teamsPerConf === 6
            ? '상위 2시드(#1~#2 부전승) + 와일드카드(#3 vs #6, #4 vs #5) · 12팀 포스트시즌'
            : '디비전 1위(#1~#4) + 와일드카드(#5~#7) · #1 부전승 · 14팀 포스트시즌';

  const confSeedChip =
    teamsPerConf === 2
      ? '#1–#2 LEAGUE CHAMP'
      : teamsPerConf === 4
        ? '#1–#3 DIV · #4 WC'
        : teamsPerConf === 5
          ? '#1–#3 BYE · #4–#5 WC'
          : teamsPerConf === 6
            ? '#1–#2 BYE · #3–#6 WC'
            : '#1 BYE · #2–#4 DIV · #5–#7 WC';

  const superBowlCenterColumn = (
    <div className="space-y-3">
      <div className="text-[11px] font-mono-num font-bold text-amber-400 text-center pb-1 border-b border-amber-400/30 flex items-center justify-center gap-1">
        <Trophy className="w-3.5 h-3.5" />
        <span>SUPER BOWL {sbRoman}</span>
      </div>
      <BracketMatchCard
        season={season}
        matchup={superBowlGame}
        userTeamId={season.userTeamId}
        onOpenBoxScore={onOpenBoxScore}
        onPlayPlayoffGame={onPlayPlayoffGame}
        labelOverride={`SUPER BOWL ${sbRoman}`}
      />
      {championTeam && (
        <button
          type="button"
          onClick={onOpenCelebration}
          className="w-full rounded-lg p-2.5 border text-center transition-transform hover:scale-[1.02] cursor-pointer"
          style={{
            backgroundColor: championTeam.primaryColor,
            borderColor: championTeam.secondaryColor,
          }}
        >
          <div className="text-[10px] font-mono-num font-bold text-amber-200 tracking-wider">
            CHAMPION
          </div>
          <div className="font-display text-lg font-extrabold text-white leading-tight mt-0.5">
            {championTeam.abbr} · {championTeam.nickname}
          </div>
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header & Active Postseason Control Strip */}
      <section className="bg-[#131A26] border border-white/[0.09] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="font-bold text-amber-400">
              {currentRoundLabel
                ? `POSTSEASON · ${currentRoundLabel.en}`
                : isRegSeasonComplete
                  ? `${totalWeeks}주차 정규시즌 완료 · 포스트시즌 대기`
                  : `LIVE PLAYOFF PICTURE · WEEK ${season.currentWeek}`}
            </span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white mt-1">
            {currentRoundLabel
              ? currentRoundLabel.ko
              : `${season.seasonYear} ${totalPlayoffTeams}팀 플레이오프 브래킷 & 시드 현황`}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {seedFormulaSummary} · 타이브레이커: 승자승 → 디비전 승률 → 득실점 차 · 연장 무승부 없음
          </p>
        </div>

        {/* Contextual Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!po && isRegSeasonComplete && (
            <button
              type="button"
              data-testid="enter-postseason-btn"
              onClick={onEnterPostseason}
              className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              <span>포스트시즌 진입</span>
            </button>
          )}

          {po && po.currentRound !== 'COMPLETE' && (
            <>
              {userPlayoffMatch && (
                <button
                  type="button"
                  data-testid="play-playoff-game-btn"
                  onClick={() => onPlayPlayoffGame(userPlayoffMatch)}
                  className="px-4 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{currentRoundLabel?.ko} 직접 플레이</span>
                </button>
              )}
              <button
                type="button"
                data-testid="sim-playoff-round-btn"
                onClick={onSimPlayoffRound}
                className={`px-4 py-2.5 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  userPlayoffMatch
                    ? 'text-slate-100 bg-[#1C2638] hover:bg-[#27354E] border border-white/15'
                    : 'text-slate-950 bg-amber-400 hover:bg-amber-300'
                }`}
              >
                <FastForward className="w-4 h-4" />
                <span>
                  {userPlayoffMatch
                    ? `${currentRoundLabel?.ko} 시뮬레이션`
                    : `${currentRoundLabel?.ko} 관전 시뮬레이션`}
                </span>
              </button>
              {!userPlayoffMatch &&
                userStatus !== 'BYE' &&
                onSimRestOfPostseason && (
                  <button
                    type="button"
                    data-testid="sim-rest-postseason-btn"
                    onClick={onSimRestOfPostseason}
                    className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-100 bg-[#1C2638] hover:bg-[#27354E] border border-white/15 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ChevronsRight className="w-4 h-4 text-amber-400" />
                    <span>남은 포스트시즌 전체 완료</span>
                  </button>
                )}
            </>
          )}

          {po && po.currentRound === 'COMPLETE' && (
            <>
              <button
                type="button"
                data-testid="open-celebration-btn"
                onClick={onOpenCelebration}
                className="px-4 py-2.5 rounded-lg text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                <span>우승 축하 화면 보기</span>
              </button>
              <button
                type="button"
                data-testid="playoffs-start-offseason-btn"
                onClick={onStartNewSeason}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-100 bg-[#1C2638] hover:bg-[#27354E] border border-white/15 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>오프시즌 진행 → 새 시즌 시작</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Active User Playoff / Super Bowl Spotlight Card right inside Playoffs Tab */}
      {po && po.currentRound !== 'COMPLETE' && userPlayoffMatch && (() => {
        const awayTeam = getSeasonTeam(season, userPlayoffMatch.awayTeamId);
        const homeTeam = getSeasonTeam(season, userPlayoffMatch.homeTeamId);
        const awaySt = standings[awayTeam.id];
        const homeSt = standings[homeTeam.id];
        const isSb = userPlayoffMatch.round === 'SUPER_BOWL';
        return (
          <section
            data-testid="playoff-user-spotlight"
            className={`rounded-xl overflow-hidden border-2 ${
              isSb
                ? 'bg-gradient-to-r from-[#141D2E] via-[#1C2434] to-[#141D2E] border-amber-400/80 shadow-[0_8px_32px_rgba(245,158,11,0.16)]'
                : 'bg-[#131C2B] border-amber-400/50'
            }`}
          >
            <div className="px-5 py-2.5 bg-[#0E1624] border-b border-amber-400/25 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span className="font-extrabold text-amber-300">
                  {isSb
                    ? `MY TEAM SUPER BOWL ${sbRoman} 출전!`
                    : `MY TEAM · ${currentRoundLabel?.en}`}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-200 font-sans font-semibold">
                  {userPlayoffMatch.slotLabel}
                </span>
              </div>
              <span className="text-amber-200/85">
                단판 승부 · 무승부 없음 (무제한 연장)
              </span>
            </div>

            <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              {/* Away Team */}
              <div className="lg:col-span-4 flex items-center gap-3.5">
                <div
                  className="w-14 h-12 rounded-lg flex items-center justify-center font-display text-xl font-extrabold text-white border-2 shrink-0"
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
                  <div className="text-base sm:text-lg font-bold text-white truncate">
                    {awayTeam.name}
                  </div>
                  <div className="flex items-center gap-2.5 text-xs font-mono-num text-slate-300 mt-0.5">
                    {awaySt && (
                      <span className="font-bold text-white">
                        {formatRecord(awaySt)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Zap className="w-3 h-3" /> {awayTeam.offenseRating}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-sky-300">
                      <Shield className="w-3 h-3" /> {awayTeam.defenseRating}
                    </span>
                  </div>
                </div>
              </div>

              {/* Center Play / Sim Controls */}
              <div className="lg:col-span-4 flex flex-col items-center gap-2.5 text-center">
                <div className="font-display text-2xl font-extrabold text-amber-400 tracking-widest">
                  {userPlayoffMatch.neutralSite ? 'VS' : '@'}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    data-testid="spotlight-play-playoff-btn"
                    onClick={() => onPlayPlayoffGame(userPlayoffMatch)}
                    className="px-5 py-2.5 rounded-lg text-sm font-extrabold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {isSb
                        ? `슈퍼볼 ${sbRoman} 직접 플레이`
                        : '직접 경기 플레이'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onSimPlayoffRound}
                    className="px-3.5 py-2.5 rounded-lg text-xs font-semibold text-slate-200 bg-[#1B2639] hover:bg-[#25334C] border border-white/15 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FastForward className="w-3.5 h-3.5 text-amber-400" />
                    <span>빠른 시뮬</span>
                  </button>
                </div>
              </div>

              {/* Home Team */}
              <div className="lg:col-span-4 flex items-center lg:justify-end gap-3.5">
                <div className="min-w-0 lg:text-right order-2 lg:order-1">
                  <div className="text-[11px] font-mono-num text-amber-400">
                    #{userPlayoffMatch.homeSeed} SEED ·{' '}
                    {userPlayoffMatch.neutralSite
                      ? eraRules.conferenceLabels.NFC
                      : 'HOME'}
                    {homeTeam.id === season.userTeamId ? ' · MY TEAM' : ''}
                  </div>
                  <div className="text-base sm:text-lg font-bold text-white truncate">
                    {homeTeam.name}
                  </div>
                  <div className="flex items-center lg:justify-end gap-2.5 text-xs font-mono-num text-slate-300 mt-0.5">
                    {homeSt && (
                      <span className="font-bold text-white">
                        {formatRecord(homeSt)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Zap className="w-3 h-3" /> {homeTeam.offenseRating}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-sky-300">
                      <Shield className="w-3 h-3" /> {homeTeam.defenseRating}
                    </span>
                  </div>
                </div>
                <div
                  className="w-14 h-12 rounded-lg flex items-center justify-center font-display text-xl font-extrabold text-white border-2 shrink-0 order-1 lg:order-2"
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
      })()}

      {/* Round Status Notice for User when BYE or Eliminated/Missed */}
      {po &&
        po.currentRound !== 'COMPLETE' &&
        (userStatus === 'BYE' ||
          userStatus === 'ELIMINATED' ||
          userStatus === 'MISSED') && (
          <div
            data-testid="playoff-spectator-banner"
            className={`px-4 py-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
              userStatus === 'BYE'
                ? 'bg-[#111927] border-sky-400/30 text-slate-200'
                : 'bg-rose-950/30 border-rose-500/35 text-rose-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <ShieldAlert
                className={`w-4 h-4 shrink-0 ${
                  userStatus === 'BYE' ? 'text-sky-400' : 'text-rose-400'
                }`}
              />
              <span>
                {userStatus === 'BYE' ? (
                  '1라운드 부전승(BYE)! 와일드카드 라운드를 시뮬레이션하면 디비저널 라운드에서 리시딩된 상대와 홈 경기를 직접 지휘합니다.'
                ) : userStatus === 'MISSED' ? (
                  '정규시즌에서 플레이오프 진출에 실패하여 관전 모드입니다. 남은 라운드를 시뮬레이션하거나 [남은 포스트시즌 전체 완료]로 바로 오프시즌으로 이동할 수 있습니다.'
                ) : (
                  <>
                    <strong>포스트시즌 탈락 (관전 모드):</strong>{' '}
                    {userEliminationGame ? (
                      <>
                        {getPlayoffRoundLabel(userEliminationGame.round, season.seasonYear).ko}에서{' '}
                        {getSeasonTeam(season, userEliminationGame.awayTeamId).abbr}{' '}
                        {userEliminationGame.awayScore} - {userEliminationGame.homeScore}{' '}
                        {getSeasonTeam(season, userEliminationGame.homeTeamId).abbr} 패배로 여정이 종료되었습니다.{' '}
                      </>
                    ) : (
                      '이번 시즌 플레이오프 여정이 종료되었습니다. '
                    )}
                    남은 경기는 타 구단 일정이므로 관전 시뮬레이션으로 진행됩니다.
                  </>
                )}
              </span>
            </div>
          </div>
        )}

      {/* Visual Era-Adaptive Symmetrical Tournament Bracket */}
      <section
        aria-label="플레이오프 토너먼트 브래킷"
        data-testid="playoff-bracket"
        className="bg-[#111824] border border-white/[0.08] rounded-xl p-4 sm:p-5 overflow-x-auto"
      >
        {startRound === 'CONFERENCE' ? (
          /* 4-Team Era (1966-1969): 3-Column Symmetrical Bracket */
          <div className="min-w-[680px] max-w-4xl mx-auto grid grid-cols-3 gap-5 items-center">
            <div className="space-y-3">
              <div className="text-[11px] font-mono-num font-bold text-rose-300 text-center pb-1 border-b border-white/[0.07]">
                {afcLabel} CHAMPIONSHIP
              </div>
              <BracketMatchCard
                season={season}
                matchup={afcBracket.confGame}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={`${afcLabel} CHAMP (#1 vs #2)`}
              />
            </div>

            {superBowlCenterColumn}

            <div className="space-y-3">
              <div className="text-[11px] font-mono-num font-bold text-sky-300 text-center pb-1 border-b border-white/[0.07]">
                {nfcLabel} CHAMPIONSHIP
              </div>
              <BracketMatchCard
                season={season}
                matchup={nfcBracket.confGame}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={`${nfcLabel} CHAMP (#1 vs #2)`}
              />
            </div>
          </div>
        ) : startRound === 'DIVISIONAL' ? (
          /* 8-Team Era (1970-1977): 5-Column Symmetrical Bracket */
          <div className="min-w-[860px] grid grid-cols-5 gap-3.5 items-center">
            <div className="space-y-4">
              <div className="text-[11px] font-mono-num font-bold text-rose-300 text-center pb-1 border-b border-white/[0.07]">
                {afcLabel} DIVISIONAL
              </div>
              <BracketMatchCard
                season={season}
                matchup={afcBracket.divGames[0] ?? null}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={
                  afcBracket.divGames[0]
                    ? `#${afcBracket.divGames[0].homeSeed} vs #${afcBracket.divGames[0].awaySeed}`
                    : '#1 vs #4'
                }
              />
              <BracketMatchCard
                season={season}
                matchup={afcBracket.divGames[1] ?? null}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={
                  afcBracket.divGames[1]
                    ? `#${afcBracket.divGames[1].homeSeed} vs #${afcBracket.divGames[1].awaySeed}`
                    : '#2 vs #3'
                }
              />
            </div>

            <div className="space-y-3">
              <div className="text-[11px] font-mono-num font-bold text-rose-300 text-center pb-1 border-b border-white/[0.07]">
                {afcLabel} CHAMP
              </div>
              <BracketMatchCard
                season={season}
                matchup={afcBracket.confGame}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={`${afcLabel} CHAMPIONSHIP`}
              />
            </div>

            {superBowlCenterColumn}

            <div className="space-y-3">
              <div className="text-[11px] font-mono-num font-bold text-sky-300 text-center pb-1 border-b border-white/[0.07]">
                {nfcLabel} CHAMP
              </div>
              <BracketMatchCard
                season={season}
                matchup={nfcBracket.confGame}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={`${nfcLabel} CHAMPIONSHIP`}
              />
            </div>

            <div className="space-y-4">
              <div className="text-[11px] font-mono-num font-bold text-sky-300 text-center pb-1 border-b border-white/[0.07]">
                {nfcLabel} DIVISIONAL
              </div>
              <BracketMatchCard
                season={season}
                matchup={nfcBracket.divGames[0] ?? null}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={
                  nfcBracket.divGames[0]
                    ? `#${nfcBracket.divGames[0].homeSeed} vs #${nfcBracket.divGames[0].awaySeed}`
                    : '#1 vs #4'
                }
              />
              <BracketMatchCard
                season={season}
                matchup={nfcBracket.divGames[1] ?? null}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={
                  nfcBracket.divGames[1]
                    ? `#${nfcBracket.divGames[1].homeSeed} vs #${nfcBracket.divGames[1].awaySeed}`
                    : '#2 vs #3'
                }
              />
            </div>
          </div>
        ) : (
          /* 10 / 12 / 14-Team Eras (1978+): 7-Column Symmetrical Bracket */
          <div className="min-w-[1060px] grid grid-cols-7 gap-3 items-center">
            {/* COL 1: AFC Wild Card */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono-num font-bold text-rose-400 text-center pb-1 border-b border-white/[0.07]">
                {afcLabel} WILD CARD
              </div>
              {afcBracket.byeSeeds.map((entry) => (
                <SeedByeCard
                  key={`bye-afc-${entry.seed}`}
                  season={season}
                  entry={entry}
                  userTeamId={season.userTeamId}
                />
              ))}
              {afcBracket.wcGames.map((g) => (
                <BracketMatchCard
                  key={g.id}
                  season={season}
                  matchup={g}
                  userTeamId={season.userTeamId}
                  onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                  labelOverride={`#${g.homeSeed} vs #${g.awaySeed}`}
                />
              ))}
            </div>

            {/* COL 2: AFC Divisional (Reseeded) */}
            <div className="space-y-5">
              <div className="text-[11px] font-mono-num font-bold text-rose-300 text-center pb-1 border-b border-white/[0.07]">
                {afcLabel} DIVISIONAL
              </div>
              <BracketMatchCard
                season={season}
                matchup={afcBracket.divGames[0] ?? null}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={
                  afcBracket.divGames[0]
                    ? `#${afcBracket.divGames[0].homeSeed} vs #${afcBracket.divGames[0].awaySeed} (리시딩)`
                    : '#1 vs 최저 시드 (리시딩)'
                }
              />
              <BracketMatchCard
                season={season}
                matchup={afcBracket.divGames[1] ?? null}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={
                  afcBracket.divGames[1]
                    ? `#${afcBracket.divGames[1].homeSeed} vs #${afcBracket.divGames[1].awaySeed}`
                    : '디비저널 2경기'
                }
              />
            </div>

            {/* COL 3: AFC Championship */}
            <div className="space-y-3">
              <div className="text-[11px] font-mono-num font-bold text-rose-300 text-center pb-1 border-b border-white/[0.07]">
                {afcLabel} CHAMP
              </div>
              <BracketMatchCard
                season={season}
                matchup={afcBracket.confGame}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={`${afcLabel} CHAMPIONSHIP`}
              />
            </div>

            {/* COL 4: Center SUPER BOWL */}
            {superBowlCenterColumn}

            {/* COL 5: NFC Championship */}
            <div className="space-y-3">
              <div className="text-[11px] font-mono-num font-bold text-sky-300 text-center pb-1 border-b border-white/[0.07]">
                {nfcLabel} CHAMP
              </div>
              <BracketMatchCard
                season={season}
                matchup={nfcBracket.confGame}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={`${nfcLabel} CHAMPIONSHIP`}
              />
            </div>

            {/* COL 6: NFC Divisional (Reseeded) */}
            <div className="space-y-5">
              <div className="text-[11px] font-mono-num font-bold text-sky-300 text-center pb-1 border-b border-white/[0.07]">
                {nfcLabel} DIVISIONAL
              </div>
              <BracketMatchCard
                season={season}
                matchup={nfcBracket.divGames[0] ?? null}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={
                  nfcBracket.divGames[0]
                    ? `#${nfcBracket.divGames[0].homeSeed} vs #${nfcBracket.divGames[0].awaySeed} (리시딩)`
                    : '#1 vs 최저 시드 (리시딩)'
                }
              />
              <BracketMatchCard
                season={season}
                matchup={nfcBracket.divGames[1] ?? null}
                userTeamId={season.userTeamId}
                onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                labelOverride={
                  nfcBracket.divGames[1]
                    ? `#${nfcBracket.divGames[1].homeSeed} vs #${nfcBracket.divGames[1].awaySeed}`
                    : '디비저널 2경기'
                }
              />
            </div>

            {/* COL 7: NFC Wild Card */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono-num font-bold text-sky-400 text-center pb-1 border-b border-white/[0.07]">
                {nfcLabel} WILD CARD
              </div>
              {nfcBracket.byeSeeds.map((entry) => (
                <SeedByeCard
                  key={`bye-nfc-${entry.seed}`}
                  season={season}
                  entry={entry}
                  userTeamId={season.userTeamId}
                />
              ))}
              {nfcBracket.wcGames.map((g) => (
                <BracketMatchCard
                  key={g.id}
                  season={season}
                  matchup={g}
                  userTeamId={season.userTeamId}
                  onOpenBoxScore={onOpenBoxScore}
                onPlayPlayoffGame={onPlayPlayoffGame}
                  labelOverride={`#${g.homeSeed} vs #${g.awaySeed}`}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Conference Seedings & In The Hunt */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {CONFERENCES.map((conf) => {
          const allSeeds = liveSeeds[conf];
          const inPlayoffs = allSeeds.slice(0, teamsPerConf);
          const inTheHunt = allSeeds.slice(teamsPerConf, teamsPerConf + 3);
          const confLabel = eraRules.conferenceLabels[conf];

          return (
            <section
              key={conf}
              className="bg-[#131A26] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 bg-[#101723] border-b border-white/[0.08] flex items-center justify-between">
                <h3 className="font-display text-xl font-extrabold tracking-wide text-white">
                  {confLabel} PLAYOFF SEEDS
                </h3>
                <span className="text-xs font-mono-num text-amber-400 font-semibold">
                  {confSeedChip}
                </span>
              </div>

              {/* Playoff Seeds */}
              <div className="divide-y divide-white/[0.05]">
                {inPlayoffs.map((entry) => (
                  <SeedRow
                    key={entry.standing.team.id}
                    entry={entry}
                    userTeamId={season.userTeamId}
                    eraRules={eraRules}
                  />
                ))}
              </div>

              {/* Cutoff Divider */}
              {inTheHunt.length > 0 && (
                <>
                  <div className="px-4 py-1.5 bg-rose-500/10 border-y border-rose-400/30 flex items-center justify-between text-[11px] font-mono-num font-bold text-rose-300">
                    <span>PLAYOFF CUTOFF LINE (TOP {teamsPerConf})</span>
                    <span>
                      IN THE HUNT (#{teamsPerConf + 1} ~ #
                      {Math.min(allSeeds.length, teamsPerConf + 3)} 추격권)
                    </span>
                  </div>

                  {/* Bubble Teams */}
                  <div className="divide-y divide-white/[0.05] opacity-85">
                    {inTheHunt.map((entry) => (
                      <SeedRow
                        key={entry.standing.team.id}
                        entry={entry}
                        userTeamId={season.userTeamId}
                        eraRules={eraRules}
                      />
                    ))}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

