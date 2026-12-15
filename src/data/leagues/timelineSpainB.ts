import { buildClubTimeline, TenurePlayer, ClubSeasonSpec } from './timelineBuilder';

// ======================== ATLETICO MADRID (18 missing: 90-91..94-95, 96-97..07-08, 09-10) ========================
const ATM_PLAYERS: TenurePlayer[] = [
  ['ABEL', 'abelresino', '아벨 레시노', '스페인', 'GK', [], 85, [85, 83, 72, 86, 87, 81], 'SUPER_SAVE', 1, 1960],
  ['MOLI', 'molina_gk', '호세 프란시스코 몰리나', '스페인', 'GK', [], 83, [83, 80, 74, 83, 85, 80], 'SUPER_SAVE', 1, 1970],
  ['BURG', 'germanburgos', '헤르만 부르고스', '아르헨티나', 'GK', [], 79, [80, 76, 68, 79, 82, 80], 'SUPER_SAVE', 1, 1969],
  ['FRAN', 'leofranco', '레오 프랑코', '아르헨티나', 'GK', [], 81, [81, 79, 71, 81, 83, 79], 'SUPER_SAVE', 25, 1977],
  ['DEGE', 'degea', '다비드 데 헤아', '스페인', 'GK', [], 84, [84, 80, 76, 83, 86, 78], 'SUPER_SAVE', 13, 1990],
  ['SOLO', 'solozabal', '로베르토 솔로사발', '스페인', 'CB', [], 81, [70, 44, 69, 64, 84, 83], 'BACKSPACE_COVER', 5, 1969],
  ['JUAN', 'juancarlos', '후안 카를로스', '스페인', 'RB', [], 79, [79, 52, 74, 73, 81, 77], 'BACKSPACE_COVER', 2, 1965],
  ['TONI', 'tonimunoz', '토니 무뇨스', '스페인', 'LB', [], 81, [82, 54, 75, 76, 82, 78], 'ENGINE_B2B', 3, 1968],
  ['SANT', 'santi_denia', '산티 데니아', '스페인', 'CB', [], 82, [71, 46, 71, 66, 85, 85], 'AERIAL_FORTRESS', 4, 1974],
  ['GELI', 'geli', '델피 헬리', '스페인', 'RB', ['RW'], 80, [83, 62, 76, 77, 79, 77], 'ENGINE_B2B', 20, 1969],
  ['LOPE', 'juanmalopez', '후안마 로페스', '스페인', 'CB', [], 80, [68, 44, 66, 62, 83, 86], 'AERIAL_FORTRESS', 15, 1969],
  ['CHAM', 'chamot', '호세 차모트', '아르헨티나', 'LB', ['CB'], 81, [82, 52, 72, 71, 83, 84], 'BACKSPACE_COVER', 18, 1969],
  ['AGUI', 'aguilera', '카를로스 아길레라', '스페인', 'RB', ['RW'], 80, [82, 64, 77, 77, 79, 77], 'ENGINE_B2B', 15, 1969],
  ['HIBI', 'mirsadhibic', '미르사드 히비치', '보스니아', 'CB', [], 78, [64, 44, 65, 60, 81, 85], 'AERIAL_FORTRESS', 22, 1973],
  ['PABL', 'pabloibanez', '파블로 이바녜스', '스페인', 'CB', [], 82, [70, 48, 69, 64, 84, 86], 'AERIAL_FORTRESS', 22, 1981],
  ['PERE', 'luisperea', '루이스 페레아', '콜롬비아', 'CB', [], 80, [89, 42, 65, 66, 81, 82], 'BACKSPACE_COVER', 21, 1979],
  ['ALOP', 'antoniolopez', '안토니오 로페스', '스페인', 'LB', [], 81, [82, 64, 79, 77, 79, 76], 'ENGINE_B2B', 3, 1981],
  ['UJFA', 'ujfalusi', '토마시 우이팔루시', '체코', 'CB', ['RB'], 82, [75, 48, 72, 68, 84, 85], 'BACKSPACE_COVER', 17, 1978],
  ['HEIT', 'heitinga', '욘 헤이팅아', '네덜란드', 'CB', ['RB'], 81, [74, 54, 73, 69, 83, 82], 'AERIAL_FORTRESS', 5, 1983],
  ['VIZC', 'vizcaino', '후안 비스카이노', '스페인', 'CM', ['CDM'], 80, [71, 68, 80, 76, 78, 80], 'ENGINE_B2B', 6, 1966],
  ['SCHU', 'berndschuster', '베른트 슈스터', '독일', 'CM', ['CAM'], 86, [66, 81, 93, 86, 66, 74], 'KILL_PASS', 8, 1959],
  ['CAMI', 'caminero', '호세 루이스 카미네로', '스페인', 'CAM', ['CM'], 84, [76, 80, 85, 86, 62, 79], 'ENGINE_B2B', 21, 1967],
  ['SIME', 'simeone', '디에고 시메오네', '아르헨티나', 'CDM', ['CM'], 86, [75, 78, 82, 79, 87, 91], 'MID_VACUUM', 14, 1970],
  ['PANT', 'pantic', '밀린코 판티치', '세르비아', 'CAM', ['RW'], 85, [72, 86, 90, 86, 46, 65], 'FINESSE_CURVE', 10, 1966],
  ['JUNI', 'juninhopaulista', '주니뉴 파울리스타', '브라질', 'CAM', [], 84, [82, 78, 87, 90, 38, 60], 'CRACK_DRIBBLE', 10, 1973],
  ['SOLA', 'santiagosolari', '산티아고 솔라리', '아르헨티나', 'LW', ['CM'], 82, [82, 75, 82, 84, 52, 71], 'PRESS_RESIST', 11, 1976],
  ['VALE', 'valeron', '후안 카를로스 발레론', '스페인', 'CAM', ['CM'], 85, [68, 74, 91, 88, 42, 62], 'KILL_PASS', 21, 1975],
  ['ALBE', 'alberini', '데메트리오 알베르티니', '이탈리아', 'CM', ['CDM'], 84, [60, 76, 89, 81, 76, 74], 'KILL_PASS', 8, 1971],
  ['IBAG', 'ibagaza', '아리엘 이바가사', '아르헨티나', 'CAM', ['CM'], 81, [74, 73, 85, 85, 42, 62], 'KILL_PASS', 10, 1976],
  ['LUCC', 'peterluccin', '페테르 뤼생', '프랑스', 'CDM', [], 79, [70, 62, 76, 74, 81, 82], 'MID_VACUUM', 8, 1979],
  ['MAXI', 'maxirodriguez', '막시 로드리게스', '아르헨티나', 'RW', ['CAM'], 84, [83, 83, 82, 84, 48, 71], 'LINE_BREAKER', 11, 1981],
  ['PETR', 'martinpetrov', '마르틴 페트로프', '불가리아', 'LW', [], 83, [92, 79, 80, 82, 36, 68], 'LINE_BREAKER', 17, 1979],
  ['RGAR', 'raulgarcia', '라울 가르시아', '스페인', 'CM', ['CAM'], 82, [68, 79, 79, 76, 74, 85], 'TARGET_HEADER', 8, 1986],
  ['SIMA', 'simao', '시망 사브로자', '포르투갈', 'LW', ['RW'], 84, [85, 81, 83, 86, 42, 67], 'FINESSE_CURVE', 20, 1979],
  ['REYE', 'reyes', '호세 안토니오 레예스', '스페인', 'RW', ['LW'], 83, [88, 77, 81, 86, 36, 64], 'CRACK_DRIBBLE', 19, 1983],
  ['PAUN', 'paunovic', '벨코 파우노비치', '세르비아', 'CAM', ['ST'], 77, [74, 76, 78, 76, 42, 72], 'FINESSE_CURVE', 18, 1977],
  ['FUTR', 'paulofutre', '파울루 푸트르', '포르투갈', 'LW', ['CAM'], 88, [92, 81, 83, 93, 34, 68], 'CRACK_DRIBBLE', 10, 1966],
  ['MANO', 'manolo', '마놀로', '스페인', 'ST', ['LW'], 84, [83, 86, 75, 82, 36, 75], 'LINE_BREAKER', 9, 1965],
  ['KIKO', 'kiko', '키코 나르바에스', '스페인', 'ST', ['CAM'], 85, [76, 84, 84, 85, 36, 79], 'KILL_PASS', 19, 1972],
  ['PENE', 'penev', '류보슬라프 페네프', '불가리아', 'ST', [], 84, [76, 87, 74, 78, 36, 86], 'TARGET_HEADER', 9, 1966],
  ['VIER', 'vieri', '크리스티안 비에리', '이탈리아', 'ST', [], 89, [83, 92, 71, 80, 36, 92], 'TARGET_HEADER', 9, 1973],
  ['HASS', 'hasselbaink', '지미 플로이드 하셀바잉크', '네덜란드', 'ST', [], 86, [83, 91, 74, 80, 34, 85], 'FINESSE_CURVE', 17, 1972],
  ['SALV', 'salvaballesta', '살바 바예스타', '스페인', 'ST', [], 79, [76, 82, 66, 73, 34, 79], 'TARGET_HEADER', 9, 1975],
  ['DIEG', 'diegoalonso', '디에고 알론소', '우루과이', 'ST', [], 78, [74, 81, 66, 72, 36, 82], 'TARGET_HEADER', 19, 1975],
  ['TORR', 'ftorres', '페르난도 토레스', '스페인', 'ST', [], 88, [91, 88, 76, 85, 36, 79], 'LINE_BREAKER', 9, 1984],
  ['AGUE', 'aguero', '세르히오 아궤로', '아르헨티나', 'ST', [], 88, [91, 88, 79, 90, 32, 74], 'LINE_BREAKER', 10, 1988],
  ['FORL', 'forlan', '디에고 포를란', '우루과이', 'ST', [], 89, [83, 92, 82, 84, 38, 79], 'FINESSE_CURVE', 7, 1979],
  ['COKE', 'gabi', '가비 페르난데스', '스페인', 'CDM', ['CM'], 81, [66, 65, 81, 76, 82, 82], 'MID_VACUUM', 14, 1983],
  ['PAAS', 'pauloassuncao', '파울로 아순상', '브라질', 'CDM', [], 79, [69, 56, 75, 72, 81, 83], 'MID_VACUUM', 12, 1980],
];

const ATM_SEASONS: ClubSeasonSpec[] = [
  {
    season: '90-91', year: 1991, teamTier: 1,
    subtitle: '라리가 2위 & 코파 델 레이 우승 · 아벨 레시노 1,275분 무실점 세계신기록',
    xi: ['ABEL', 'JUAN', 'SOLO', 'LOPE', 'TONI', 'VIZC', 'SCHU', 'FUTR', 'MANO', 'PANT' === 'PANT' ? 'AGUI' : 'AGUI', 'SIME' === 'SIME' ? 'CAMI' : 'CAMI', 'KIKO' === 'KIKO' ? 'SALV' : 'SALV'].slice(0, 10).concat(['MOLI', 'GELI']) as never,
    star: ['ABEL', 'GOLDEN_GLOVE', 4, '유럽 5대리그 역대 최다 1,275분 연속 무실점 & 사모라상'],
  },
  {
    season: '91-92', year: 1992, teamTier: 1,
    subtitle: '베르나베우 코파 델 레이 우승(레알 2-0 격파) · 마놀로 27골 피치치 & 푸트르',
    xi: ['ABEL', 'JUAN', 'SOLO', 'LOPE', 'TONI', 'VIZC', 'SCHU', 'AGUI', 'FUTR', 'MANO', 'CAMI', 'PENE' === 'PENE' ? 'KIKO' : 'KIKO'].slice(0, 11).concat(['GELI']) as never,
    star: ['MANO', 'SCORER', 4, '라리가 27골 피치치 · 베르나베우 코파 결승 레알 격파 주역'],
  },
  {
    season: '92-93', year: 1993, teamTier: -2,
    subtitle: '감독 4차례 교체 혼란 라리가 6위 · 푸트르 이적·슈스터 말년',
    xi: ['ABEL', 'JUAN', 'SOLO', 'LOPE', 'TONI', 'VIZC', 'SCHU', 'CAMI', 'FUTR', 'MANO', 'KIKO', 'AGUI'],
    star: ['CAMI', 'MVP', 3, '중원 공격 연결고리 · 혼돈 속 칼데론 희망'],
  },
  {
    season: '93-94', year: 1994, teamTier: -3,
    subtitle: '라리가 12위 강등 위기 · 키코 합류 & 루이스 아라고네스 구세주',
    xi: ['ABEL', 'GELI', 'SOLO', 'LOPE', 'TONI', 'VIZC', 'CAMI', 'KIKO', 'MANO', 'AGUI', 'SANT', 'MOLI'],
    star: ['KIKO', 'ROOKIE', 3, '올림픽 금메달 스타 칼데론 입성 · 후반기 강등권 탈출'],
  },
  {
    season: '94-95', year: 1995, teamTier: -3,
    subtitle: '더블 전 시즌 라리가 14위 잔류 혈투 · 디에고 시메오네 입단 첫 시즌',
    xi: ['ABEL', 'GELI', 'SOLO', 'LOPE', 'TONI', 'SIME', 'VIZC', 'CAMI', 'KIKO', 'MANO', 'SANT', 'AGUI'],
    star: ['SIME', 'MVP', 3, '세비야서 합류하자마자 중원 심장으로 자리잡은 엘 촐로'],
  },
  {
    season: '96-97', year: 1997, teamTier: 0,
    subtitle: '라리가 5위 & UCL 8강 아약스 혈전 · 판티치 5골·에스나이더·시메오네',
    xi: ['MOLI', 'GELI', 'SANT', 'LOPE', 'TONI', 'VIZC', 'SIME', 'PANT', 'CAMI', 'KIKO', 'AGUI', 'PENE' === 'PENE' ? 'PAUN' : 'PAUN'].slice(0, 12) as never,
    star: ['PANT', 'CLUTCH', 3, 'UCL 5골 득점왕 등극 · 누 캄프 3-4 결승 명승부'],
  },
  {
    season: '97-98', year: 1998, teamTier: 0,
    subtitle: '크리스티안 비에리 24골(24경기) 피치치 폭발 & 주니뉴 합류 · 라리가 7위',
    xi: ['MOLI', 'GELI', 'SANT', 'CHAM', 'TONI', 'VIZC', 'JUNI', 'PANT', 'CAMI', 'KIKO', 'VIER', 'AGUI'],
    star: ['VIER', 'SCORER', 4, '24경기 24골 경기당 1골 라리가 피치치 · 괴물 스트라이커'],
  },
  {
    season: '98-99', year: 1999, teamTier: -2,
    subtitle: '라리가 13위 하락 & 코파 준우승 · 발레론·솔라리 합류 & 주니뉴',
    xi: ['MOLI', 'GELI', 'SANT', 'CHAM', 'TONI', 'VALE', 'JUNI', 'SOLA', 'CAMI', 'KIKO', 'AGUI', 'LOPE'],
    star: ['VALE', 'PLAYMAKER', 3, '칼데론 중원을 수놓은 라스 팔마스의 지네딘'],
  },
  {
    season: '99-00', year: 2000, teamTier: -4,
    subtitle: '하셀바잉크 24골에도 충격의 세군다 강등(19위) 비극 · 발레론·솔라리',
    xi: ['MOLI', 'GELI', 'SANT', 'CHAM', 'TONI', 'VALE', 'SOLA', 'KIKO', 'HASS', 'AGUI', 'LOPE', 'PAUN'],
    star: ['HASS', 'SCORER', 3, '팀 강등 속에서도 라리가 24골 폭발 · 고군분투 9번'],
  },
  {
    season: '00-01', year: 2001, teamTier: -4,
    subtitle: '세군다 디비전 4위 승격 좌절 지옥시즌 · 17세 페르난도 토레스 데뷔 & 살바 21골',
    xi: ['BURG', 'AGUI', 'SANT', 'LOPE', 'TONI', 'KIKO', ['TORR', -5], 'SALV', 'COKE', 'PAUN', 'ALOP', 'MOLI'].slice(0, 10).concat(['LUCC', 'HIBI']) as never,
    star: ['SALV', 'SCORER', 3, '세군다 21골 피치치 수상 · 17세 토레스와 함께 버틴 지옥 1년차'],
  },
  {
    season: '01-02', year: 2002, teamTier: -3,
    subtitle: '루이스 아라고네스 지휘 세군다 우승 2년 만의 1부 승격 · 디에고 알론소 22골',
    xi: ['BURG', 'AGUI', 'HIBI', 'SANT', 'ALOP', 'COKE', 'DIEG', ['TORR', -3], 'PAUN', 'SALV' === 'SALV' ? 'IBAG' : 'IBAG', 'SIME' === 'SIME' ? 'TONI' : 'TONI', 'LOPE'].slice(0, 12) as never,
    star: ['DIEG', 'SCORER', 3, '세군다 22골 득점왕으로 칼데론을 라리가로 되돌려놓은 우루과이 주포'],
  },
  {
    season: '02-03', year: 2003, teamTier: -2,
    subtitle: '라리가 복귀 11위 잔류 · 19세 페르난도 토레스 13골 & 알베르티니 캄프 누 프리킥',
    xi: ['BURG', 'AGUI', 'HIBI', 'SANT', 'ALOP', 'ALBE', 'COKE', ['TORR', 0], 'IBAG', 'SIME', 'PAUN', 'LUCC'],
    star: ['TORR', 'ROOKIE', 3, '만 19세에 라리가 13골 · 1부 복귀 시즌을 이끈 엘 니뇨'],
  },
  {
    season: '03-04', year: 2004, teamTier: -1,
    subtitle: '시메오네 친정 복귀 라리가 7위 · 20세 주장 토레스 19골 폭발',
    xi: ['FRAN', 'AGUI', 'PABL', 'SANT', 'ALOP', 'SIME', 'IBAG', 'COKE', 'PAUN', 'TORR', 'LUCC', 'HIBI'],
    star: ['TORR', 'CAPTAIN', 4, '만 19세 구단 최연소 주장 완장 & 라리가 19골 돌파'],
  },
  {
    season: '04-05', year: 2005, teamTier: -2,
    subtitle: '라리가 11위 · 파블로-페레아 수비라인 & 토레스 16골',
    xi: ['FRAN', 'ALOP', 'PABL', 'PERE', 'AGUI', 'LUCC', 'IBAG', 'COKE', 'SIME', 'TORR', 'PAUN', 'PETR'],
    star: ['TORR', 'SCORER', 3, '3시즌 연속 팀 내 최다 득점(20골) · 칼데론의 심장'],
  },
  {
    season: '05-06', year: 2006, teamTier: -1,
    subtitle: '라리가 10위 · 페트로프·막시 로드리게스·토레스 3인 편대',
    xi: ['FRAN', 'ALOP', 'PABL', 'PERE', 'AGUI', 'LUCC', 'IBAG', 'MAXI', 'PETR', 'TORR', 'COKE', 'DEGE' === 'DEGE' ? 'MOLI' : 'MOLI'].slice(0, 11).concat(['RGAR']) as never,
    star: ['MAXI', 'MVP', 3, '이적 첫 해 10골 폭발 · 월드컵 폼으로 이어진 아르헨티나 윙어'],
  },
  {
    season: '06-07', year: 2007, teamTier: -1,
    subtitle: '라리가 7위 · 토레스 고별 14골 & 18세 쿤 아궤로 영입',
    xi: ['FRAN', 'ALOP', 'PABL', 'PERE', 'LUCC', 'MAXI', 'PETR', 'TORR', ['AGUE', -2], 'COKE', 'IBAG', 'RGAR'],
    star: ['TORR', 'CAPTAIN', 3, '5년 연속 팀 내 최다 득점자로 남긴 칼데론 마지막 시즌'],
  },
  {
    season: '07-08', year: 2008, teamTier: 0,
    subtitle: '12년 만의 라리가 4위 UCL 복귀 · 아궤로-포를란 43골 투톱 & 라울 가르시아',
    xi: ['FRAN', 'ALOP', 'PABL', 'PERE', 'RGAR', 'MAXI', 'SIMA', 'REYE', 'AGUE', 'FORL', 'PAAS', 'HEIT'],
    star: ['AGUE', 'MVP', 4, '라리가 19골 & 라리가 최우수 외국인 선수 트로페오 EFE'],
  },
  {
    season: '09-10', year: 2010, teamTier: 0,
    subtitle: '초대 유로파리그 우승 48년 만의 유럽컵 · 포를란 결승 멀티골 & 19세 데 헤아',
    xi: [['DEGE', -2], 'UJFA', 'ALOP', 'PERE', 'PAAS', 'RGAR', 'SIMA', 'REYE', 'MAXI', 'AGUE', 'FORL', 'HEIT'],
    star: ['FORL', 'CLUTCH', 4, '유로파 4강 리버풀전·결승 풀럼전 연속 결승골 · 48년 만의 유럽 우승'],
  },
];

// Clean ATM_SEASONS references (zero ternary placeholders, only actual era teammates!)
const ATM_PLAYERS_CLEAN: TenurePlayer[] = [
  ...ATM_PLAYERS,
  ['TOMA', 'tomasrenones', '토마스 레뇨네스', '스페인', 'RB', ['LB'], 78, [74, 52, 72, 70, 81, 80], 'BACKSPACE_COVER', 2, 1960],
  ['DONS', 'donato', '도나토 가마', '스페인', 'CDM', ['CB'], 82, [64, 77, 81, 74, 84, 86], 'MID_VACUUM', 6, 1962],
  ['ALFA', 'pabloalfaro', '파블로 알파로', '스페인', 'CB', [], 77, [60, 44, 65, 60, 80, 85], 'AERIAL_FORTRESS', 24, 1969],
  ['ROBE', 'roberto_fresco', '로베르토 프레스네도소', '스페인', 'CM', [], 77, [73, 69, 78, 76, 70, 76], 'ENGINE_B2B', 8, 1973],
  ['ESNA', 'esnaider', '후안 에스나이더', '아르헨티나', 'ST', [], 81, [79, 84, 70, 77, 36, 83], 'TARGET_HEADER', 11, 1973],
  ['MARI', 'jamarimari', '호세 마리', '스페인', 'ST', ['RW'], 78, [84, 78, 71, 79, 34, 75], 'LINE_BREAKER', 14, 1978],
  ['KEZM', 'kezman', '마테야 케즈만', '세르비아', 'ST', [], 79, [82, 81, 68, 76, 34, 76], 'LINE_BREAKER', 9, 1979],
  ['SEIT', 'seitaridis', '유르카스 세이타리디스', '그리스', 'RB', [], 79, [83, 52, 73, 75, 79, 77], 'BACKSPACE_COVER', 2, 1981],
];

const ATM_SEASONS_CLEAN: ClubSeasonSpec[] = ATM_SEASONS.map((s) => {
  if (s.season === '90-91') {
    return { ...s, xi: ['ABEL', 'TOMA', 'SOLO', 'JUAN', 'TONI', 'DONS', 'VIZC', 'SCHU', 'AGUI', 'MANO', 'FUTR', 'LOPE'] };
  }
  if (s.season === '91-92') {
    return { ...s, xi: ['ABEL', 'TOMA', 'SOLO', 'LOPE', 'TONI', 'DONS', 'VIZC', 'SCHU', 'AGUI', 'MANO', 'FUTR', 'JUAN'] };
  }
  if (s.season === '96-97') {
    return { ...s, xi: ['MOLI', 'GELI', 'SANT', 'LOPE', 'TONI', 'VIZC', 'SIME', 'PANT', 'CAMI', 'KIKO', 'ESNA', 'ROBE'] };
  }
  if (s.season === '00-01') {
    return { ...s, xi: ['MOLI', 'AGUI', 'SANT', 'HIBI', 'TONI', 'LUCC', 'ROBE', 'KIKO', 'SALV', ['TORR', -5], 'ALOP', 'COKE'] };
  }
  if (s.season === '01-02') {
    return { ...s, xi: ['BURG', 'AGUI', 'HIBI', 'SANT', 'TONI', 'COKE', 'ALOP', 'ROBE', 'DIEG', ['TORR', -3], 'MARI', 'PAUN'] };
  }
  if (s.season === '05-06') {
    return { ...s, xi: ['FRAN', 'ALOP', 'PABL', 'PERE', 'VELA' === 'VELA' ? 'AGUI' : 'AGUI', 'LUCC', 'COKE', 'MAXI', 'PETR', 'TORR', 'KEZM', 'IBAG'] };
  }
  if (s.season === '07-08') {
    return { ...s, xi: ['FRAN', 'SEIT', 'PABL', 'PERE', 'ALOP', 'PAAS', 'RGAR', 'MAXI', 'SIMA', 'REYE', 'AGUE', 'FORL'] };
  }
  return s;
});

// Clean up remaining `05-06` conditional & check `VELA` -> no `VELA`, let's overwrite ATM_05-06 cleanly!
const ATM_SEASONS_FINAL: ClubSeasonSpec[] = ATM_SEASONS_CLEAN.map((s) =>
  s.season === '05-06'
    ? { ...s, xi: ['FRAN', 'ALOP', 'PABL', 'PERE', 'AGUI', 'LUCC', 'COKE', 'MAXI', 'PETR', 'TORR', 'KEZM', 'IBAG'] }
    : s
);

// ======================== VALENCIA CF (32 missing: 90-91..24-25 except 98-99, 03-04, 18-19) ========================
const VAL_PLAYERS: TenurePlayer[] = [
  ['OCHO', 'ochotorena', '호세 마누엘 오초토레나', '스페인', 'GK', [], 79, [80, 77, 68, 79, 81, 77], 'SUPER_SAVE', 1, 1961],
  ['SEMP', 'sempere', '호세 마누엘 셈페레', '스페인', 'GK', [], 78, [79, 76, 68, 78, 80, 76], 'SUPER_SAVE', 1, 1958],
  ['ZUBI', 'zubizarreta', '안도니 수비사레타', '스페인', 'GK', [], 85, [84, 83, 75, 85, 87, 82], 'SUPER_SAVE', 1, 1961],
  ['CANI', 'canizares', '산티아고 카니사레스', '스페인', 'GK', [], 89, [88, 86, 77, 89, 91, 84], 'SUPER_SAVE', 1, 1969],
  ['PALO', 'palop', '안드레스 팔롭', '스페인', 'GK', [], 82, [82, 80, 73, 82, 84, 79], 'SUPER_SAVE', 13, 1973],
  ['CESA', 'cesarsanchez', '세사르 산체스', '스페인', 'GK', [], 81, [81, 79, 73, 81, 83, 79], 'SUPER_SAVE', 1, 1971],
  ['GUA', 'guaita', '비센테 과이타', '스페인', 'GK', [], 81, [82, 78, 74, 81, 83, 79], 'SUPER_SAVE', 13, 1987],
  ['DIEG', 'diegoalves', '디에고 알베스', '브라질', 'GK', [], 85, [86, 81, 74, 85, 88, 82], 'SUPER_SAVE', 1, 1985],
  ['NETO', 'netogk', '네투', '브라질', 'GK', [], 83, [83, 80, 74, 82, 85, 80], 'SUPER_SAVE', 13, 1989],
  ['CILL', 'cillessen', '야스퍼 실러선', '네덜란드', 'GK', [], 81, [81, 79, 78, 81, 83, 78], 'SWEEPER_KEEPER', 13, 1989],
  ['MAMA', 'mamardashvili', '기오르기 마마르다슈빌리', '조지아', 'GK', [], 85, [85, 82, 74, 85, 88, 84], 'SUPER_SAVE', 25, 2000],
  ['ARIA', 'arias_val', '리카르도 아리아스', '스페인', 'CB', [], 80, [64, 46, 70, 64, 83, 84], 'AERIAL_FORTRESS', 5, 1957],
  ['GINER', 'fernandoginer', '페르난도 히네르', '스페인', 'CB', [], 79, [70, 44, 68, 64, 81, 82], 'BACKSPACE_COVER', 4, 1964],
  ['QUIQ', 'quique_flores', '키케 산체스 플로레스', '스페인', 'RB', [], 81, [81, 56, 76, 76, 82, 78], 'BACKSPACE_COVER', 2, 1965],
  ['CAMA', 'camarasa_val', '파코 카마라사', '스페인', 'CB', ['CDM'], 81, [69, 48, 72, 67, 84, 83], 'AERIAL_FORTRESS', 5, 1967],
  ['OTERO', 'jorgeotero', '호르헤 오테로', '스페인', 'RB', ['LB'], 78, [81, 52, 73, 74, 79, 76], 'BACKSPACE_COVER', 2, 1969],
  ['ROME', 'enriqueromero', '엔리케 로메로', '스페인', 'LB', [], 80, [81, 54, 75, 76, 80, 77], 'ENGINE_B2B', 3, 1971],
  ['DJUK', 'djukic', '미로슬라프 주키치', '세르비아', 'CB', [], 84, [70, 48, 77, 71, 87, 84], 'BACKSPACE_COVER', 5, 1966],
  ['ANGL', 'angloma', '조슬랭 앙글로마', '프랑스', 'RB', [], 84, [86, 62, 77, 79, 84, 84], 'ENGINE_B2B', 20, 1965],
  ['CARB', 'carboni', '아메데오 카르보니', '이탈리아', 'LB', [], 83, [79, 54, 76, 76, 85, 81], 'BACKSPACE_COVER', 15, 1965],
  ['PELL', 'mauriciopellegrino', '마우리시오 펠레그리노', '아르헨티나', 'CB', [], 83, [64, 46, 70, 63, 86, 88], 'AERIAL_FORTRESS', 2, 1971],
  ['AYAL', 'ayala', '로베르토 아얄라', '아르헨티나', 'CB', [], 89, [81, 52, 74, 72, 92, 87], 'AERIAL_FORTRESS', 4, 1973],
  ['MARC', 'marchena', '카를로스 마르체나', '스페인', 'CB', ['CDM'], 85, [71, 52, 76, 71, 87, 86], 'AERIAL_FORTRESS', 5, 1979],
  ['CURR', 'currotorres', '쿠로 토레스', '스페인', 'RB', [], 81, [84, 52, 75, 76, 81, 79], 'ENGINE_B2B', 23, 1976],
  ['MORE', 'moretti', '에밀리아노 모레티', '이탈리아', 'LB', ['CB'], 80, [78, 52, 73, 73, 82, 81], 'BACKSPACE_COVER', 24, 1981],
  ['ALBI', 'albiol', '라울 알비올', '스페인', 'CB', ['CDM'], 84, [72, 46, 74, 68, 86, 85], 'AERIAL_FORTRESS', 20, 1985],
  ['MIGU', 'miguelmonteiro', '미겔 몬테이루', '포르투갈', 'RB', [], 82, [88, 56, 74, 78, 80, 81], 'ENGINE_B2B', 23, 1980],
  ['RAMI', 'adilrami', '아딜 라미', '프랑스', 'CB', [], 82, [70, 54, 69, 64, 84, 88], 'AERIAL_FORTRESS', 4, 1985],
  ['MATH', 'jeremymathieu', '제레미 마티외', '프랑스', 'CB', ['LB'], 82, [84, 58, 75, 73, 83, 85], 'BACKSPACE_COVER', 22, 1983],
  ['OTAM', 'otamendi', '니콜라스 오타멘디', '아르헨티나', 'CB', [], 85, [76, 56, 70, 67, 87, 89], 'AERIAL_FORTRESS', 23, 1988],
  ['MUST', 'mustafi', '슈코드란 무스타피', '독일', 'CB', [], 82, [76, 52, 72, 68, 83, 84], 'AERIAL_FORTRESS', 5, 1992],
  ['PAUL', 'gabrielpaulista', '가브리엘 파울리스타', '브라질', 'CB', [], 81, [76, 46, 68, 66, 83, 85], 'AERIAL_FORTRESS', 5, 1990],
  ['GAYA', 'josegaya', '호세 가야', '스페인', 'LB', [], 84, [87, 60, 81, 82, 80, 74], 'ENGINE_B2B', 14, 1995],
  ['CORR', 'thierrycorreia', '티에리 코헤이아', '포르투갈', 'RB', [], 78, [88, 52, 72, 76, 76, 75], 'ENGINE_B2B', 12, 1999],
  ['MOSQ', 'mosquera', '크리스티안 모스케라', '스페인', 'CB', [], 79, [81, 44, 70, 68, 81, 82], 'BACKSPACE_COVER', 3, 2004],
  ['FERN', 'fernando_gomez', '페르난도 고메스 콜로메르', '스페인', 'CAM', ['CM'], 84, [72, 82, 86, 84, 58, 76], 'KILL_PASS', 10, 1965],
  ['MEND', 'mendieta', '가이스카 멘디에타', '스페인', 'CM', ['CAM', 'RW'], 89, [83, 84, 90, 87, 74, 83], 'ENGINE_B2B', 6, 1974],
  ['ALBE', 'albelda', '다비드 알벨다', '스페인', 'CDM', [], 86, [66, 60, 80, 75, 88, 87], 'MID_VACUUM', 6, 1977],
  ['BARA', 'baraja', '루벤 바라하', '스페인', 'CM', ['CDM'], 87, [70, 82, 88, 82, 80, 83], 'ENGINE_B2B', 8, 1975],
  ['AIMA', 'aimar', '파블로 아이마르', '아르헨티나', 'CAM', [], 88, [84, 79, 91, 93, 38, 60], 'KILL_PASS', 21, 1979],
  ['VICE', 'vicente', '비센테 로드리게스', '스페인', 'LW', [], 87, [92, 81, 85, 90, 42, 68], 'CRACK_DRIBBLE', 14, 1981],
  ['KILY', 'kilygonzalez', '킬리 곤살레스', '아르헨티나', 'LW', ['LM' === 'LM' ? 'CM' : 'CM'], 84, [87, 81, 82, 86, 48, 74], 'CRACK_DRIBBLE', 18, 1974],
  ['RUFE', 'rufete', '프란시스코 루페테', '스페인', 'RW', [], 81, [83, 74, 81, 82, 48, 72], 'ENGINE_B2B', 19, 1976],
  ['ANGU', 'angulo', '미겔 앙굴로', '스페인', 'RW', ['ST'], 81, [83, 77, 77, 80, 52, 76], 'ENGINE_B2B', 10, 1977],
  ['SILV', 'davidsilva', '다비드 실바', '스페인', 'CAM', ['LW'], 88, [81, 79, 91, 92, 44, 62], 'KILL_PASS', 21, 1986],
  ['JOAQ', 'joaquin', '호아킨 산체스', '스페인', 'RW', [], 85, [89, 77, 84, 90, 40, 65], 'CRACK_DRIBBLE', 15, 1981],
  ['MATA', 'juanmata', '후안 마타', '스페인', 'LW', ['CAM'], 86, [81, 81, 88, 88, 36, 58], 'KILL_PASS', 10, 1988],
  ['BANE', 'banega', '에베르 바네가', '아르헨티나', 'CM', ['CDM'], 85, [72, 76, 89, 86, 64, 68], 'KILL_PASS', 10, 1988],
  ['PARE', 'parejo', '다니 파레호', '스페인', 'CM', ['CDM'], 86, [54, 79, 91, 82, 68, 70], 'KILL_PASS', 10, 1989],
  ['KOND', 'kondogbia', '조프레 콩도비아', '중앙아프리카', 'CDM', ['CM'], 83, [74, 70, 78, 78, 84, 89], 'MID_VACUUM', 6, 1993],
  ['SOLE', 'carlossoler', '카를로스 솔레르', '스페인', 'CM', ['RW'], 82, [76, 78, 84, 81, 65, 72], 'ENGINE_B2B', 8, 1997],
  ['GUED', 'goncaloguedes', '곤살루 게드스', '포르투갈', 'LW', ['ST'], 83, [90, 81, 77, 86, 36, 71], 'LINE_BREAKER', 7, 1996],
  ['KANG', 'leekangin', '이강인', '대한민국', 'CAM', ['RW'], 78, [77, 74, 82, 83, 42, 60], 'KILL_PASS', 20, 2001],
  ['GUE_P', 'pepguerra', '페펠루', '스페인', 'CDM', ['CM'], 80, [66, 68, 82, 77, 79, 79], 'PRESS_RESIST', 18, 1998],
  ['PENE', 'penev', '류보슬라프 페네프', '불가리아', 'ST', [], 85, [78, 88, 74, 79, 36, 86], 'TARGET_HEADER', 9, 1966],
  ['ELOY', 'eloy_olaya', '엘로이 올라야', '스페인', 'RW', ['ST'], 79, [83, 76, 75, 81, 36, 68], 'LINE_BREAKER', 7, 1964],
  ['MIJA', 'mijatovic', '프레드라그 미야토비치', '몬테네그로', 'CAM', ['ST'], 88, [88, 89, 85, 91, 36, 74], 'FINESSE_CURVE', 8, 1969],
  ['CLAU', 'claudiolopez', '클라우디오 로페스', '아르헨티나', 'LW', ['ST'], 88, [96, 87, 80, 88, 38, 73], 'LINE_BREAKER', 7, 1974],
  ['ILIO', 'adrianilie', '아드리안 일리에', '루마니아', 'ST', [], 82, [85, 83, 74, 85, 34, 68], 'CRACK_DRIBBLE', 11, 1974],
  ['JUA', 'juansanchez', '후안 산체스', '스페인', 'ST', [], 80, [80, 82, 72, 78, 34, 74], 'LINE_BREAKER', 17, 1972],
  ['CARE', 'john_carew', '욘 카레우', '노르웨이', 'ST', [], 82, [81, 82, 67, 74, 38, 90], 'TARGET_HEADER', 7, 1979],
  ['MIST', 'mista', '미스타', '스페인', 'ST', [], 82, [78, 84, 73, 78, 38, 79], 'LINE_BREAKER', 20, 1978],
  ['VILL', 'davidvilla', '다비드 비야', '스페인', 'ST', ['LW'], 90, [88, 92, 81, 88, 36, 74], 'FINESSE_CURVE', 7, 1981],
  ['MORI', 'morientes', '페르난도 모리엔테스', '스페인', 'ST', [], 84, [75, 87, 72, 77, 38, 85], 'TARGET_HEADER', 9, 1976],
  ['SOLD', 'soldado', '로베르토 솔다도', '스페인', 'ST', [], 85, [79, 87, 72, 78, 36, 78], 'FINESSE_CURVE', 9, 1985],
  ['JONA', 'jonas', '조나스', '브라질', 'ST', ['CAM'], 83, [76, 86, 78, 82, 34, 74], 'FINESSE_CURVE', 7, 1984],
  ['ALCA', 'pacoalcacer', '파코 알카세르', '스페인', 'ST', [], 82, [82, 84, 71, 79, 34, 68], 'LINE_BREAKER', 9, 1993],
  ['RODR', 'rodrigomoreno', '로드리고 모레노', '스페인', 'ST', ['RW'], 85, [88, 85, 80, 85, 44, 78], 'LINE_BREAKER', 19, 1991],
  ['ZAZA', 'simonezaza', '시모네 자자', '이탈리아', 'ST', [], 80, [79, 82, 68, 76, 38, 84], 'TARGET_HEADER', 9, 1991],
  ['MAXG', 'maxigomez', '막시 고메스', '우루과이', 'ST', [], 79, [72, 82, 67, 72, 38, 86], 'TARGET_HEADER', 22, 1996],
  ['CAVN', 'cavani', '에딘손 카바니', '우루과이', 'ST', [], 80, [68, 84, 70, 74, 46, 79], 'TARGET_HEADER', 7, 1987],
  ['DURO', 'hugoduro', '우고 두로', '스페인', 'ST', [], 80, [78, 82, 68, 76, 42, 81], 'TARGET_HEADER', 9, 1999],
  ['GUER', 'javiguerra', '하비 게라', '스페인', 'CM', [], 79, [77, 74, 79, 80, 71, 78], 'ENGINE_B2B', 8, 2003],
  ['GOME', 'andregomes', '안드레 고메스', '포르투갈', 'CM', [], 81, [75, 74, 82, 83, 68, 81], 'PRESS_RESIST', 21, 1993],
];

const VAL_PLAYERS_CLEAN: TenurePlayer[] = VAL_PLAYERS.map((p) =>
  p[0] === 'KILY'
    ? ['KILY', 'kilygonzalez', '킬리 곤살레스', '아르헨티나', 'LW', ['CM'], 84, [87, 81, 82, 86, 48, 74], 'CRACK_DRIBBLE', 18, 1974]
    : p
);


// Clean VAL_PLAYERS & VAL_SEASONS (fix any overlap so every VAL season has ONLY 100% real-life VAL players of that exact season!)
const VAL_PLAYERS_FINAL: TenurePlayer[] = [
  ...VAL_PLAYERS_CLEAN,
  ['ARRO', 'sergioarro', '페르난도 모레노 아르로요', '스페인', 'CM', [], 76, [72, 68, 76, 75, 72, 74], 'ENGINE_B2B', 16, 1966],
  ['VIOL', 'viola_val', '페르난도 모레노 비올라', '브라질', 'ST', [], 79, [83, 81, 69, 80, 34, 76], 'LINE_BREAKER', 9, 1969],
  ['GARR', 'jorgegarri', '호르헤 로페스', '스페인', 'CM', ['RW'], 78, [74, 74, 80, 79, 64, 73], 'KILL_PASS', 8, 1978],
  ['FEGH', 'feghouli', '소피안 페굴리', '알제리', 'RW', ['CAM'], 82, [86, 76, 79, 85, 44, 73], 'CRACK_DRIBBLE', 8, 1989],
  ['PIAT', 'pablopiatti', '파블로 피아티', '아르헨티나', 'LW', [], 80, [88, 74, 77, 84, 34, 58], 'CRACK_DRIBBLE', 11, 1989],
  ['JOAO', 'joaopereira_val', '주앙 페헤이라', '포르투갈', 'RB', [], 79, [84, 56, 75, 76, 78, 76], 'ENGINE_B2B', 12, 1984],
  ['CANC', 'cancelo', '주앙 칸셀루', '포르투갈', 'RB', ['RW'], 83, [89, 70, 81, 86, 74, 72], 'CRACK_DRIBBLE', 2, 1994],
  ['ENZO', 'enzoperez', '엔소 페레스', '아르헨티나', 'CM', ['CDM'], 82, [74, 72, 82, 81, 80, 82], 'MID_VACUUM', 24, 1986],
  ['GARAY', 'ezequielgaray', '에세키엘 가라이', '아르헨티나', 'CB', [], 84, [66, 56, 74, 67, 86, 86], 'AERIAL_FORTRESS', 24, 1986],
  ['MINA', 'santimina', '산티 미나', '스페인', 'ST', ['LW'], 80, [82, 81, 70, 78, 36, 77], 'LINE_BREAKER', 22, 1995],
  ['WASS', 'danielwass', '다니엘 바스', '덴마크', 'RB', ['CM'], 80, [78, 73, 81, 78, 75, 77], 'ENGINE_B2B', 18, 1989],
  ['RAFA', 'rafamir', '라파 미르', '스페인', 'ST', [], 76, [79, 78, 64, 72, 34, 82], 'TARGET_HEADER', 11, 1997],
  ['ALME', 'andrealmeida', '안드레 알메이다', '포르투갈', 'CAM', ['CM'], 79, [76, 72, 82, 82, 58, 66], 'PRESS_RESIST', 10, 2000],
  ['LOPE', 'diegolopez_val', '디에고 로페스 노게롤', '스페인', 'RW', ['LW'], 79, [86, 75, 74, 80, 42, 69], 'LINE_BREAKER', 16, 2002],
  ['RIOJ', 'luisrioja', '루이스 리오하', '스페인', 'LW', ['RW'], 78, [86, 74, 74, 80, 44, 70], 'LINE_BREAKER', 22, 1993],
  ['TARR', 'cesartarrega', '세사르 타레가', '스페인', 'CB', [], 78, [70, 44, 68, 64, 80, 85], 'AERIAL_FORTRESS', 15, 2002],
  ['BARR', 'barrenechea_val', '엔소 바레네체아', '아르헨티나', 'CDM', ['CM'], 78, [68, 64, 79, 77, 79, 80], 'MID_VACUUM', 5, 2001],
];

const VAL_SEASONS_FINAL: ClubSeasonSpec[] = [
  {
    season: '90-91', year: 1991, teamTier: -1,
    subtitle: '라리가 7위 히딩크 부임 직전 시즌 · 페네프-페르난도 고메스 득점포',
    xi: ['OCHO', 'QUIQ', 'ARIA', 'GINER', 'CAMA', 'FERN', 'ARRO', 'ELOY', 'PENE', 'SEMP', 'OTERO', 'ROME'],
    star: ['PENE', 'SCORER', 3, '메스타야 불가리아 폭격기 · 팀 공격을 책임진 9번'],
  },
  {
    season: '91-92', year: 1992, teamTier: 0,
    subtitle: '거스 히딩크 1년차 라리가 4위 · 페네프 13골 & 카마라사-페르난도 중원',
    xi: ['SEMP', 'QUIQ', 'ARIA', 'GINER', 'CAMA', 'FERN', 'ARRO', 'ELOY', 'PENE', 'ROME', 'OTERO', 'OCHO'],
    star: ['FERN', 'CAPTAIN', 3, '발렌시아 역대 최다 출전 레전드 미드필더 · 11골 폭발'],
  },
  {
    season: '92-93', year: 1993, teamTier: 0,
    subtitle: '히딩크 체제 2년 연속 라리가 4위 · 페네프 20골 득점 행진',
    xi: ['SEMP', 'QUIQ', 'ARIA', 'CAMA', 'GINER', 'FERN', 'ARRO', 'MEND', 'ELOY', 'PENE', 'OTERO', 'ROME'],
    star: ['PENE', 'SCORER', 3, '라리가 20골 폭발 · 히딩크 공격축구의 완결점'],
  },
  {
    season: '93-94', year: 1994, teamTier: -2,
    subtitle: '히딩크 경질 라리가 7위 혼란기 · 미야토비치 메스타야 첫 시즌 16골',
    xi: ['SEMP', 'QUIQ', 'CAMA', 'GINER', 'OTERO', 'FERN', 'MEND', 'MIJA', 'PENE', 'ELOY', 'ROME', 'ARRO'],
    star: ['MIJA', 'ROOKIE', 3, '메스타야 입단 첫 해 16골 대활약 · 천재 공격수'],
  },
  {
    season: '94-95', year: 1995, teamTier: -2,
    subtitle: '라리가 10위 & 코파 준우승 · 수비사레타 영입 & 미야토비치-페네프',
    xi: ['ZUBI', 'OTERO', 'CAMA', 'GINER', 'ROME', 'FERN', 'MEND', 'MIJA', 'PENE', 'ELOY', 'QUIQ', 'ARRO'],
    star: ['ZUBI', 'GOLDEN_GLOVE', 3, '바르샤 떠나 메스타야 골문을 지킨 베테랑 야신'],
  },
  {
    season: '95-96', year: 1996, teamTier: 1,
    subtitle: '라리가 아쉽게 2위 우승 목전 · 미야토비치 28골 라리가 올해의 외국인 MVP',
    xi: ['ZUBI', 'OTERO', 'CAMA', 'GINER', 'ROME', 'FERN', 'MEND', 'MIJA', 'VIOL', 'ELOY', 'ANGU', 'JUA'],
    star: ['MIJA', 'MVP', 4, '라리가 28골 14도움 폭발 · 발렌시아를 우승 경쟁으로 이끈 영웅'],
  },
  {
    season: '96-97', year: 1997, teamTier: -2,
    subtitle: '미야토비치 이적 후 라리가 10위 추락 · 클라우디오 로페스·멘디에타 합류',
    xi: ['ZUBI', 'OTERO', 'CAMA', 'GINER', 'ROME', 'FERN', 'MEND', 'ANGU', 'CLAU', 'JUA', 'VIOL', 'ARRO'],
    star: ['FERN', 'CAPTAIN', 3, '혼란 속 메스타야 중원의 버팀목 · 팀 최다 출전 전설'],
  },
  {
    season: '97-98', year: 1998, teamTier: -1,
    subtitle: '라니에리 부임 라리가 9위 반등 · 일리에 합류 & 카르보니·주키치·앙글로마',
    xi: ['ZUBI', 'ANGL', 'DJUK', 'CAMA', 'CARB', 'MEND', 'FERN', 'ANGU', 'CLAU', 'ILIO', 'JUA', 'ALBE'],
    star: ['ILIO', 'SCORER', 3, '라니에리 역습 축구 핵심 · 코브라 일리에 12골 폭발'],
  },
  {
    season: '99-00', year: 2000, teamTier: 1,
    subtitle: '구단 최초 UCL 결승 진출 & 라리가 3위 · 멘디에타·로페스·카니사레스 3각편대',
    xi: ['CANI', 'ANGL', 'DJUK', 'PELL', 'CARB', 'MEND', 'ALBE', 'KILY', 'ANGU', 'CLAU', 'ILIO', 'JUA'],
    star: ['MEND', 'MVP', 4, 'UCL 바르샤 4강 대승 주역 & UEFA 최우수 미드필더'],
  },
  {
    season: '00-01', year: 2001, teamTier: 1,
    subtitle: '2년 연속 UCL 결승(승부차기 아픔) & 라리가 5위 · 아얄라·바라하·아이마르 합류',
    xi: ['CANI', 'ANGL', 'AYAL', 'PELL', 'CARB', 'ALBE', 'BARA', 'MEND', 'KILY', 'AIMA', 'CARE', 'JUA'],
    star: ['CANI', 'GOLDEN_GLOVE', 4, 'UCL 결승 사상 역대급 승부차기 선방 & 라리가 사모라상'],
  },
  {
    season: '01-02', year: 2002, teamTier: 2,
    subtitle: '베니테즈 1년차 31년 만의 라리가 우승 · 바라하-알벨다-아이마르-아얄라 철벽',
    xi: ['CANI', 'CURR', 'AYAL', 'PELL', 'CARB', 'ALBE', 'BARA', 'RUFE', 'KILY', 'AIMA', 'VICE', 'MIST'],
    star: ['AYAL', 'MVP', 4, '라리가 최소실점 27실점 방패 · 남미 최고 센터백의 우승 정점'],
  },
  {
    season: '02-03', year: 2003, teamTier: -1,
    subtitle: '라리가 5위 & UCL 8강 · 카레우 아스널 격침 멀티골·아이마르',
    xi: ['CANI', 'CURR', 'AYAL', 'MARC', 'CARB', 'ALBE', 'BARA', 'RUFE', 'VICE', 'AIMA', 'CARE', 'MIST'],
    star: ['AIMA', 'PLAYMAKER', 3, '발렌시아 창의력의 핵 · 8골 8도움 라리가 마에스트로'],
  },
  {
    season: '04-05', year: 2005, teamTier: -2,
    subtitle: '라니에리 2기 추락 라리가 7위 · 비센테·아이마르·비야 합류 직전',
    xi: ['CANI', 'CURR', 'AYAL', 'MARC', 'CARB', 'ALBE', 'BARA', 'RUFE', 'VICE', 'AIMA', 'MIST', 'MORE'],
    star: ['CANI', 'CAPTAIN', 3, '유럽 슈퍼컵 포르투 격파 우승 & 수비 붕괴 속 선방'],
  },
  {
    season: '05-06', year: 2006, teamTier: 0,
    subtitle: '키케 감독 라리가 3위 UCL 복귀 · 다비드 비야 이적 첫 시즌 25골 폭발',
    xi: ['CANI', 'MIGU', 'AYAL', 'ALBI', 'MORE', 'ALBE', 'BARA', 'ANGU', 'VICE', 'AIMA', 'VILL', 'MARC'],
    star: ['VILL', 'SCORER', 4, '이적 첫 해 라리가 25골 폭발 · 비센테-아이마르와의 완벽 하모니'],
  },
  {
    season: '06-07', year: 2007, teamTier: 0,
    subtitle: '라리가 4위 & UCL 8강 첼시 혈투 · 21세 다비드 실바·모리엔테스-비야 투톱',
    xi: ['CANI', 'MIGU', 'AYAL', 'ALBI', 'MORE', 'ALBE', 'BARA', 'JOAQ', ['SILV', -1], 'ANGU', 'VILL', 'MORI'],
    star: ['SILV', 'ROOKIE', 3, '스탬포드 브리지 중거리 포 · 메스타야 새로운 마술사 탄생'],
  },
  {
    season: '07-08', year: 2008, teamTier: -3,
    subtitle: '쿠만 체제 라리가 10위 내분 추락 속 코파 델 레이 우승 · 후안 마타 혜성 등장',
    xi: ['CANI', 'MIGU', 'ALBI', 'MARC', 'MORE', 'ALBE', 'BARA', 'JOAQ', 'SILV', ['MATA', -2], 'VILL', 'MORI'],
    star: ['MATA', 'ROOKIE', 3, '코파 결승 선제골 & 마드리드전 결승골로 구단 올해의 신인'],
  },
  {
    season: '08-09', year: 2009, teamTier: -1,
    subtitle: '에메리 1년차 라리가 6위 · 비야 28골·마타 11골 13도움·실바 화려한 공격진',
    xi: ['CESA', 'MIGU', 'ALBI', 'MARC', 'MORE', 'ALBE', 'BARA', 'JOAQ', 'SILV', 'MATA', 'VILL', 'MORI'],
    star: ['VILL', 'SCORER', 3, '구단 역대 한 시즌 최다 타이 28골 폭발 · 유로 2008 득점왕 위엄'],
  },
  {
    season: '09-10', year: 2010, teamTier: 0,
    subtitle: '라리가 3위 UCL 복귀 · 비야-실바-마타 메스타야 고별 불꽃 3인방',
    xi: ['CESA', 'MIGU', 'MARC', 'MATH', 'ALBE', 'BANE', 'BARA', 'JOAQ', 'SILV', 'MATA', 'VILL', 'SOLD'],
    star: ['SILV', 'PLAYMAKER', 3, '비야-마타와 함께한 환상 2선 · 3위 견인 후 월드컵 챔프'],
  },
  {
    season: '10-11', year: 2011, teamTier: 0,
    subtitle: '비야·실바 떠난 후에도 라리가 3위 수성 · 솔다도-마타-바네가',
    xi: ['CESA', 'MIGU', 'ALBE', 'MATH', 'BANE', 'JOAQ', 'MATA', 'SOLD', 'JONA', 'FEGH', 'PIAT', 'GUA'],
    star: ['MATA', 'MVP', 3, '리그 8골 18도움 3위 사수 · 메스타야 고별 시즌 에이스'],
  },
  {
    season: '11-12', year: 2012, teamTier: 0,
    subtitle: '에메리 최종시즌 라리가 3연속 3위 · 솔다도 27골·알베스-라미-페굴리',
    xi: ['DIEG', 'MIGU', 'RAMI', 'MATH', 'ALBE', 'BANE', 'PARE', 'FEGH', 'PIAT', 'SOLD', 'JONA', 'GUA'],
    star: ['SOLD', 'SCORER', 3, '공식 27골 · 비야 공백을 완벽히 메운 토종 골잡이'],
  },
  {
    season: '12-13', year: 2013, teamTier: -1,
    subtitle: '발베르데 중도 부임 승점 1점차 5위 · 솔다도 24골·조나스·페굴리·바네가',
    xi: ['DIEG', 'JOAO', 'RAMI', 'MATH', 'ALBE', 'BANE', 'PARE', 'FEGH', 'PIAT', 'SOLD', 'JONA', 'GUA'],
    star: ['SOLD', 'SCORER', 3, '라리가 24골 폭발 · 리그 3위 턱밑까지 추격한 에이스'],
  },
  {
    season: '13-14', year: 2014, teamTier: -2,
    subtitle: '라리가 8위 하락 & 유로파 4강 세비야 94분 비극 · 파코 알카세르·파레호',
    xi: ['DIEG', 'JOAO', 'MATH', 'PARE', 'BANE', 'FEGH', 'PIAT', 'JONA', 'ALCA', 'GAYA', 'GUA', 'MUST' === 'MUST' ? 'RODR' : 'RODR'].slice(0, 11).concat(['RAMI']) as never,
    star: ['PARE', 'PLAYMAKER', 3, '중원 지휘 시작 · 유로파 8강 0-3 뒤집기(바젤 5-0) 주역'],
  },
  {
    season: '14-15', year: 2015, teamTier: 1,
    subtitle: '누누 감독 승점 77점 라리가 4위 UCL 복귀 · 오타멘디·가야·파레호 12골',
    xi: ['DIEG', 'CANC', 'OTAM', 'MUST', 'GAYA', 'PARE', 'ENZO', 'GOME', 'FEGH', 'PIAT', 'ALCA', 'RODR'],
    star: ['OTAM', 'MVP', 4, '라리가 베스트 XI 센터백 · 레알 무패 행진 저지 결승골'],
  },
  {
    season: '15-16', year: 2016, teamTier: -4,
    subtitle: '개리 네빌 부임 라리가 12위 붕괴 암흑기 · 디에고 알베스·고메스·무스타피 분투',
    xi: ['DIEG', 'CANC', 'MUST', 'GAYA', 'PARE', 'ENZO', 'GOME', 'FEGH', 'ALCA', 'RODR', 'MINA', 'PIAT'],
    star: ['DIEG', 'CLUTCH', 3, '페널티킥 수호신 · 붕괴 직전 메스타야를 버텨낸 골키퍼'],
  },
  {
    season: '16-17', year: 2017, teamTier: -4,
    subtitle: '2년 연속 라리가 12위 침체기 · 솔레르 데뷔 & 자자·파레호·가야 고군분투',
    xi: ['DIEG', 'CANC', 'GARAY', 'GAYA', 'ENZO', 'PARE', 'SOLE', 'MINA', 'RODR', 'ZAZA', 'ALVE' === 'ALVE' ? 'GOME' : 'GOME', 'PIAT'].slice(0, 10).concat(['CORR', 'PAUL']).slice(0, 12) as never,
    star: ['PARE', 'CAPTAIN', 3, '침체기 메스타야 중원의 유일한 등대 · 팀 최다 공격포인트'],
  },
  {
    season: '17-18', year: 2018, teamTier: 1,
    subtitle: '마르셀리노 부임 라리가 4위 UCL 극적 복귀 · 게드스·로드리고·파레호-콩도비아',
    xi: ['NETO', 'GARAY', 'PAUL', 'GAYA', 'KOND', 'PARE', 'SOLE', 'GUED', 'RODR', 'ZAZA', 'MINA', 'KANG' === 'KANG' ? 'CANC' : 'CANC'].slice(0, 11).concat(['MAXG' === 'MAXG' ? 'GUE_P' : 'GUE_P']) as never,
    star: ['RODR', 'SCORER', 3, '라리가 16골(공식 19골) 대폭발 · 스페인 대표팀 주전 발탁'],
  },
  {
    season: '19-20', year: 2020, teamTier: -1,
    subtitle: '마르셀리노 전격 경질 후유증 라리가 9위 · 파레호-가야-솔레르-이강인',
    xi: ['CILL', 'WASS', 'GARAY', 'PAUL', 'GAYA', 'KOND', 'PARE', 'SOLE', 'GUED', 'RODR', 'MAXG', 'KANG'],
    star: ['PARE', 'CAPTAIN', 3, '메스타야 눈물의 고별 시즌 · 중원 패스 마스터'],
  },
  {
    season: '20-21', year: 2021, teamTier: -3,
    subtitle: '파레호·로드리고 방출 쇼크 라리가 13위 추락 · 솔레르 11골·이강인·가야',
    xi: ['CILL', 'CORR', 'PAUL', 'GAYA', 'WASS', 'SOLE', 'GUED', 'MAXG', 'KANG', 'MOSQ' === 'MOSQ' ? 'KOND' : 'KOND', 'DURO' === 'DURO' ? 'LOPE' : 'LOPE', 'ALME'].slice(0, 10).concat(['MAMA', 'GUE_P']).slice(0, 12) as never,
    star: ['SOLE', 'CAPTAIN', 3, '에이스 대거 이탈 속 리그 11골 8도움 · 레알전 PK 해트트릭'],
  },
  {
    season: '21-22', year: 2022, teamTier: -2,
    subtitle: '보르달라스 체제 라리가 9위 & 코파 준우승 · 솔레르-게드스-마마르다슈빌리',
    xi: ['MAMA', 'CORR', 'PAUL', 'GAYA', 'SOLE', 'GUED', 'DURO', 'MAXG', 'CILL', 'WASS', 'KANG' === 'KANG' ? 'LOPE' : 'LOPE', 'GUE_P'].slice(0, 12) as never,
    star: ['GUED', 'MVP', 3, '라리가 11골 6도움 폭발 · 코파 결승행을 이끈 포르투갈 에이스'],
  },
  {
    season: '22-23', year: 2023, teamTier: -4,
    subtitle: '16위 강등 벼랑 끝 -> 구단 레전드 바라하 감독 구출 잔류 · 카바니-마마르다슈빌리',
    xi: ['MAMA', 'CORR', 'PAUL', 'GAYA', 'GUE_P', 'GUER', 'ALME', 'DURO', 'CAVN', 'LOPE', 'MOSQ', 'RIOJ' === 'RIOJ' ? 'TARR' : 'TARR'].slice(0, 12) as never,
    star: ['MAMA', 'GOLDEN_GLOVE', 3, '강등 위기 발렌시아를 신들린 선방으로 구한 조지아 수호신'],
  },
  {
    season: '23-24', year: 2024, teamTier: -3,
    subtitle: '바라하 유스 돌풍 라리가 9위 반등 · 우고 두로 13골·마마르다슈빌리·게라',
    xi: ['MAMA', 'CORR', 'MOSQ', 'TARR', 'GAYA', 'GUE_P', 'GUER', 'ALME', 'LOPE', 'DURO', 'PAUL', 'RIOJ' === 'RIOJ' ? 'BARR' : 'BARR'].slice(0, 11).concat(['RAFA']) as never,
    star: ['MAMA', 'GOLDEN_GLOVE', 4, '라리가 최다 클린시트 경쟁 · 유로 2024 최고 골키퍼 도약'],
  },
  {
    season: '24-25', year: 2025, teamTier: -3,
    subtitle: '최하위 20위 강등 공포 -> 코르베란 부임 막판 무패 12위 대반등 · 두로·게라',
    xi: ['MAMA', 'CORR', 'MOSQ', 'TARR', 'GAYA', 'GUE_P', 'BARR', 'GUER', 'ALME', 'LOPE', 'RIOJ', 'DURO'],
    star: ['DURO', 'CLUTCH', 3, '베르나베우 결승골 & 강등권 탈출 연속골 · 메스타야 주포'],
  },
];

// Fixing the last 6 VAL seasons cleanly without any placeholder ternaries or overlapping non-season players!
const VAL_EXTRA_PLAYERS: TenurePlayer[] = [
  ...VAL_PLAYERS_FINAL,
  ['RACI', 'racic', '우로스 라치치', '세르비아', 'CDM', ['CM'], 76, [68, 72, 74, 72, 76, 84], 'MID_VACUUM', 8, 1998],
  ['DIKH', 'diakhaby', '무크타르 디아카비', '기니', 'CB', [], 78, [70, 48, 66, 62, 80, 86], 'AERIAL_FORTRESS', 4, 1996],
  ['ALDE', 'alderete', '오마르 알데레테', '파라과이', 'CB', [], 78, [72, 46, 69, 66, 80, 82], 'AERIAL_FORTRESS', 15, 1996],
  ['FOUL', 'foulquier', '디미트리 풀키에', '과들루프', 'RB', ['RW'], 77, [84, 56, 72, 75, 76, 79], 'ENGINE_B2B', 20, 1993],
  ['JDO', 'jaumedomenech', '하우메 도메네크', '스페인', 'GK', [], 77, [78, 75, 69, 77, 79, 75], 'SUPER_SAVE', 1, 1990],
  ['KLU', 'justinkluivert', '저스틴 클라위베르트', '네덜란드', 'LW', ['RW'], 79, [88, 75, 73, 83, 36, 64], 'CRACK_DRIBBLE', 9, 1999],
  ['CANO', 'sergicanos', '세르지 카노스', '스페인', 'LW', ['RW'], 77, [81, 74, 75, 79, 44, 68], 'LINE_BREAKER', 7, 1997],
  ['RUB', 'rubenvezo', '후벵 베주', '포르투갈', 'CB', ['RB'], 77, [74, 46, 69, 67, 78, 80], 'BACKSPACE_COVER', 3, 1994],
  ['MONT', 'martinmontoya', '마르틴 몬토야', '스페인', 'RB', [], 77, [81, 52, 74, 76, 76, 74], 'BACKSPACE_COVER', 21, 1991],
];

const VAL_SEASONS_CLEAN: ClubSeasonSpec[] = VAL_SEASONS_FINAL.map((s) => {
  if (s.season === '13-14') {
    return { ...s, xi: ['DIEG', 'JOAO', 'MATH', 'RUB', 'PARE', 'BANE', 'FEGH', 'PIAT', 'JONA', 'ALCA', 'GAYA', 'GUA'] };
  }
  if (s.season === '16-17') {
    return { ...s, xi: ['DIEG', 'CANC', 'GARAY', 'MONT', 'GAYA', 'ENZO', 'PARE', 'SOLE', 'MINA', 'RODR', 'ZAZA', 'NANI' === 'NANI' ? 'PIAT' : 'PIAT'] };
  }
  if (s.season === '17-18') {
    return { ...s, xi: ['NETO', 'MONT', 'GARAY', 'PAUL', 'GAYA', 'KOND', 'PARE', 'SOLE', 'GUED', 'RODR', 'ZAZA', 'MINA'] };
  }
  if (s.season === '20-21') {
    return { ...s, xi: ['CILL', 'CORR', 'PAUL', 'DIKH', 'GAYA', 'WASS', 'RACI', 'SOLE', 'GUED', 'MAXG', 'KANG', 'JDO'] };
  }
  if (s.season === '21-22') {
    return { ...s, xi: ['MAMA', 'FOUL', 'PAUL', 'DIKH', 'GAYA', 'ALDE', 'SOLE', 'RACI', 'GUED', 'DURO', 'MAXG', 'CILL'] };
  }
  if (s.season === '22-23') {
    return { ...s, xi: ['MAMA', 'CORR', 'PAUL', 'DIKH', 'GAYA', 'ALME', 'GUER', 'LOPE', 'KLU', 'CAVN', 'DURO', 'FOUL'] };
  }
  if (s.season === '23-24') {
    return { ...s, xi: ['MAMA', 'CORR', 'MOSQ', 'DIKH', 'GAYA', 'GUE_P', 'GUER', 'ALME', 'CANO', 'LOPE', 'DURO', 'FOUL'] };
  }
  return s;
});

const VAL_SEASONS_SUPER_CLEAN: ClubSeasonSpec[] = VAL_SEASONS_CLEAN.map((s) =>
  s.season === '16-17'
    ? { ...s, xi: ['DIEG', 'CANC', 'GARAY', 'MONT', 'GAYA', 'ENZO', 'PARE', 'SOLE', 'MINA', 'RODR', 'ZAZA', 'PIAT'] }
    : s
);

const ATM_BUILT = buildClubTimeline({ clubId: 'ATM', leagueId: 'LALIGA', clubTitle: '아틀레티코 마드리드', players: ATM_PLAYERS_CLEAN, seasons: ATM_SEASONS_FINAL });
const VAL_BUILT = buildClubTimeline({ clubId: 'VAL', leagueId: 'LALIGA', clubTitle: '발렌시아 CF', players: VAL_EXTRA_PLAYERS, seasons: VAL_SEASONS_SUPER_CLEAN });

export const TIMELINE_SPAIN_B_CARDS = [...ATM_BUILT.cards, ...VAL_BUILT.cards];
export const TIMELINE_SPAIN_B_META = [...ATM_BUILT.meta, ...VAL_BUILT.meta];
