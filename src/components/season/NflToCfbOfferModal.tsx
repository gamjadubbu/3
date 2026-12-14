import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Flame,
  GraduationCap,
  Shield,
  Star,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  CFB_CONFERENCE_META,
  CFB_PLAYABLE_CONFERENCES,
  CFB_PLAYABLE_TEAMS,
} from '../../data/cfbTeams';
import {
  extractNflCareerSummary,
  generateCfbOffersForNflCoach,
  type NflToCfbJobOffer,
} from '../../engine/cfbToNflBridge';
import {
  DEFAULT_COACH_NAME,
  DEFAULT_COACH_START_AGE,
  formatCoachDisplayTitle,
} from '../../engine/coachChronicle';
import type { FranchiseSeasonState } from '../../engine/season';

interface NflToCfbOfferModalProps {
  season: FranchiseSeasonState;
  onAcceptOffer: (targetSchoolId: string, offer?: NflToCfbJobOffer | null) => void;
  onClose: () => void;
}

export function NflToCfbOfferModal({
  season,
  onAcceptOffer,
  onClose,
}: NflToCfbOfferModalProps) {
  const summary = useMemo(() => extractNflCareerSummary(season), [season]);
  const offers = useMemo(() => generateCfbOffersForNflCoach(season), [season]);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(
    offers[0]?.schoolId ?? CFB_PLAYABLE_TEAMS[0].id
  );
  const [showAllSchools, setShowAllSchools] = useState<boolean>(false);

  const selectedOffer = useMemo(
    () => offers.find((o) => o.schoolId === selectedSchoolId) ?? null,
    [offers, selectedSchoolId]
  );

  const selectedSchoolMeta = useMemo(
    () =>
      CFB_PLAYABLE_TEAMS.find((t) => t.id === selectedSchoolId) ??
      CFB_PLAYABLE_TEAMS[0],
    [selectedSchoolId]
  );

  const coachName =
    season.career.coachProfile?.coachName ?? DEFAULT_COACH_NAME;
  const coachAge =
    season.career.coachProfile?.currentAge ?? DEFAULT_COACH_START_AGE;

  return (
    <div
      data-testid="nfl-to-cfb-offer-modal"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-[#0F1623] border border-emerald-400/35 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div
          className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4"
          style={{
            background: `linear-gradient(110deg, ${summary.primaryColor}55 0%, #0F1623 58%, #102430 100%)`,
          }}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num font-bold tracking-wider text-emerald-300 uppercase">
              COLLEGE FOOTBALL CAROUSEL · PRO-TO-CAMPUS JUMP
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5 truncate">
              대학 풋볼(CFB) 감독 부임 오퍼
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {formatCoachDisplayTitle(coachName)} ({coachAge}세)의 NFL 감독 커리어를 영입하고자 주요 대학 단장(AD)들이 공식 제안을 보냈습니다.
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
          {/* NFL Career Résumé Strip */}
          <div className="rounded-xl bg-[#0B121F] border border-white/[0.08] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0"
                style={{
                  backgroundColor: summary.primaryColor,
                  borderColor: summary.secondaryColor,
                }}
              >
                {summary.lastTeamAbbr}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono-num text-amber-300 font-bold">
                  NFL 커리어 이력서 · {summary.seasonsCoached}시즌 지휘
                </div>
                <div className="text-base font-extrabold text-white truncate">
                  {summary.lastTeamName}
                </div>
                <div className="text-xs text-slate-400">
                  수락 시 현재 슬롯이 대학 풋볼(CFB) 다이너스티로 전환되며, NFL 통산 승패와 슈퍼볼 우승 기록은 대학 커리어에 영구 보존됩니다.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0 font-mono-num tabular-nums text-center">
              <div className="rounded-lg bg-[#111A2B] border border-white/[0.06] px-2.5 py-2">
                <div className="text-[10px] text-slate-400">NFL 통산</div>
                <div className="text-sm font-extrabold text-white">
                  {summary.totalWins}-{summary.totalLosses}
                  {summary.totalTies > 0 ? `-${summary.totalTies}` : ''}
                </div>
              </div>
              <div className="rounded-lg bg-[#111A2B] border border-white/[0.06] px-2.5 py-2">
                <div className="text-[10px] text-slate-400">슈퍼볼</div>
                <div className="text-sm font-extrabold text-amber-300">
                  {summary.superBowlWins}회
                </div>
              </div>
              <div className="rounded-lg bg-[#111A2B] border border-white/[0.06] px-2.5 py-2">
                <div className="text-[10px] text-slate-400">플레이오프</div>
                <div className="text-sm font-extrabold text-sky-300">
                  {summary.playoffAppearances}회
                </div>
              </div>
            </div>
          </div>

          {/* 4 Tailored College Offers */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-emerald-300 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                <span>대학 단장(AD) 공식 초청 오퍼 ({offers.length}개 대학)</span>
              </h3>
              <span className="text-[11px] text-slate-400">
                부임할 대학을 선택하세요
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {offers.map((offer) => {
                const isSelected = selectedSchoolId === offer.schoolId;
                const tierColor =
                  offer.tierLabel === 'BLUE_BLOOD'
                    ? 'text-amber-300'
                    : offer.tierLabel === 'CONTENDER'
                      ? 'text-sky-300'
                      : 'text-emerald-300';

                return (
                  <button
                    key={offer.schoolId}
                    type="button"
                    data-testid={`cfb-offer-card-${offer.schoolId}`}
                    onClick={() => setSelectedSchoolId(offer.schoolId)}
                    className={`text-left rounded-xl p-4 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#152834] border-emerald-400 shadow-[0_0_0_1px_rgba(52,211,153,0.5)]'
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
                            {offer.schoolAbbr}
                          </div>
                          <div className="min-w-0">
                            <div className={`text-[11px] font-bold ${tierColor}`}>
                              {offer.tierLabelKo} · {offer.conferenceShort}
                            </div>
                            <div className="text-base font-extrabold text-white truncate">
                              {offer.schoolName}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {offer.stadiumName}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className="text-xs font-extrabold text-amber-300">
                            OVR {offer.avgOvr}
                          </div>
                          <div className="flex items-center justify-end gap-0.5 text-amber-400 mt-0.5">
                            {Array.from({ length: offer.prestige }).map((_, i) => (
                              <Star key={i} className="w-2.5 h-2.5 fill-amber-400" />
                            ))}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        &ldquo;{offer.adPitch}&rdquo;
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
                          이사회 {offer.startingOwnerTrust}%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3 h-3 text-amber-400" />
                          팬 민심 {offer.startingFanSupport}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional All Playable CFB Programs Picker */}
          <div className="rounded-xl bg-[#0B121F] border border-white/[0.08] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAllSchools((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-emerald-400" />
                <span>
                  대학 풋볼 전 구단({CFB_PLAYABLE_TEAMS.length}개 대학) 중에서 직접 선택하기
                </span>
              </span>
              {showAllSchools ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {showAllSchools && (
              <div className="p-3.5 pt-2 border-t border-white/[0.06] space-y-4">
                {CFB_PLAYABLE_CONFERENCES.map((conf) => {
                  const teams = CFB_PLAYABLE_TEAMS.filter(
                    (t) => t.conference === conf
                  );
                  if (teams.length === 0) return null;
                  return (
                    <div key={conf} className="space-y-2">
                      <div className="text-[11px] font-mono-num font-bold text-emerald-300">
                        {CFB_CONFERENCE_META[conf].name}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {teams.map((school) => {
                          const active = selectedSchoolId === school.id;
                          return (
                            <button
                              key={school.id}
                              type="button"
                              onClick={() => setSelectedSchoolId(school.id)}
                              className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                                active
                                  ? 'bg-emerald-400/15 border-emerald-400 text-white'
                                  : 'bg-[#111A2B] border-white/[0.06] text-slate-300 hover:border-white/20'
                              }`}
                            >
                              <span
                                className="w-7 h-7 rounded font-display text-[11px] font-extrabold text-white flex items-center justify-center shrink-0"
                                style={{ backgroundColor: school.primaryColor }}
                              >
                                {school.abbr}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">
                                  {school.school}
                                </div>
                                <div className="text-[10px] font-mono-num text-slate-400">
                                  {school.offenseRating}/{school.defenseRating}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 bg-[#0B121F] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            선택된 대학:{' '}
            <strong className="text-emerald-300 font-bold">
              {selectedSchoolMeta.name} ({selectedSchoolMeta.abbr})
            </strong>{' '}
            · OFF {selectedSchoolMeta.offenseRating} / DEF {selectedSchoolMeta.defenseRating}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-[#1A263D] hover:bg-[#243454] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
            >
              NFL에 잔류하기
            </button>
            <button
              type="button"
              data-testid="confirm-nfl-to-cfb-btn"
              onClick={() => onAcceptOffer(selectedSchoolId, selectedOffer)}
              className="px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>{selectedSchoolMeta.school} CFB 감독 부임 수락</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
