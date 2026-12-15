import { CardClass, CardTemplate, LeagueId, Position, SkillId } from '../../types/game';
import { calcBasePrice, getPosGroup, makeStats } from './builder';

type RawVariant = [
  id: string,
  playerId: string,
  name: string,
  leagueId: LeagueId,
  clubId: string,
  season: string,
  year: number,
  nation: string,
  cardClass: CardClass,
  pos: Position,
  altPos: Position[],
  ovr: number,
  stats: [pac: number, sho: number, pas: number, dri: number, def: number, phy: number],
  skillId: SkillId,
  skillLv: 1 | 2 | 3,
  jerseyNo: number,
  awardNote: string
];

const RAW_VARIANTS_WAVE2: RawVariant[] = [
  // 1. WONDERKID (+8)
  ['VAR_W4_WK_OWEN', 'owen', '마이클 오언', 'NATIONAL', 'ENG', '1998', 1998, '잉글랜드', 'WONDERKID', 'ST', [], 90, [97, 89, 76, 89, 34, 70], 'LINE_BREAKER', 3, 20, '98 프랑스 월드컵 아르헨티나전 18세 단독 질주골'],
  ['VAR_W4_WK_GIGGS', 'giggs', '라이언 긱스', 'EPL', 'MUN', '92-93', 1993, '웨일스', 'WONDERKID', 'LW', ['CM'], 89, [95, 79, 84, 93, 44, 68], 'CRACK_DRIBBLE', 3, 11, '2회 연속 PFA 영플레이어 · 올드 트래포드 왼쪽 번개'],
  ['VAR_W4_WK_TOR', 'ftorres', '페르난도 토레스', 'LALIGA', 'ATM', '03-04', 2004, '스페인', 'WONDERKID', 'ST', [], 88, [94, 88, 76, 86, 38, 78], 'LINE_BREAKER', 3, 9, '19세 아틀레티코 주장 엘 니뇨 · 라리가 19골 돌파'],
  ['VAR_W4_WK_SNJ', 'sneijder', '베슬리 스네이더', 'WORLD', 'AJX', '06-07', 2007, '네덜란드', 'WONDERKID', 'CAM', ['CM'], 89, [83, 86, 91, 89, 52, 70], 'KILL_PASS', 3, 10, '아약스 18골 양발 10번 · 에레디비시 천재'],
  ['VAR_W4_WK_HAV', 'havertz', '카이 하베르츠', 'BUNDES', 'LEV', '18-19', 2019, '독일', 'WONDERKID', 'CAM', ['ST', 'RW'], 88, [84, 85, 86, 88, 52, 74], 'FINESSE_CURVE', 3, 29, '19세 분데스 17골 · 레버쿠젠 최연소 100경기 돌파'],
  ['VAR_W4_WK_TER', 'terstegen', '마크-안드레 테어 슈테겐', 'LALIGA', 'FCB', '14-15', 2015, '독일', 'WONDERKID', 'GK', [], 87, [86, 84, 87, 86, 88, 81], 'SWEEPER_KEEPER', 3, 1, '트레블 UCL 전 경기 주전 22세 스위퍼 키퍼'],
  ['VAR_W4_WK_ANEL', 'anelka', '니콜라 아넬카', 'EPL', 'ARS', '98-99', 1999, '프랑스', 'WONDERKID', 'ST', [], 89, [95, 88, 75, 88, 34, 76], 'LINE_BREAKER', 3, 39, '98-99 PFA 영플레이어 & 무패 전초 아스널 17골 신성'],
  ['VAR_W4_WK_VAR', 'varane', '라파엘 바란', 'LALIGA', 'RMA', '12-13', 2013, '프랑스', 'WONDERKID', 'CB', [], 88, [88, 48, 76, 75, 88, 84], 'BACKSPACE_COVER', 3, 2, '19세 엘 클라시코 메시 봉쇄 · 무리뉴의 천재 수비수'],

  // 2. PRIME (+8)
  ['VAR_W4_PR_SNJ', 'sneijder', '베슬리 스네이더', 'SERIE', 'INT', '09-10', 2010, '네덜란드', 'PRIME', 'CAM', ['CM'], 95, [81, 92, 97, 94, 58, 75], 'KILL_PASS', 3, 10, '트레블 + 남아공 5골 실버볼 · 실질 발롱도르급 10번'],
  ['VAR_W4_PR_JUN', 'juninho', '주니뉴 페르남부카누', 'LIGUE1', 'LYO', '05-06', 2006, '브라질', 'PRIME', 'CAM', ['CM'], 93, [76, 91, 96, 93, 60, 75], 'KILL_PASS', 3, 8, '프리킥 77골 역대 1위 · 리옹 7연패 지휘자 마에스트로'],
  ['VAR_W4_PR_VIE', 'vieri', '크리스티안 비에리', 'SERIE', 'INT', '02-03', 2003, '이탈리아', 'PRIME', 'ST', [], 94, [87, 97, 74, 86, 40, 95], 'TARGET_HEADER', 3, 32, '세리에 23경기 24골 카포칸노니에레 · 괴물 9번'],
  ['VAR_W4_PR_TRZ', 'trezeguet', '다비드 트레제게', 'SERIE', 'JUV', '01-02', 2002, '프랑스', 'PRIME', 'ST', [], 94, [88, 98, 76, 90, 40, 90], 'LINE_BREAKER', 3, 17, '01-02 세리에 득점왕 & 올해의 선수 · 트레제골'],
  ['VAR_W4_PR_TER', 'terstegen', '마크-안드레 테어 슈테겐', 'LALIGA', 'FCB', '22-23', 2023, '독일', 'PRIME', 'GK', [], 93, [90, 92, 91, 93, 94, 89], 'SWEEPER_KEEPER', 3, 1, '라리가 최소 실점 18실점 사모라상 · 26클린시트 MVP'],
  ['VAR_W4_PR_ZAN', 'javierzanetti', '하비에르 사네티', 'SERIE', 'INT', '09-10', 2010, '아르헨티나', 'PRIME', 'RB', ['LB', 'CM'], 94, [90, 72, 91, 90, 95, 93], 'ENGINE_B2B', 3, 4, '이탈리아 최초 트레블 55경기 풀타임 주장 트랙터'],
  ['VAR_W4_PR_MIL', 'milito', '디에고 밀리토', 'SERIE', 'INT', '09-10', 2010, '아르헨티나', 'PRIME', 'ST', [], 93, [87, 96, 81, 91, 42, 87], 'FINESSE_CURVE', 3, 22, '코파·세리에·UCL 결승 결승골 트리플 프린스'],
  ['VAR_W4_PR_OZI', 'ozil', '메수트 외질', 'LALIGA', 'RMA', '11-12', 2012, '독일', 'PRIME', 'CAM', ['RW'], 94, [82, 84, 97, 95, 42, 65], 'KILL_PASS', 3, 10, '라리가 17도움 호날두 황금 콤비 · 산티아고 마술사'],

  // 3. CLUTCH (+8)
  ['VAR_W4_CL_SOL', 'solskjaer', '올레 군나르 솔샤르', 'EPL', 'MUN', '98-99', 1999, '노르웨이', 'CLUTCH', 'ST', ['RW'], 92, [86, 95, 81, 88, 46, 78], 'LINE_BREAKER', 3, 20, '캄프 누 93분 역전 우승 결승골 · 영원한 슈퍼서브'],
  ['VAR_W4_CL_INZ', 'inzaghi', '필리포 인자기', 'SERIE', 'ACM', '06-07', 2007, '이탈리아', 'CLUTCH', 'ST', [], 93, [87, 98, 75, 89, 38, 82], 'LINE_BREAKER', 3, 9, '아테네 UCL 결승 리버풀전 멀티골 · 오프사이드의 마술사'],
  ['VAR_W4_CL_GUN', 'gundogan', '일카이 귄도안', 'EPL', 'MCI', '22-23', 2023, '독일', 'CLUTCH', 'CM', ['CAM'], 92, [74, 89, 93, 92, 77, 79], 'ENGINE_B2B', 3, 8, 'FA컵 결승 12초 발리 + 트레블 주장 클러치 미들라이커'],
  ['VAR_W4_CL_HAV', 'havertz', '카이 하베르츠', 'EPL', 'CHE', '20-21', 2021, '독일', 'CLUTCH', 'CAM', ['ST'], 91, [86, 89, 88, 91, 56, 79], 'LINE_BREAKER', 3, 29, '포르투 UCL 결승전 전반 결승골 · 첼시 빅이어 영웅'],
  ['VAR_W4_CL_AUB', 'aubameyang', '피에르에메릭 오바메양', 'EPL', 'ARS', '19-20', 2020, '가봉', 'CLUTCH', 'ST', ['LW'], 92, [95, 93, 76, 87, 40, 77], 'LINE_BREAKER', 3, 14, '2020 FA컵 4강 맨시티 + 결승 첼시전 멀티골 우승'],
  ['VAR_W4_CL_SHE', 'shearer', '앨런 시어러', 'EPL', 'BLB', '94-95', 1995, '잉글랜드', 'CLUTCH', 'ST', [], 94, [90, 97, 79, 87, 44, 95], 'TARGET_HEADER', 3, 9, '94-95 34골 SAS 콤비 · 블랙번 역사적 EPL 우승'],
  ['VAR_W4_CL_VER', 'veron', '후안 세바스티안 베론', 'SERIE', 'LAZ', '99-00', 2000, '아르헨티나', 'CLUTCH', 'CM', ['CAM'], 93, [79, 88, 95, 92, 76, 84], 'KILL_PASS', 3, 23, '라치오 스쿠데토·코파 더블 우승 중원 마술사'],
  ['VAR_W4_CL_CAN', 'canizares', '산티아고 카니사레스', 'LALIGA', 'VAL', '03-04', 2004, '스페인', 'CLUTCH', 'GK', [], 93, [93, 91, 79, 92, 95, 89], 'SUPER_SAVE', 3, 1, '03-04 라리가·UEFA컵 더블 · 25실점 사모라상'],

  // 4. CAPTAIN (+8)
  ['VAR_W4_CP_DR', 'derossi', '다니엘레 데 로시', 'SERIE', 'ROM', '17-18', 2018, '이탈리아', 'CAPTAIN', 'CDM', ['CM'], 91, [70, 81, 91, 86, 92, 91], 'MID_VACUUM', 3, 16, '캄프 누 3:0 대역전 UCL 4강을 이끈 영원한 로마 주장'],
  ['VAR_W4_CP_HIE', 'hierro', '페르난도 이에로', 'LALIGA', 'RMA', '01-02', 2002, '스페인', 'CAPTAIN', 'CB', ['CDM'], 92, [74, 75, 89, 79, 94, 93], 'AERIAL_FORTRESS', 3, 4, '글래스고 라 노베나 UCL 우승을 들어올린 레알 캡틴'],
  ['VAR_W4_CP_CAR', 'carragher', '제이미 캐러거', 'EPL', 'LIV', '06-07', 2007, '잉글랜드', 'CAPTAIN', 'CB', ['RB'], 90, [74, 48, 74, 69, 93, 91], 'AERIAL_FORTRESS', 3, 23, '안필드 737경기 원클럽 부주장 · 빅이어 투혼 수비수'],
  ['VAR_W4_CP_NEV', 'garyneville', '게리 네빌', 'EPL', 'MUN', '06-07', 2007, '잉글랜드', 'CAPTAIN', 'RB', [], 89, [85, 62, 87, 83, 91, 89], 'BACKSPACE_COVER', 3, 2, '맨유 602경기 주장 · 오른쪽 베컴·호날두와 완벽 호흡'],
  ['VAR_W4_CP_ALB', 'albelda', '다비드 알벨다', 'LALIGA', 'VAL', '03-04', 2004, '스페인', 'CAPTAIN', 'CDM', ['CM'], 90, [74, 65, 86, 80, 92, 91], 'MID_VACUUM', 3, 6, '라파 베니테스 더블 우승 바위 주장 · 메스타야 레전드'],
  ['VAR_W4_CP_GAB', 'gabi', '가비', 'LALIGA', 'ATM', '13-14', 2014, '스페인', 'CAPTAIN', 'CDM', ['CM'], 89, [71, 74, 88, 83, 90, 90], 'MID_VACUUM', 3, 14, '캄프 누 라리가 우승컵을 들어올린 아틀레티코 심장'],
  ['VAR_W4_CP_KOK', 'koke', '코케', 'LALIGA', 'ATM', '20-21', 2021, '스페인', 'CAPTAIN', 'CM', ['CDM'], 90, [71, 77, 92, 87, 86, 86], 'PRESS_RESIST', 3, 6, '20-21 라리가 우승을 이끈 아틀레티코 구단 최다 출전 주장'],
  ['VAR_W4_CP_SHE', 'shearer', '앨런 시어러', 'EPL', 'NEW', '99-00', 2000, '잉글랜드', 'CAPTAIN', 'ST', [], 92, [85, 96, 80, 86, 44, 94], 'TARGET_HEADER', 3, 9, '뉴캐슬 206골 역대 최다 득점자 & 타인사이드 주장'],

  // 5. RETRO (+8)
  ['VAR_W4_RT_MEN', 'mendieta', '가이스카 멘디에타', 'SERIE', 'LAZ', '01-02', 2002, '스페인', 'RETRO', 'CM', ['CAM', 'RW'], 89, [83, 85, 91, 89, 73, 82], 'ENGINE_B2B', 3, 4, '발렌시아 주장 후 세리에 A 라치오로 이적한 레전드 6번'],
  ['VAR_W4_RT_SEE', 'seedorf', '클라렌스 세이도르프', 'LALIGA', 'RMA', '97-98', 1998, '네덜란드', 'RETRO', 'CM', ['CAM'], 92, [84, 88, 92, 91, 78, 89], 'ENGINE_B2B', 3, 10, '아약스 후 레알 32년 만의 UCL 라 세프티마 우승 주역'],
  ['VAR_W4_RT_DIM', 'dimaria', '앙헬 디 마리아', 'LALIGA', 'RMA', '13-14', 2014, '아르헨티나', 'RETRO', 'CM', ['RW', 'LW'], 93, [92, 85, 94, 95, 62, 74], 'CRACK_DRIBBLE', 3, 22, '리스본 UCL 결승 MOM · 중앙 메짤라 대각성 라데시마'],
  ['VAR_W4_RT_MUL', 'muller', '토마스 뮐러', 'NATIONAL', 'GER', '2014', 2014, '독일', 'RETRO', 'RW', ['CAM', 'ST'], 93, [83, 93, 93, 90, 56, 82], 'LINE_BREAKER', 3, 13, '브라질 월드컵 5골 3도움 실버볼 · 라움도이터 13번'],
  ['VAR_W4_RT_LAC', 'lacazette', '알렉상드르 라카제트', 'EPL', 'ARS', '18-19', 2019, '프랑스', 'RETRO', 'ST', [], 90, [83, 92, 81, 89, 44, 82], 'FINESSE_CURVE', 3, 9, '18-19 아스널 올해의 선수 · 에미레이츠 9번 복식 포'],
  ['VAR_W4_RT_FAL', 'falcao', '라다멜 팔카오', 'LALIGA', 'ATM', '11-12', 2012, '콜롬비아', 'RETRO', 'ST', [], 93, [88, 96, 78, 89, 42, 88], 'TARGET_HEADER', 3, 9, '부쿠레슈티 유로파 결승 멀티골 · 엘 티그레 36골'],
  ['VAR_W4_RT_FOR', 'forlan', '디에고 포를란', 'LALIGA', 'ATM', '08-09', 2009, '우루과이', 'RETRO', 'ST', ['CAM'], 93, [86, 96, 86, 90, 46, 84], 'FINESSE_CURVE', 3, 7, '08-09 피치치 & 유러피언 골든슈 32골 양발 대포'],
  ['VAR_W4_RT_CAM', 'solcampbell', '솔 캠벨', 'EPL', 'ARS', '03-04', 2004, '잉글랜드', 'RETRO', 'CB', [], 92, [85, 52, 74, 72, 93, 96], 'AERIAL_FORTRESS', 3, 23, '북런던 금단의 이적 후 무패 우승 아스널 철벽 센터백'],
];

export const VARIANT_WAVE2_CARDS: CardTemplate[] = RAW_VARIANTS_WAVE2.map((r) => {
  const [id, playerId, name, leagueId, clubId, season, year, nation, cardClass, pos, altPos, ovr, stats, skillId, skillLv, jerseyNo, awardNote] = r;
  return {
    id,
    playerId,
    name,
    leagueId,
    clubId,
    season,
    year,
    nation,
    cardClass,
    pos,
    altPos: altPos.filter((p) => ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'].includes(p)),
    posGroup: getPosGroup(pos),
    ovr,
    stats: makeStats(stats),
    skillId,
    skillLv,
    jerseyNo,
    awardNote,
    basePrice: calcBasePrice(ovr, cardClass),
  };
});
