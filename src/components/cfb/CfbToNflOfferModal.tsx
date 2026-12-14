import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Flame,
  Shield,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { NFL_TEAMS } from '../../data/nflTeams';
import type { CfbDynastyState } from '../../engine/cfbSeason';
import {
  extractCollegeCareerSummary,
  generateNflOffersForCfbCoach,
  type CfbToNflJobOffer,
} from '../../engine/cfbToNflBridge';
import { formatCoachDisplayTitle } from '../../engine/coachChronicle';

interface CfbToNflOfferModalProps {
  season: CfbDynastyState;
  onAcceptOffer: (targetNflTeamId: string, offer?: CfbToNflJobOffer | null) => void;
  onClose: () => void;
}

export function CfbToNflOfferModal({
  season,
  onAcceptOffer,
  onClose,
}: CfbToNflOfferModalProps) {
  const summary = useMemo(() => extractCollegeCareerSummary(season), [season]);
  const offers = useMemo(() => generateNflOffersForCfbCoach(season), [season]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    offers[0]?.teamId ?? 'KC'
  );
  const [showAllTeams, setShowAllTeams] = useState<boolean>(false);

  const selectedOffer = useMemo(
    () => offers.find((o) => o.teamId === selectedTeamId) ?? null,
    [offers, selectedTeamId]
  );

  const selectedTeamMeta = useMemo(
    () => NFL_TEAMS.find((t) => t.id === selectedTeamId) ?? NFL_TEAMS[0],
    [selectedTeamId]
  );

  const handleConfirm = () => {
    onAcceptOffer(selectedTeamId, selectedOffer);
  };

  return (
    <div
      data-testid="cfb-to-nfl-offer-modal"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-[#0F1623] border border-amber-400/35 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div
          className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4"
          style={{
            background: `linear-gradient(110deg, ${summary.primaryColor}55 0%, #0F1623 58%, #162238 100%)`,
          }}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num font-bold tracking-wider text-amber-300 uppercase">
              NFL HEAD COACHING CAROUSEL · COLLEGE-TO-PRO JUMP
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5 truncate">
              NFL 감독 진출 오퍼 브리핑
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {formatCoachDisplayTitle(season.career.coachName)} ({season.career.currentAge}세)의 대학 업적을 높이 평가한 NFL 구단들이 정식 감독직을 제안했습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* College Coaching Résumé Strip */}
          <div className="rounded-xl bg-[#0B121F] border border-white/[0.08] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0"
                style={{
                  backgroundColor: summary.primaryColor,
                  borderColor: summary.secondaryColor,
                }}
              >
                {summary.schoolAbbr}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono-num text-emerald-300 font-bold">
                  대학 커리어 이력서 · {summary.conferenceShort}
                </div>
                <div className="text-base font-extrabold text-white truncate">
                  {summary.schoolName} ({summary.seasonsCoached}시즌)
                </div>
                <div className="text-xs text-slate-400">
                  수락 시 현재 슬롯이 NFL 프랜차이즈로 전환되며, 대학 통산 기록과 타이틀은 NFL 커리어에 영구 보존됩니다.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:gap-3 shrink-0 font-mono-num tabular-nums text-center">
              <div className="rounded-lg bg-[#111A2B] border border-white/[0.06] px-2.5 py-2">
                <div className="text-[10px] text-slate-400">통산 전적</div>
                <div className="text-sm font-extrabold text-white">
                  {summary.totalWins}-{summary.totalLosses}
                </div>
              </div>
              <div className="rounded-lg bg-[#111A2B] border border-white/[0.06] px-2.5 py-2">
                <div className="text-[10px] text-slate-400">내셔널 우승</div>
                <div className="text-sm font-extrabold text-amber-300">
                  {summary.nationalChampionships}회
                </div>
              </div>
              <div className="rounded-lg bg-[#111A2B] border border-white/[0.06] px-2.5 py-2">
                <div className="text-[10px] text-slate-400">CFP / 컨퍼런스</div>
                <div className="text-sm font-extrabold text-sky-300">
                  {summary.cfpAppearances} / {summary.confChampionships}
                </div>
              </div>
              <div className="rounded-lg bg-[#111A2B] border border-white/[0.06] px-2.5 py-2">
                <div className="text-[10px] text-slate-400">하이즈먼</div>
                <div className="text-sm font-extrabold text-emerald-300">
                  {summary.heismanWinners}명
                </div>
              </div>
            </div>
          </div>

          {/* 4 Tailored NFL Offers */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                <span>구단주 공식 초청 오퍼 ({offers.length}개 구단)</span>
              </h3>
              <span className="text-[11px] text-slate-400">
                원하는 NFL 구단을 선택해 부임하세요
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {offers.map((offer) => {
                const isSelected = selectedTeamId === offer.teamId;
                const tierColor =
                  offer.tierLabel === 'CONTENDER'
                    ? 'text-amber-300'
                    : offer.tierLabel === 'RISING'
                      ? 'text-sky-300'
                      : 'text-emerald-300';

                return (
                  <button
                    key={offer.teamId}
                    type="button"
                    data-testid={`nfl-offer-card-${offer.teamId}`}
                    onClick={() => setSelectedTeamId(offer.teamId)}
                    className={`text-left rounded-xl p-4 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#17243A] border-amber-400 shadow-[0_0_0_1px_rgba(251,191,36,0.5)]'
                        : 'bg-[#111A2B] border-white/[0.08] hover:border-white/25'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-base font-extrabold text-white border-2 shrink-0"
                            style={{
                              backgroundColor: offer.primaryColor,
                              borderColor: offer.secondaryColor,
                            }}
                          >
                            {offer.teamAbbr}
                          </div>
                          <div className="min-w-0">
                            <div className={`text-[11px] font-bold ${tierColor}`}>
                              {offer.tierLabelKo} · {offer.conference} {offer.division}
                            </div>
                            <div className="text-base font-extrabold text-white truncate">
                              {offer.teamName}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className="text-xs font-extrabold text-amber-300">
                            OVR {offer.avgOvr}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {offer.contractYears}년 계약
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        &ldquo;{offer.gmPitch}&rdquo;
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num tabular-nums">
                      <div className="flex items-center gap-3">
                        <span className="text-amber-300 inline-flex items-center gap-1 font-bold">
                          <Zap className="w-3 h-3" />
                          OFF {offer.offenseRating}
                        </span>
                        <span className="text-sky-300 inline-flex items-center gap-1 font-bold">
                          <Shield className="w-3 h-3" />
                          DEF {offer.defenseRating}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="w-3 h-3 text-sky-400" />
                          신뢰 {offer.startingOwnerTrust}%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3 h-3 text-amber-400" />
                          민심 {offer.startingFanSupport}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional All-32 NFL Team Picker */}
          <div className="rounded-xl bg-[#0B121F] border border-white/[0.08] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAllTeams((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <span>32개 전 NFL 구단 중에서 직접 선택하기 (자유 지원)</span>
              </span>
              {showAllTeams ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {showAllTeams && (
              <div className="p-3.5 pt-1 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-2">
                {NFL_TEAMS.map((team) => {
                  const active = selectedTeamId === team.id;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => setSelectedTeamId(team.id)}
                      className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                        active
                          ? 'bg-amber-400/15 border-amber-400 text-white'
                          : 'bg-[#111A2B] border-white/[0.06] text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded font-display text-[11px] font-extrabold text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: team.primaryColor }}
                      >
                        {team.abbr}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {team.nickname}
                        </div>
                        <div className="text-[10px] font-mono-num text-slate-400">
                          {team.offenseRating}/{team.defenseRating}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 bg-[#0B121F] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            선택된 구단:{' '}
            <strong className="text-amber-300 font-bold">
              {selectedTeamMeta.name} ({selectedTeamMeta.abbr})
            </strong>{' '}
            · OFF {selectedTeamMeta.offenseRating} / DEF {selectedTeamMeta.defenseRating}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-[#1A263D] hover:bg-[#243454] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
            >
              대학에 잔류하기
            </button>
            <button
              type="button"
              data-testid="confirm-cfb-to-nfl-btn"
              onClick={handleConfirm}
              className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>{selectedTeamMeta.abbr} NFL 감독 부임 수락</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
