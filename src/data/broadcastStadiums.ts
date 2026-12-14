import type { MatchState, MatchWeather, WeatherType } from '../engine/types';
import { createWeatherPreset } from '../engine/simulator';

export type StadiumSceneVariant =
  | 'FROZEN_TUNDRA'
  | 'RED_SEA_BOWL'
  | 'SOFI_CANOPY'
  | 'ATT_MEGADOME'
  | 'OCULUS_DOME'
  | 'DEATH_STAR_DOME'
  | 'SUPERDOME'
  | 'VIKING_GLASS_DOME'
  | 'COASTAL_PALM_BOWL'
  | 'METRO_STEEL_BOWL'
  | 'SUPER_BOWL_NIGHT'
  | 'CFB_ROSE_BOWL'
  | 'CFB_SUGAR_BOWL'
  | 'CFB_ORANGE_BOWL'
  | 'CFB_COTTON_BOWL'
  | 'CFB_PEACH_BOWL'
  | 'CFB_FIESTA_BOWL'
  | 'CFB_NATIONAL_CHAMPIONSHIP';

export interface NflStadiumVisualMeta {
  teamId: string;
  stadiumName: string;
  cityLabel: string;
  nicknameTag: string;
  scene: StadiumSceneVariant;
  accentColor: string;
  secondaryGlow: string;
  landmarkNote: string;
}

export interface SuperBowlHostSite {
  stadiumName: string;
  cityLabel: string;
  weatherType: WeatherType;
  tempF: number;
  windMph: number;
  architecturalTag: string;
  hostKey: 'SOFI' | 'SUPERDOME' | 'LEVIS' | 'ALLEGIANT' | 'MERCEDES' | 'ATT';
}

export interface BroadcastIntroConfig {
  id: string;
  category: 'NFL_PLAYOFF' | 'SUPER_BOWL' | 'CFB_NY6_BOWL' | 'CFB_NATIONAL_CHAMPIONSHIP';
  scene: StadiumSceneVariant;
  networkKicker: string;
  eventTitle: string;
  eventSubtitle: string;
  stadiumName: string;
  cityLabel: string;
  landmarkNote: string;
  emblemTitle: string;
  emblemCode: string;
  accentPrimary: string;
  accentSecondary: string;
  superBowlRoman?: string;
  superBowlHostKey?: SuperBowlHostSite['hostKey'];
  weather: MatchWeather;
  homeTeam: MatchState['homeTeam'];
  awayTeam: MatchState['awayTeam'];
  homeBadgeText?: string;
  awayBadgeText?: string;
  isNeutralSite: boolean;
}

/**
 * Curated architectural & regional visual profiles for all 32 NFL home stadiums.
 */
export const NFL_STADIUM_VISUALS: Record<string, NflStadiumVisualMeta> = {
  // AFC East
  BUF: {
    teamId: 'BUF',
    stadiumName: 'Highmark Stadium',
    cityLabel: 'Orchard Park, NY',
    nicknameTag: 'LAKE ERIE WINTER BOWL',
    scene: 'FROZEN_TUNDRA',
    accentColor: '#00338D',
    secondaryGlow: '#C60C30',
    landmarkNote: '오차드 파크 설원 & 강풍 오픈 에어 보울',
  },
  MIA: {
    teamId: 'MIA',
    stadiumName: 'Hard Rock Stadium',
    cityLabel: 'Miami Gardens, FL',
    nicknameTag: 'SOUTH FLORIDA CANOPY',
    scene: 'COASTAL_PALM_BOWL',
    accentColor: '#008E97',
    secondaryGlow: '#FC4C02',
    landmarkNote: '케이블 현수 캐노피 & 마이애미 팜 트리 스카이라인',
  },
  NE: {
    teamId: 'NE',
    stadiumName: 'Gillette Stadium',
    cityLabel: 'Foxborough, MA',
    nicknameTag: 'THE LIGHTHOUSE',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#002244',
    secondaryGlow: '#C60C30',
    landmarkNote: '폭스버러 등대 타워 & 북동부 플레이오프 야간 조명',
  },
  NYJ: {
    teamId: 'NYJ',
    stadiumName: 'MetLife Stadium',
    cityLabel: 'East Rutherford, NJ',
    nicknameTag: 'MEADOWLANDS ARENA',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#125740',
    secondaryGlow: '#94A3B8',
    landmarkNote: '알루미늄 루버 파사드 & 메도우랜즈 나이트 스카이라인',
  },

  // AFC North
  BAL: {
    teamId: 'BAL',
    stadiumName: 'M&T Bank Stadium',
    cityLabel: 'Baltimore, MD',
    nicknameTag: 'THE BANK',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#241773',
    secondaryGlow: '#9E7C0C',
    landmarkNote: '볼티모어 퍼플 라이트 타워 & 철골 오픈 보울',
  },
  CIN: {
    teamId: 'CIN',
    stadiumName: 'Paycor Stadium',
    cityLabel: 'Cincinnati, OH',
    nicknameTag: 'THE JUNGLE',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#FB4F14',
    secondaryGlow: '#111111',
    landmarkNote: '오하이오 강변 더 정글 & 오렌지 스트라이프 관중석',
  },
  CLE: {
    teamId: 'CLE',
    stadiumName: 'Huntington Bank Field',
    cityLabel: 'Cleveland, OH',
    nicknameTag: 'THE DAWG POUND',
    scene: 'FROZEN_TUNDRA',
    accentColor: '#311D00',
    secondaryGlow: '#FF3C00',
    landmarkNote: '이리호 호숫가 강풍 & 도그 파운드 엔드존 스탠드',
  },
  PIT: {
    teamId: 'PIT',
    stadiumName: 'Acrisure Stadium',
    cityLabel: 'Pittsburgh, PA',
    nicknameTag: 'THREE RIVERS GOLD',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#FFB612',
    secondaryGlow: '#101820',
    landmarkNote: '스틸 시티 골드 스탠드 & 테러블 타월 물결',
  },

  // AFC South
  HOU: {
    teamId: 'HOU',
    stadiumName: 'NRG Stadium',
    cityLabel: 'Houston, TX',
    nicknameTag: 'RETRACTABLE TRUSS DOME',
    scene: 'VIKING_GLASS_DOME',
    accentColor: '#03202F',
    secondaryGlow: '#A71930',
    landmarkNote: '휴스턴 개폐식 돔 지붕 & 딥 스틸 트러스 아치',
  },
  IND: {
    teamId: 'IND',
    stadiumName: 'Lucas Oil Stadium',
    cityLabel: 'Indianapolis, IN',
    nicknameTag: 'BRICK HOUSE DOME',
    scene: 'VIKING_GLASS_DOME',
    accentColor: '#002C5F',
    secondaryGlow: '#A2AAAD',
    landmarkNote: '인디애나폴리스 개폐식 돔 & 대형 파노라마 윈도우',
  },
  JAX: {
    teamId: 'JAX',
    stadiumName: 'EverBank Stadium',
    cityLabel: 'Jacksonville, FL',
    nicknameTag: 'DUVAL RIVERFRONT',
    scene: 'COASTAL_PALM_BOWL',
    accentColor: '#006778',
    secondaryGlow: '#D7A22A',
    landmarkNote: '세인트존스 강변 초대형 보드 & 플로리다 야간 조명',
  },
  TEN: {
    teamId: 'TEN',
    stadiumName: 'Nissan Stadium',
    cityLabel: 'Nashville, TN',
    nicknameTag: 'CUMBERLAND RIVERFRONT',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#0C2340',
    secondaryGlow: '#4B92DB',
    landmarkNote: '내슈빌 컴벌랜드 강변 오픈 보울 & 블루 조명탑',
  },

  // AFC West
  DEN: {
    teamId: 'DEN',
    stadiumName: 'Empower Field at Mile High',
    cityLabel: 'Denver, CO',
    nicknameTag: 'ALTITUDE 5,280 FT',
    scene: 'RED_SEA_BOWL',
    accentColor: '#FB4F14',
    secondaryGlow: '#002244',
    landmarkNote: '해발 5,280피트 로키산맥 스카이라인 & 오렌지 썬더 스탠드',
  },
  KC: {
    teamId: 'KC',
    stadiumName: 'GEHA Field at Arrowhead Stadium',
    cityLabel: 'Kansas City, MO',
    nicknameTag: 'SEA OF RED · 142.2 dB',
    scene: 'RED_SEA_BOWL',
    accentColor: '#E31837',
    secondaryGlow: '#FFB81C',
    landmarkNote: '애로우헤드 곡선형 상단 데크 & 붉은 바다(Sea of Red) 관중석',
  },
  LV: {
    teamId: 'LV',
    stadiumName: 'Allegiant Stadium',
    cityLabel: 'Las Vegas, NV',
    nicknameTag: 'THE DEATH STAR',
    scene: 'DEATH_STAR_DOME',
    accentColor: '#111111',
    secondaryGlow: '#A5ACAF',
    landmarkNote: '옵시디언 블랙 돔 외관 & 라스베이거스 나이트 토치',
  },
  LAC: {
    teamId: 'LAC',
    stadiumName: 'SoFi Stadium',
    cityLabel: 'Inglewood, CA',
    nicknameTag: 'INFINITY CANOPY DOME',
    scene: 'SOFI_CANOPY',
    accentColor: '#0080C6',
    secondaryGlow: '#FFC20E',
    landmarkNote: '유선형 반투명 캐노피 돔 & 360° 인피니티 스크린',
  },

  // NFC East
  DAL: {
    teamId: 'DAL',
    stadiumName: 'AT&T Stadium',
    cityLabel: 'Arlington, TX',
    nicknameTag: 'JERRY WORLD MEGADOME',
    scene: 'ATT_MEGADOME',
    accentColor: '#041E42',
    secondaryGlow: '#869397',
    landmarkNote: '쌍둥이 스틸 아치 돔 & 센터피스 초대형 HD 전광판',
  },
  NYG: {
    teamId: 'NYG',
    stadiumName: 'MetLife Stadium',
    cityLabel: 'East Rutherford, NJ',
    nicknameTag: 'BIG BLUE MEADOWLANDS',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#0B2265',
    secondaryGlow: '#A71930',
    landmarkNote: '빅 블루 나이트 조명 & 메도우랜즈 오픈 보울',
  },
  PHI: {
    teamId: 'PHI',
    stadiumName: 'Lincoln Financial Field',
    cityLabel: 'Philadelphia, PA',
    nicknameTag: 'THE LINC',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#004C54',
    secondaryGlow: '#A5ACAF',
    landmarkNote: '필라델피아 날개형 스틸 라이트 타워 & 미드나잇 그린 스탠드',
  },
  WAS: {
    teamId: 'WAS',
    stadiumName: 'Northwest Stadium',
    cityLabel: 'Landover, MD',
    nicknameTag: 'CAPITAL GRIDIRON',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#5A1414',
    secondaryGlow: '#FFB612',
    landmarkNote: '수도권 버건디 & 골드 보울 · 노스웨스트 스타디움',
  },

  // NFC North
  CHI: {
    teamId: 'CHI',
    stadiumName: 'Soldier Field',
    cityLabel: 'Chicago, IL',
    nicknameTag: 'LAKEFRONT COLONNADE',
    scene: 'FROZEN_TUNDRA',
    accentColor: '#0B162A',
    secondaryGlow: '#C83803',
    landmarkNote: '미시간호 한파 & 클래식 석조 콜로네이드 스탠드',
  },
  DET: {
    teamId: 'DET',
    stadiumName: 'Ford Field',
    cityLabel: 'Detroit, MI',
    nicknameTag: 'MOTOR CITY DOME',
    scene: 'VIKING_GLASS_DOME',
    accentColor: '#0076B6',
    secondaryGlow: '#B0B7BC',
    landmarkNote: '호놀룰루 블루 실내 돔 & 스틸 웨어하우스 프레임',
  },
  GB: {
    teamId: 'GB',
    stadiumName: 'Lambeau Field',
    cityLabel: 'Green Bay, WI',
    nicknameTag: 'THE FROZEN TUNDRA',
    scene: 'FROZEN_TUNDRA',
    accentColor: '#203731',
    secondaryGlow: '#FFB612',
    landmarkNote: '프로즌 툰드라 설원 & 램보 필드 전통의 오픈 보울',
  },
  MIN: {
    teamId: 'MIN',
    stadiumName: 'U.S. Bank Stadium',
    cityLabel: 'Minneapolis, MN',
    nicknameTag: 'VALHALLA GLASS DOME',
    scene: 'VIKING_GLASS_DOME',
    accentColor: '#4F2683',
    secondaryGlow: '#FFC62F',
    landmarkNote: '바이킹 함선형 글래스 돔 지붕 & 퍼플 스콜 라이팅',
  },

  // NFC South
  ATL: {
    teamId: 'ATL',
    stadiumName: 'Mercedes-Benz Stadium',
    cityLabel: 'Atlanta, GA',
    nicknameTag: 'OCULUS HALO DOME',
    scene: 'OCULUS_DOME',
    accentColor: '#A71930',
    secondaryGlow: '#E2E8F0',
    landmarkNote: '8엽 조리개형 오큘러스 돔 지붕 & 360° 헤일로 보드',
  },
  CAR: {
    teamId: 'CAR',
    stadiumName: 'Bank of America Stadium',
    cityLabel: 'Charlotte, NC',
    nicknameTag: 'QUEEN CITY BOWL',
    scene: 'METRO_STEEL_BOWL',
    accentColor: '#0085CA',
    secondaryGlow: '#101820',
    landmarkNote: '샬럿 업타운 스카이라인 & 프로세스 블루 오픈 보울',
  },
  NO: {
    teamId: 'NO',
    stadiumName: 'Caesars Superdome',
    cityLabel: 'New Orleans, LA',
    nicknameTag: 'THE SUPERDOME',
    scene: 'SUPERDOME',
    accentColor: '#D3BC8D',
    secondaryGlow: '#101820',
    landmarkNote: '뉴올리언스 거대 돔 지붕 & 샴페인 골드 아치',
  },
  TB: {
    teamId: 'TB',
    stadiumName: 'Raymond James Stadium',
    cityLabel: 'Tampa, FL',
    nicknameTag: 'BUCCANEER COVE',
    scene: 'COASTAL_PALM_BOWL',
    accentColor: '#D50A0A',
    secondaryGlow: '#FF7900',
    landmarkNote: '북쪽 엔드존 해적선 실루엣 & 탬파베이 열대 야간 보울',
  },

  // NFC West
  ARI: {
    teamId: 'ARI',
    stadiumName: 'State Farm Stadium',
    cityLabel: 'Glendale, AZ',
    nicknameTag: 'DESERT RETRACTABLE DOME',
    scene: 'VIKING_GLASS_DOME',
    accentColor: '#97233F',
    secondaryGlow: '#FFB612',
    landmarkNote: '글렌데일 메탈릭 사막 돔 & 슬라이딩 천연 잔디',
  },
  LAR: {
    teamId: 'LAR',
    stadiumName: 'SoFi Stadium',
    cityLabel: 'Inglewood, CA',
    nicknameTag: 'INFINITY CANOPY DOME',
    scene: 'SOFI_CANOPY',
    accentColor: '#003594',
    secondaryGlow: '#FFA300',
    landmarkNote: '유선형 반투명 캐노피 돔 & 360° 인피니티 스크린',
  },
  SF: {
    teamId: 'SF',
    stadiumName: "Levi's Stadium",
    cityLabel: 'Santa Clara, CA',
    nicknameTag: 'BAY AREA SUNSET BOWL',
    scene: 'COASTAL_PALM_BOWL',
    accentColor: '#AA0000',
    secondaryGlow: '#B3995D',
    landmarkNote: '실리콘밸리 글래스 스위트 타워 & 캘리포니아 황금 석양',
  },
  SEA: {
    teamId: 'SEA',
    stadiumName: 'Lumen Field',
    cityLabel: 'Seattle, WA',
    nicknameTag: 'HOME OF THE 12s',
    scene: 'RED_SEA_BOWL',
    accentColor: '#002244',
    secondaryGlow: '#69BE28',
    landmarkNote: '시애틀 쌍둥이 포물선 루프 아치 & 12번째 선수 음향 보울',
  },
};

const SUPER_BOWL_HOST_ROTATION: SuperBowlHostSite[] = [
  {
    stadiumName: "Levi's Stadium",
    cityLabel: 'Santa Clara, CA',
    weatherType: 'CLEAR',
    tempF: 63,
    windMph: 6,
    architecturalTag: 'BAY AREA CHAMPIONSHIP NIGHT',
    hostKey: 'LEVIS',
  },
  {
    stadiumName: 'SoFi Stadium',
    cityLabel: 'Inglewood, CA',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
    architecturalTag: 'HOLLYWOOD PARK CANOPY DOME',
    hostKey: 'SOFI',
  },
  {
    stadiumName: 'Mercedes-Benz Stadium',
    cityLabel: 'Atlanta, GA',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
    architecturalTag: 'ATLANTA OCULUS DOME',
    hostKey: 'MERCEDES',
  },
  {
    stadiumName: 'Allegiant Stadium',
    cityLabel: 'Las Vegas, NV',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
    architecturalTag: 'LAS VEGAS CHAMPIONSHIP DOME',
    hostKey: 'ALLEGIANT',
  },
  {
    stadiumName: 'Caesars Superdome',
    cityLabel: 'New Orleans, LA',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
    architecturalTag: 'NEW ORLEANS SUPERDOME',
    hostKey: 'SUPERDOME',
  },
  {
    stadiumName: 'AT&T Stadium',
    cityLabel: 'Arlington, TX',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
    architecturalTag: 'TEXAS MEGADOME ARENA',
    hostKey: 'ATT',
  },
];

/**
 * Returns an authentic neutral Super Bowl host stadium for the given NFL season year:
 * - 2025 (SB LX) -> Levi's Stadium (Santa Clara)
 * - 2026 (SB LXI) -> SoFi Stadium (Inglewood)
 * - 2027 (SB LXII) -> Mercedes-Benz Stadium (Atlanta)
 * - 2028+ -> cycles across Allegiant, Caesars Superdome, AT&T, Levi's, SoFi...
 */
export function getSuperBowlHostSite(seasonYear: number = 2026): SuperBowlHostSite {
  const offset = (((seasonYear - 2025) % SUPER_BOWL_HOST_ROTATION.length) + SUPER_BOWL_HOST_ROTATION.length) % SUPER_BOWL_HOST_ROTATION.length;
  return SUPER_BOWL_HOST_ROTATION[offset];
}

export function createSuperBowlWeather(seasonYear: number = 2026): MatchWeather {
  const host = getSuperBowlHostSite(seasonYear);
  return createWeatherPreset(host.weatherType, host.stadiumName, host.tempF, host.windMph);
}

interface CfbBowlVisualSpec {
  key: string;
  matchPattern: RegExp;
  scene: StadiumSceneVariant;
  category: 'CFB_NY6_BOWL' | 'CFB_NATIONAL_CHAMPIONSHIP';
  emblemTitle: string;
  emblemCode: string;
  networkKicker: string;
  stadiumName: string;
  cityLabel: string;
  landmarkNote: string;
  accentPrimary: string;
  accentSecondary: string;
  weatherType: WeatherType;
  tempF: number;
  windMph: number;
}

const CFB_BOWL_SPECS: CfbBowlVisualSpec[] = [
  {
    key: 'NATIONAL_CHAMPIONSHIP',
    matchPattern: /내셔널 챔피언십|national championship/i,
    scene: 'CFB_NATIONAL_CHAMPIONSHIP',
    category: 'CFB_NATIONAL_CHAMPIONSHIP',
    emblemTitle: 'CFP NATIONAL CHAMPIONSHIP',
    emblemCode: 'NATL CHAMP',
    networkKicker: 'COLLEGE FOOTBALL PLAYOFF · CHAMPIONSHIP BROADCAST',
    stadiumName: 'Allegiant Stadium',
    cityLabel: 'Las Vegas, NV',
    landmarkNote: '블랙 & 골드 내셔널 챔피언십 무대 · 황금 트로피 스포트라이트',
    accentPrimary: '#F59E0B',
    accentSecondary: '#111827',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
  },
  {
    key: 'ROSE_BOWL',
    matchPattern: /rose bowl/i,
    scene: 'CFB_ROSE_BOWL',
    category: 'CFB_NY6_BOWL',
    emblemTitle: 'THE ROSE BOWL GAME',
    emblemCode: 'ROSE BOWL',
    networkKicker: 'THE GRANDDADDY OF THEM ALL · NEW YEAR’S SIX',
    stadiumName: 'Rose Bowl Stadium',
    cityLabel: 'Pasadena, CA',
    landmarkNote: '샌가브리엘 산맥 황혼 석양 & 패서디나 장미 엠블럼',
    accentPrimary: '#E11D48',
    accentSecondary: '#FB923C',
    weatherType: 'CLEAR',
    tempF: 68,
    windMph: 5,
  },
  {
    key: 'SUGAR_BOWL',
    matchPattern: /sugar bowl/i,
    scene: 'CFB_SUGAR_BOWL',
    category: 'CFB_NY6_BOWL',
    emblemTitle: 'ALLSTATE SUGAR BOWL',
    emblemCode: 'SUGAR BOWL',
    networkKicker: 'NEW ORLEANS CLASSIC · NEW YEAR’S SIX',
    stadiumName: 'Caesars Superdome',
    cityLabel: 'New Orleans, LA',
    landmarkNote: '시저스 슈퍼돔 천장 아치 & 마디그라 골드·퍼플 조명',
    accentPrimary: '#EAB308',
    accentSecondary: '#7E22CE',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
  },
  {
    key: 'ORANGE_BOWL',
    matchPattern: /orange bowl/i,
    scene: 'CFB_ORANGE_BOWL',
    category: 'CFB_NY6_BOWL',
    emblemTitle: 'CAPITAL ONE ORANGE BOWL',
    emblemCode: 'ORANGE BOWL',
    networkKicker: 'SOUTH FLORIDA PRIME TIME · NEW YEAR’S SIX',
    stadiumName: 'Hard Rock Stadium',
    cityLabel: 'Miami Gardens, FL',
    landmarkNote: '마이애미 야자수 실루엣 · 오렌지 선셋 & 캐노피 조명',
    accentPrimary: '#F97316',
    accentSecondary: '#0EA5E9',
    weatherType: 'CLEAR',
    tempF: 75,
    windMph: 7,
  },
  {
    key: 'COTTON_BOWL',
    matchPattern: /cotton bowl/i,
    scene: 'CFB_COTTON_BOWL',
    category: 'CFB_NY6_BOWL',
    emblemTitle: 'GOODYEAR COTTON BOWL',
    emblemCode: 'COTTON BOWL',
    networkKicker: 'TEXAS SHOWDOWN · NEW YEAR’S SIX',
    stadiumName: 'AT&T Stadium',
    cityLabel: 'Arlington, TX',
    landmarkNote: 'AT&T 스타디움 초대형 센터 전광판 & 쌍둥이 아치 트러스',
    accentPrimary: '#38BDF8',
    accentSecondary: '#E2E8F0',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
  },
  {
    key: 'PEACH_BOWL',
    matchPattern: /peach bowl/i,
    scene: 'CFB_PEACH_BOWL',
    category: 'CFB_NY6_BOWL',
    emblemTitle: 'CHICK-FIL-A PEACH BOWL',
    emblemCode: 'PEACH BOWL',
    networkKicker: 'ATLANTA SHOWCASE · NEW YEAR’S SIX',
    stadiumName: 'Mercedes-Benz Stadium',
    cityLabel: 'Atlanta, GA',
    landmarkNote: '메르세데스-벤츠 8엽 오큘러스 돔 & 피치 골드 헤일로',
    accentPrimary: '#FB7185',
    accentSecondary: '#FDBA74',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
  },
  {
    key: 'FIESTA_BOWL',
    matchPattern: /fiesta bowl/i,
    scene: 'CFB_FIESTA_BOWL',
    category: 'CFB_NY6_BOWL',
    emblemTitle: 'VRBO FIESTA BOWL',
    emblemCode: 'FIESTA BOWL',
    networkKicker: 'DESERT SHOWCASE · NEW YEAR’S SIX',
    stadiumName: 'State Farm Stadium',
    cityLabel: 'Glendale, AZ',
    landmarkNote: '애리조나 소노라 사막 석양 · 선인장 실루엣 & 글렌데일 돔',
    accentPrimary: '#F59E0B',
    accentSecondary: '#DC2626',
    weatherType: 'DOME',
    tempF: 72,
    windMph: 0,
  },
];

export function matchCfbBowlSpec(gameName?: string | null): CfbBowlVisualSpec | null {
  if (!gameName) return null;
  for (const spec of CFB_BOWL_SPECS) {
    if (spec.matchPattern.test(gameName)) {
      return spec;
    }
  }
  return null;
}

export function createCfbBowlWeather(gameName?: string | null): MatchWeather | undefined {
  const spec = matchCfbBowlSpec(gameName);
  if (!spec) return undefined;
  return createWeatherPreset(spec.weatherType, spec.stadiumName, spec.tempF, spec.windMph);
}

/**
 * Resolves whether a newly entered match should trigger the 3-second Broadcast Opening Overlay.
 * Returns null for regular season, exhibition, or non-NY6 games so normal gameplay stays instant.
 */
export function resolveBroadcastIntroConfig(
  state: MatchState,
  options?: {
    nflRound?: 'WILD_CARD' | 'DIVISIONAL' | 'CONFERENCE' | 'SUPER_BOWL';
    homeSeed?: number | null;
    awaySeed?: number | null;
    cfbGameName?: string;
    cfbSiteLabel?: string;
    seasonYear?: number;
  }
): BroadcastIntroConfig | null {
  if (!state.isPlayoff && !state.isSuperBowl) return null;

  const seasonYear = options?.seasonYear ?? 2026;

  // 1. CFB New Year's Six (Rose, Sugar, Orange, Cotton, Peach, Fiesta) & CFP National Championship
  if (state.isCfbMatch) {
    const gameName = options?.cfbGameName ?? state.playoffRoundLabel ?? state.cfbGameBadge ?? '';
    const spec = matchCfbBowlSpec(gameName);
    if (!spec) return null;

    const homeBadge =
      options?.homeSeed != null
        ? `CFP #${options.homeSeed}`
        : state.homeApRank
          ? `AP #${state.homeApRank}`
          : 'UNRANKED';
    const awayBadge =
      options?.awaySeed != null
        ? `CFP #${options.awaySeed}`
        : state.awayApRank
          ? `AP #${state.awayApRank}`
          : 'UNRANKED';

    return {
      id: `intro-cfb-${spec.key}-${state.homeTeam.id}-${state.awayTeam.id}-${Date.now()}`,
      category: spec.category,
      scene: spec.scene,
      networkKicker: spec.networkKicker,
      eventTitle:
        spec.category === 'CFB_NATIONAL_CHAMPIONSHIP'
          ? `${seasonYear} CFP NATIONAL CHAMPIONSHIP`
          : spec.emblemTitle,
      eventSubtitle: gameName || spec.emblemTitle,
      stadiumName: spec.stadiumName,
      cityLabel: spec.cityLabel,
      landmarkNote: spec.landmarkNote,
      emblemTitle: spec.emblemTitle,
      emblemCode: spec.emblemCode,
      accentPrimary: spec.accentPrimary,
      accentSecondary: spec.accentSecondary,
      weather: createWeatherPreset(
        spec.weatherType,
        spec.stadiumName,
        spec.tempF,
        spec.windMph
      ),
      homeTeam: state.homeTeam,
      awayTeam: state.awayTeam,
      homeBadgeText: homeBadge,
      awayBadgeText: awayBadge,
      isNeutralSite: true,
    };
  }

  // 2. NFL Super Bowl
  if (state.isSuperBowl || options?.nflRound === 'SUPER_BOWL') {
    const roman = state.superBowlRoman ?? 'LXI';
    const host = getSuperBowlHostSite(seasonYear);
    return {
      id: `intro-sb-${roman}-${state.homeTeam.id}-${state.awayTeam.id}-${Date.now()}`,
      category: 'SUPER_BOWL',
      scene: 'SUPER_BOWL_NIGHT',
      networkKicker: `NFL WORLD CHAMPIONSHIP · LIVE FROM ${host.cityLabel.toUpperCase()}`,
      eventTitle: `SUPER BOWL ${roman}`,
      eventSubtitle: `${seasonYear} 시즌 NFL 챔피언 결정전 · LOMBARDI TROPHY`,
      stadiumName: host.stadiumName,
      cityLabel: host.cityLabel,
      landmarkNote: `${host.architecturalTag} · 중립 구장 야간 피날레`,
      emblemTitle: `SUPER BOWL ${roman}`,
      emblemCode: `SB ${roman}`,
      accentPrimary: '#FACC15',
      accentSecondary: '#38BDF8',
      superBowlRoman: roman,
      superBowlHostKey: host.hostKey,
      weather: state.weather,
      homeTeam: state.homeTeam,
      awayTeam: state.awayTeam,
      homeBadgeText:
        options?.homeSeed != null
          ? `${state.homeTeam.conference} #${options.homeSeed} CHAMP`
          : `${state.homeTeam.conference} CHAMP`,
      awayBadgeText:
        options?.awaySeed != null
          ? `${state.awayTeam.conference} #${options.awaySeed} CHAMP`
          : `${state.awayTeam.conference} CHAMP`,
      isNeutralSite: true,
    };
  }

  // 3. NFL Playoffs (Wild Card / Divisional / Conference Championship)
  const visual = NFL_STADIUM_VISUALS[state.homeTeam.id] ?? {
    teamId: state.homeTeam.id,
    stadiumName: state.homeTeam.stadiumName,
    cityLabel: state.homeTeam.city,
    nicknameTag: 'PLAYOFF STADIUM',
    scene: state.homeTeam.stadiumType === 'DOME' ? 'VIKING_GLASS_DOME' : 'METRO_STEEL_BOWL',
    accentColor: state.homeTeam.primaryColor,
    secondaryGlow: state.homeTeam.secondaryColor,
    landmarkNote: `${state.homeTeam.city} 포스트시즌 홈 스타디움`,
  };

  const roundTitleMap: Record<string, { en: string; ko: string }> = {
    WILD_CARD: { en: 'NFL WILD CARD PLAYOFF', ko: '와일드카드 라운드' },
    DIVISIONAL: { en: 'NFL DIVISIONAL PLAYOFF', ko: '디비저널 라운드' },
    CONFERENCE: {
      en: `${state.homeTeam.conference} CHAMPIONSHIP GAME`,
      ko: `${state.homeTeam.conference} 컨퍼런스 결승`,
    },
  };
  const roundMeta =
    (options?.nflRound && roundTitleMap[options.nflRound]) ||
    (state.playoffRoundLabel === 'CONF'
      ? roundTitleMap.CONFERENCE
      : state.playoffRoundLabel === 'DIV'
        ? roundTitleMap.DIVISIONAL
        : roundTitleMap.WILD_CARD);

  return {
    id: `intro-nfl-po-${state.homeTeam.id}-${state.awayTeam.id}-${Date.now()}`,
    category: 'NFL_PLAYOFF',
    scene: visual.scene,
    networkKicker: `NFL POSTSEASON BROADCAST · ${visual.nicknameTag}`,
    eventTitle: roundMeta.en,
    eventSubtitle: `${seasonYear} ${roundMeta.ko} · ${state.awayTeam.city} @ ${state.homeTeam.city}`,
    stadiumName: state.homeTeam.stadiumName || visual.stadiumName,
    cityLabel: visual.cityLabel,
    landmarkNote: visual.landmarkNote,
    emblemTitle: roundMeta.ko,
    emblemCode: state.playoffRoundLabel ?? 'PLAYOFFS',
    accentPrimary: visual.accentColor,
    accentSecondary: visual.secondaryGlow,
    weather: state.weather,
    homeTeam: state.homeTeam,
    awayTeam: state.awayTeam,
    homeBadgeText:
      options?.homeSeed != null ? `HOME · #${options.homeSeed} SEED` : 'HOME',
    awayBadgeText:
      options?.awaySeed != null ? `AWAY · #${options.awaySeed} SEED` : 'AWAY',
    isNeutralSite: false,
  };
}
