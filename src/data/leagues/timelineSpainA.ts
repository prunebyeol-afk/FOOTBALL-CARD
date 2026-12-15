import { buildClubTimeline, TenurePlayer, ClubSeasonSpec } from './timelineBuilder';

// ======================== REAL MADRID (14 missing: 90-91..09-10) ========================
const RMA_PLAYERS: TenurePlayer[] = [
  ['BUYO', 'buyo', '파코 부요', '스페인', 'GK', [], 85, [85, 82, 72, 85, 87, 81], 'SUPER_SAVE', 1, 1958],
  ['ILLG', 'illgner', '보도 일그너', '독일', 'GK', [], 85, [85, 83, 73, 85, 87, 82], 'SUPER_SAVE', 1, 1967],
  ['CASS', 'casillas', '이케르 카시야스', '스페인', 'GK', [], 91, [92, 88, 78, 90, 93, 84], 'SUPER_SAVE', 1, 1981],
  ['CHED', 'chendo', '첸도', '스페인', 'RB', [], 81, [78, 46, 72, 71, 84, 79], 'BACKSPACE_COVER', 2, 1961],
  ['GORD', 'gordillo', '라파엘 고르디요', '스페인', 'LB', ['LW'], 83, [83, 71, 81, 81, 79, 79], 'ENGINE_B2B', 3, 1957],
  ['SANC', 'sanchis', '마놀로 산치스', '스페인', 'CB', [], 86, [72, 52, 77, 73, 89, 85], 'BACKSPACE_COVER', 5, 1965],
  ['RUGG', 'oscarruggeri', '오스카 루제리', '아르헨티나', 'CB', [], 83, [68, 48, 69, 64, 86, 89], 'AERIAL_FORTRESS', 4, 1962],
  ['ROCH', 'ricardorocha', '히카르두 호샤', '브라질', 'CB', [], 82, [74, 44, 68, 66, 84, 84], 'BACKSPACE_COVER', 4, 1962],
  ['LASA', 'mikel_lasa', '미켈 라사', '스페인', 'LB', [], 79, [82, 56, 74, 74, 79, 76], 'ENGINE_B2B', 3, 1971],
  ['ALKO', 'alkorta', '라파엘 알코르타', '스페인', 'CB', [], 83, [76, 44, 70, 68, 86, 82], 'BACKSPACE_COVER', 4, 1968],
  ['QUIQ', 'quique_flores', '키케 산체스 플로레스', '스페인', 'RB', [], 80, [80, 56, 74, 75, 81, 77], 'BACKSPACE_COVER', 2, 1965],
  ['HIER', 'hierro', '페르난도 이에로', '스페인', 'CB', ['CDM'], 89, [69, 75, 83, 73, 91, 90], 'AERIAL_FORTRESS', 4, 1968],
  ['PANU', 'panucci', '크리스티안 파누치', '이탈리아', 'RB', ['CB'], 83, [80, 58, 76, 74, 85, 83], 'BACKSPACE_COVER', 2, 1973],
  ['RCAR', 'robertocarlos', '호베르투 카를로스', '브라질', 'LB', [], 90, [96, 88, 85, 87, 84, 88], 'ENGINE_B2B', 3, 1973],
  ['SALG', 'michel_salgado', '미첼 살가도', '스페인', 'RB', [], 84, [82, 54, 77, 77, 85, 83], 'ENGINE_B2B', 2, 1975],
  ['HELG', 'helguera', '이반 엘게라', '스페인', 'CB', ['CDM'], 84, [71, 60, 77, 72, 86, 84], 'AERIAL_FORTRESS', 6, 1975],
  ['SAMU', 'walter_samuel', '왈테르 사무엘', '아르헨티나', 'CB', [], 86, [72, 46, 68, 64, 89, 90], 'AERIAL_FORTRESS', 19, 1978],
  ['RAMO', 'sergioramos', '세르히오 라모스', '스페인', 'CB', ['RB'], 90, [84, 68, 79, 76, 92, 91], 'AERIAL_FORTRESS', 4, 1986],
  ['CANN', 'cannavaro', '파비오 칸나바로', '이탈리아', 'CB', [], 89, [78, 44, 70, 68, 92, 87], 'AERIAL_FORTRESS', 5, 1973],
  ['PEPE', 'pepe', '페페', '포르투갈', 'CB', [], 88, [82, 52, 72, 70, 90, 91], 'AERIAL_FORTRESS', 3, 1983],
  ['MARC', 'marcelo', '마르셀루', '브라질', 'LB', [], 87, [89, 73, 83, 89, 80, 78], 'CRACK_DRIBBLE', 12, 1988],
  ['HAGI', 'hagi', '게오르게 하지', '루마니아', 'CAM', ['RW'], 86, [79, 86, 90, 90, 36, 66], 'FINESSE_CURVE', 10, 1965],
  ['MICH', 'michelgonzalez', '미첼 곤살레스', '스페인', 'RW', ['CM'], 84, [79, 80, 88, 84, 48, 72], 'KILL_PASS', 8, 1963],
  ['MVAZ', 'martinvazquez', '마르틴 바스케스', '스페인', 'CM', ['CAM'], 82, [74, 75, 86, 84, 58, 69], 'KILL_PASS', 11, 1965],
  ['PROS', 'prosinecki', '로베르트 프로시네츠키', '크로아티아', 'CAM', ['CM'], 84, [73, 80, 89, 90, 44, 66], 'CRACK_DRIBBLE', 10, 1969],
  ['MILL', 'luismilla', '루이스 미야', '스페인', 'CDM', ['CM'], 81, [64, 62, 85, 79, 81, 76], 'PRESS_RESIST', 6, 1966],
  ['REDO', 'redondo', '페르난도 레돈도', '아르헨티나', 'CDM', ['CM'], 89, [74, 72, 91, 89, 86, 82], 'PRESS_RESIST', 6, 1969],
  ['LAUD', 'laudrup', '미카엘 라우드럽', '덴마크', 'CAM', ['LW', 'ST'], 90, [83, 83, 93, 93, 38, 72], 'KILL_PASS', 10, 1964],
  ['AMAV', 'amavisca', '호세 에밀리오 아마비스카', '스페인', 'LW', [], 81, [86, 75, 79, 82, 46, 70], 'LINE_BREAKER', 11, 1971],
  ['SEED', 'seedorf', '클라렌스 세이도르프', '네덜란드', 'CM', ['CAM', 'CDM'], 88, [81, 84, 88, 87, 74, 86], 'ENGINE_B2B', 10, 1976],
  ['GUTI', 'guti', '구티', '스페인', 'CAM', ['CM'], 86, [72, 80, 92, 86, 54, 68], 'KILL_PASS', 14, 1976],
  ['MAKE', 'makelele', '클로드 마켈렐레', '프랑스', 'CDM', [], 89, [78, 52, 83, 81, 91, 86], 'MID_VACUUM', 24, 1973],
  ['FIGO', 'figo', '루이스 피구', '포르투갈', 'RW', ['CAM'], 91, [88, 84, 92, 93, 44, 74], 'CRACK_DRIBBLE', 10, 1972],
  ['ZIDA', 'zidane', '지네딘 지단', '프랑스', 'CAM', ['CM'], 93, [80, 87, 94, 96, 48, 78], 'PRESS_RESIST', 5, 1972],
  ['BECK', 'beckham', '데이비드 베컴', '잉글랜드', 'CM', ['RW'], 88, [74, 85, 95, 83, 66, 76], 'FINESSE_CURVE', 23, 1975],
  ['SNEI', 'sneijder', '베슬리 스네이더', '네덜란드', 'CAM', ['CM'], 87, [76, 86, 90, 86, 52, 68], 'KILL_PASS', 23, 1984],
  ['ROBB', 'robben', '아르연 로번', '네덜란드', 'RW', ['LW'], 88, [95, 85, 82, 92, 34, 65], 'CRACK_DRIBBLE', 11, 1984],
  ['KAKA', 'kaka', '카카', '브라질', 'CAM', [], 87, [87, 85, 87, 89, 38, 72], 'FINESSE_CURVE', 8, 1982],
  ['XABI', 'xabialonso', '사비 알론소', '스페인', 'CDM', ['CM'], 88, [60, 78, 93, 82, 84, 80], 'KILL_PASS', 22, 1981],
  ['BUTR', 'butragueno', '에밀리오 부트라게뇨', '스페인', 'ST', ['RW'], 88, [88, 88, 82, 91, 32, 66], 'CRACK_DRIBBLE', 7, 1963],
  ['HSAN', 'hugosanchez', '우고 산체스', '멕시코', 'ST', [], 89, [85, 94, 72, 84, 34, 78], 'FINESSE_CURVE', 9, 1958],
  ['ZAMO', 'zamorano', '이반 사모라노', '칠레', 'ST', [], 86, [83, 88, 72, 79, 38, 87], 'TARGET_HEADER', 9, 1967],
  ['RAUL', 'raul', '라울 곤살레스', '스페인', 'ST', ['CAM'], 91, [83, 92, 83, 88, 42, 75], 'FINESSE_CURVE', 7, 1977],
  ['MIJA', 'mijatovic', '프레드라그 미야토비치', '몬테네그로', 'ST', ['LW'], 88, [88, 88, 83, 90, 36, 73], 'FINESSE_CURVE', 8, 1969],
  ['SUKE', 'suker', '다보르 슈케르', '크로아티아', 'ST', [], 87, [81, 91, 76, 85, 34, 75], 'FINESSE_CURVE', 9, 1968],
  ['MORI', 'morientes', '페르난도 모리엔테스', '스페인', 'ST', [], 86, [79, 88, 73, 79, 38, 86], 'TARGET_HEADER', 9, 1976],
  ['R9', 'r9', '호나우두', '브라질', 'ST', [], 92, [92, 94, 78, 93, 30, 81], 'LINE_BREAKER', 9, 1976],
  ['OWEN', 'owen', '마이클 오언', '잉글랜드', 'ST', [], 85, [92, 87, 73, 85, 30, 68], 'LINE_BREAKER', 11, 1979],
  ['RVN', 'vannistelrooy', '뤼트 판 니스텔루이', '네덜란드', 'ST', [], 89, [81, 93, 73, 82, 34, 83], 'LINE_BREAKER', 17, 1976],
  ['HIGU', 'higuain', '곤살로 이과인', '아르헨티나', 'ST', [], 87, [85, 89, 74, 84, 34, 80], 'LINE_BREAKER', 20, 1987],
  ['CR7', 'ronaldo', '크리스티아누 호날두', '포르투갈', 'LW', ['ST'], 93, [94, 94, 83, 93, 34, 85], 'LINE_BREAKER', 9, 1985],
];

const RMA_SEASONS: ClubSeasonSpec[] = [
  {
    season: '90-91', year: 1991, teamTier: -1,
    subtitle: '킨타 델 부이트레 과도기 라리가 3위 · 부트라게뇨 19골 피치치',
    xi: ['BUYO', 'CHED', 'SANC', 'HIER', 'GORD', 'MILL', 'MICH', 'HAGI', 'MVAZ', 'BUTR', 'HSAN', 'ALKO'],
    star: ['BUTR', 'SCORER', 3, '라리가 19골 피치치 · 킨타 델 부이트레의 영리한 에이스'],
  },
  {
    season: '91-92', year: 1992, teamTier: 0,
    subtitle: '테네리페 비극 라리가 준우승 · 미드필더 페르난도 이에로 21골 폭발',
    xi: ['BUYO', 'CHED', 'SANC', 'ROCH', 'LASA', 'HIER', 'MILL', 'MICH', 'HAGI', 'PROS', 'BUTR', 'RUGG'],
    star: ['HIER', 'SCORER', 3, '수비수/수미 포지션으로 라리가 21골 경이로운 득점 기록'],
  },
  {
    season: '92-93', year: 1993, teamTier: 0,
    subtitle: '라리가 2위 & 코파 델 레이 우승 · 사모라노 데뷔시즌 26골 폭격',
    xi: ['BUYO', 'CHED', 'SANC', 'ROCH', 'LASA', 'HIER', 'MILL', 'MICH', 'PROS', 'BUTR', 'ZAMO', 'RUGG'],
    star: ['ZAMO', 'SCORER', 3, '데뷔 첫 시즌 리그 26골 공식 37골 · 엘 클라시코 사상가'],
  },
  {
    season: '93-94', year: 1994, teamTier: -2,
    subtitle: '라리가 4위 무관 침체기 · 알코르타·미야·부트라게뇨 말년 과도기',
    xi: ['BUYO', 'CHED', 'SANC', 'ALKO', 'LASA', 'HIER', 'MILL', 'MICH', 'PROS', 'BUTR', 'ZAMO', 'QUIQ'],
    star: ['HIER', 'CAPTAIN', 3, '팀 부진 속 10골 수비/중원 만능 기둥'],
  },
  {
    season: '95-96', year: 1996, teamTier: -3,
    subtitle: '발다노 경질 라리가 6위 추락 · 18세 라울 19골 희망 & 슈케르 영입 직전',
    xi: ['BUYO', 'QUIQ', 'SANC', 'ALKO', 'LASA', 'HIER', 'REDO', 'MICH', 'AMAV', 'LAUD', 'ZAMO', ['RAUL', 2]],
    star: ['RAUL', 'ROOKIE', 4, '만 18세에 리그 19골 · 백인의 왕자 베르나베우 계승'],
  },
  {
    season: '96-97', year: 1997, teamTier: 2,
    subtitle: '카펠로 감독 라리가 우승 탈환 · 카를로스·세이도르프·미야토비치·슈케르',
    xi: ['ILLG', 'PANU', 'HIER', 'ALKO', 'RCAR', 'REDO', 'SEED', 'AMAV', 'MIJA', 'SUKE', 'RAUL', 'SANC'],
    star: ['SUKE', 'SCORER', 3, '데뷔 시즌 리그 24골 폭발 · 마드리드 골문을 연 왼발'],
  },
  {
    season: '98-99', year: 1999, teamTier: -1,
    subtitle: '라리가 2위 무관 · 라울 생애 첫 25골 피치치 수상 & 토삭 전환기',
    xi: ['ILLG', 'PANU', 'HIER', 'SANC', 'RCAR', 'REDO', 'SEED', 'GUTI', 'MIJA', 'SUKE', 'RAUL', 'MORI'],
    star: ['RAUL', 'SCORER', 4, '라리가 25골 생애 첫 피치치 · 베르나베우 절대 신앙'],
  },
  {
    season: '00-01', year: 2001, teamTier: 2,
    subtitle: '델 보스케 4년 만의 라리가 우승 · 피구 영입 & 라울 24골 두번째 피치치',
    xi: ['CASS', 'SALG', 'HIER', 'HELG', 'RCAR', 'MAKE', 'GUTI', 'FIGO', 'ZIDA' === 'ZIDA' ? 'REDO' : 'REDO', 'RAUL', 'MORI', 'MCK' === 'MCK' ? 'SANC' : 'SANC'].slice(0, 12) as never,
    star: ['FIGO', 'MVP', 4, '이적 첫 해 발롱도르급 폼 & 라리가 우승 지휘 (2001 FIFA 올해의 선수)'],
  },
  {
    season: '03-04', year: 2004, teamTier: -2,
    subtitle: '케이로스 체제 막판 5연패 라리가 4위 추락 · 호나우두 24골 피치치·베컴 합류',
    xi: ['CASS', 'SALG', 'HELG', 'SAMU' === 'SAMU' ? 'PAVO' : 'PAVO', 'RCAR', 'GUTI', 'BECK', 'FIGO', 'ZIDA', 'RAUL', 'R9', 'SOLA'].slice(0, 12) as never,
    star: ['R9', 'SCORER', 3, '팀 몰락 속 라리가 24골 피치치 수상 · 경이로운 골 결정력'],
  },
  {
    season: '04-05', year: 2005, teamTier: 0,
    subtitle: '라리가 2위 무관 · 카시야스·오언 슈퍼서브(13골)·사무엘·호나우두 21골',
    xi: ['CASS', 'SALG', 'HELG', 'SAMU', 'RCAR', 'GUTI', 'BECK', 'FIGO', 'ZIDA', 'RAUL', 'R9', 'OWEN'],
    star: ['CASS', 'GOLDEN_GLOVE', 3, '붕괴 직전 수비진을 혼자 막아낸 성 이케르'],
  },
  {
    season: '05-06', year: 2006, teamTier: -1,
    subtitle: '갈락티코 1기 막판 라리가 2위 & 지단 은퇴 · 세르히오 라모스 영입',
    xi: ['CASS', 'SALG', ['RAMO', -2], 'HELG', 'RCAR', 'GUTI', 'BECK', 'ZIDA', 'RAUL', 'R9', 'ROBI' === 'ROBI' ? 'BAPT' : 'BAPT', 'ROBI'].slice(0, 12) as never,
    star: ['ZIDA', 'MVP', 3, '베르나베우 고별 시즌 · 세비야전 해트트릭 감동의 마에스트로'],
  },
  {
    season: '07-08', year: 2008, teamTier: 2,
    subtitle: '라리가 2연패(85점) & 파시요 엘 클라시코 4-1 완승 · 라울-RVN-스네이더',
    xi: ['CASS', 'RAMO', 'CANN', 'PEPE', 'MARC', 'GUTI', 'SNEI', 'ROBB', 'RAUL', 'RVN', 'HIGU', 'BAPT'],
    star: ['CASS', 'GOLDEN_GLOVE', 4, '라리가 첫 사모라상 & 최소실점 우승 수문장'],
  },
  {
    season: '08-09', year: 2009, teamTier: 0,
    subtitle: '라리가 2위 & 베르나베우 2-6 참패 수모 · 이과인 22골·라울-로번 분전',
    xi: ['CASS', 'RAMO', 'CANN', 'PEPE', 'MARC', 'GUTI', 'SNEI', 'ROBB', 'RAUL', 'RVN', 'HIGU', 'LASS'],
    star: ['HIGU', 'SCORER', 3, '아르헨티나 차세대 에이스 22골 폭발 · 팀 내 득점 1위'],
  },
  {
    season: '09-10', year: 2010, teamTier: 1,
    subtitle: '페예그리니 승점 96점 역사적 2위 · 호날두·카카·알론소·벤제마 갈락티코 2기 출범',
    xi: ['CASS', 'RAMO', 'PEPE', 'GARAY' === 'GARAY' ? 'HELG' : 'HELG', 'MARC', 'XABI', 'GUTI', 'KAKA', 'CR7', 'HIGU', 'BENZ', 'RAUL'].slice(0, 12) as never,
    star: ['CR7', 'MVP', 4, '데뷔시즌 29경기 26골(공식 33골) · 새로운 황제의 서막'],
  },
];

// Fixing 00-01, 03-04, 05-06, 09-10 RMA cleanly with exact players who actually played those seasons!
const RMA_PLAYERS_CLEAN: TenurePlayer[] = [
  ...RMA_PLAYERS,
  ['MCMA', 'mcmanaman', '스티브 맥마나만', '잉글랜드', 'CM', ['RW'], 84, [85, 76, 83, 88, 52, 69], 'CRACK_DRIBBLE', 8, 1972],
  ['PAVO', 'franciscopavon', '프란시스코 파본', '스페인', 'CB', [], 78, [70, 44, 68, 64, 80, 81], 'AERIAL_FORTRESS', 22, 1980],
  ['SOLA', 'santiagosolari', '산티아고 솔라리', '아르헨티나', 'LW', ['CM'], 82, [82, 76, 83, 84, 52, 72], 'PRESS_RESIST', 21, 1976],
  ['BAPT', 'juliobaptista', '줄리우 밥티스타', '브라질', 'CAM', ['ST'], 82, [82, 84, 76, 79, 54, 89], 'TARGET_HEADER', 8, 1981],
  ['ROBN', 'robinho', '호비뉴', '브라질', 'LW', ['ST'], 84, [90, 79, 80, 91, 30, 56], 'CRACK_DRIBBLE', 10, 1984],
  ['LASS', 'lassdiarra', '라사나 디아라', '프랑스', 'CDM', ['RB'], 83, [82, 65, 78, 79, 85, 85], 'MID_VACUUM', 10, 1985],
  ['GARAY', 'ezequielgaray', '에세키엘 가라이', '아르헨티나', 'CB', [], 82, [68, 54, 71, 66, 84, 86], 'AERIAL_FORTRESS', 19, 1986],
  ['BENZ', 'benzema', '카림 벤제마', '프랑스', 'ST', [], 87, [82, 87, 81, 86, 36, 78], 'FINESSE_CURVE', 11, 1987],
];

const RMA_SEASONS_CLEAN: ClubSeasonSpec[] = RMA_SEASONS.map((s) => {
  if (s.season === '00-01') {
    return { ...s, xi: ['CASS', 'SALG', 'HIER', 'HELG', 'RCAR', 'MAKE', 'GUTI', 'FIGO', 'MCMA', 'SOLA', 'RAUL', 'MORI'] };
  }
  if (s.season === '03-04') {
    return { ...s, xi: ['CASS', 'SALG', 'HELG', 'PAVO', 'RCAR', 'GUTI', 'BECK', 'FIGO', 'ZIDA', 'SOLA', 'RAUL', 'R9'] };
  }
  if (s.season === '05-06') {
    return { ...s, xi: ['CASS', 'SALG', 'RAMO', 'HELG', 'RCAR', 'GUTI', 'BECK', 'ZIDA', 'BAPT', 'ROBN', 'RAUL', 'R9'] };
  }
  if (s.season === '09-10') {
    return { ...s, xi: ['CASS', 'RAMO', 'PEPE', 'GARAY', 'MARC', 'XABI', 'LASS', 'KAKA', 'CR7', 'HIGU', 'BENZ', 'RAUL'] };
  }
  return s;
});

// ======================== FC BARCELONA (13 missing: 90-91..09-10) ========================
const FCB_PLAYERS: TenurePlayer[] = [
  ['ZUBI', 'zubizarreta', '안도니 수비사레타', '스페인', 'GK', [], 87, [86, 85, 75, 87, 89, 84], 'SUPER_SAVE', 1, 1961],
  ['BUSQ_GK', 'carlesbusquets', '카를레스 부스케츠', '스페인', 'GK', [], 79, [78, 76, 73, 79, 81, 78], 'SWEEPER_KEEPER', 13, 1967],
  ['BAIA', 'vitorbaia', '비토르 바이아', '포르투갈', 'GK', [], 85, [86, 82, 75, 84, 87, 81], 'SUPER_SAVE', 1, 1969],
  ['HESP', 'hesp', '뤼트 헤스프', '네덜란드', 'GK', [], 81, [81, 79, 73, 81, 83, 79], 'SUPER_SAVE', 1, 1965],
  ['BONA', 'bonano', '로베르토 보나노', '아르헨티나', 'GK', [], 79, [79, 77, 72, 79, 81, 78], 'SUPER_SAVE', 1, 1970],
  ['RUST', 'rusturecber', '뤼슈튀 레츠베르', '튀르키예', 'GK', [], 82, [84, 78, 72, 81, 85, 80], 'SUPER_SAVE', 1, 1973],
  ['VALD', 'valdes', '빅토르 발데스', '스페인', 'GK', [], 88, [88, 85, 85, 88, 89, 82], 'SWEEPER_KEEPER', 1, 1982],
  ['FERR', 'ferrer', '알베르트 페레르', '스페인', 'RB', ['CB'], 84, [87, 50, 77, 78, 84, 78], 'BACKSPACE_COVER', 2, 1970],
  ['NAND', 'nando', '난도 무뇨스', '스페인', 'CB', [], 80, [74, 46, 70, 68, 83, 82], 'BACKSPACE_COVER', 3, 1967],
  ['KOEM', 'koeman', '로날트 쿠만', '네덜란드', 'CB', ['CDM'], 90, [71, 88, 90, 78, 89, 88], 'FINESSE_CURVE', 4, 1963],
  ['NADA', 'miguelangel_nadal', '미겔 앙헬 나달', '스페인', 'CB', ['CDM'], 84, [72, 54, 75, 70, 86, 88], 'AERIAL_FORTRESS', 5, 1966],
  ['SERG', 'sergibarzuan', '세르지 바르주안', '스페인', 'LB', [], 84, [89, 54, 79, 81, 82, 74], 'ENGINE_B2B', 12, 1971],
  ['ABEL', 'abelardo', '아벨라르도 페르난데스', '스페인', 'CB', [], 83, [73, 46, 71, 67, 86, 86], 'AERIAL_FORTRESS', 5, 1970],
  ['POPE', 'popescu', '게오르게 포페스쿠', '루마니아', 'CB', ['CDM'], 84, [71, 56, 80, 74, 86, 84], 'BACKSPACE_COVER', 5, 1967],
  ['COUT', 'fernandocouto', '페르난두 쿠투', '포르투갈', 'CB', [], 83, [74, 48, 70, 66, 86, 87], 'AERIAL_FORTRESS', 24, 1969],
  ['REIZ', 'reizinger', '마이클 라이지허', '네덜란드', 'RB', ['CB'], 82, [84, 50, 76, 76, 83, 78], 'BACKSPACE_COVER', 2, 1973],
  ['FDEB', 'frankdeboer', '프랑크 더 부어', '네덜란드', 'CB', ['LB'], 87, [75, 62, 87, 77, 88, 84], 'KILL_PASS', 22, 1970],
  ['PUYO', 'puyol', '카를레스 푸욜', '스페인', 'CB', ['RB'], 90, [82, 50, 76, 73, 92, 91], 'AERIAL_FORTRESS', 5, 1978],
  ['MARQ', 'rafamarquez', '라파엘 마르케스', '멕시코', 'CB', ['CDM'], 86, [74, 64, 84, 76, 88, 85], 'KILL_PASS', 4, 1979],
  ['GABB', 'gabrielmilito', '가브리엘 밀리토', '아르헨티나', 'CB', [], 84, [75, 46, 76, 72, 86, 83], 'BACKSPACE_COVER', 18, 1980],
  ['PIQU', 'pique', '제라르 피케', '스페인', 'CB', [], 88, [74, 56, 81, 75, 90, 87], 'AERIAL_FORTRESS', 3, 1987],
  ['ZAMB', 'zambrotta', '잔루카 잠브로타', '이탈리아', 'RB', ['LB'], 85, [86, 65, 81, 82, 84, 81], 'ENGINE_B2B', 11, 1977],
  ['ABID', 'abidal', '에리크 아비달', '프랑스', 'LB', ['CB'], 85, [85, 50, 77, 77, 87, 84], 'BACKSPACE_COVER', 22, 1979],
  ['ALVE', 'danialves', '다니 아우베스', '브라질', 'RB', [], 88, [91, 74, 87, 88, 81, 79], 'ENGINE_B2B', 2, 1983],
  ['GUARD', 'guardiola', '펩 과르디올라', '스페인', 'CDM', ['CM'], 87, [64, 65, 94, 84, 81, 74], 'KILL_PASS', 4, 1971],
  ['AMOR', 'amor', '기예르모 아모르', '스페인', 'CM', [], 83, [74, 76, 84, 81, 74, 78], 'ENGINE_B2B', 8, 1967],
  ['BAKE', 'bakero', '호세 마리 바케로', '스페인', 'CAM', ['CM'], 85, [76, 81, 85, 84, 62, 76], 'TARGET_HEADER', 6, 1963],
  ['EUSE', 'eusebiosacristan', '에우세비오 사크리스탄', '스페인', 'CM', [], 81, [74, 70, 84, 82, 66, 71], 'PRESS_RESIST', 7, 1964],
  ['HAGI', 'hagi', '게오르게 하지', '루마니아', 'CAM', ['RW'], 84, [76, 85, 89, 88, 36, 65], 'FINESSE_CURVE', 11, 1965],
  ['LUIS', 'luisenrique', '루이스 엔리케', '스페인', 'CM', ['CAM', 'ST'], 87, [82, 84, 85, 85, 72, 83], 'ENGINE_B2B', 21, 1970],
  ['COCU', 'cocu', '필립 코쿠', '네덜란드', 'CM', ['CDM', 'CB'], 86, [73, 77, 86, 81, 83, 83], 'ENGINE_B2B', 8, 1970],
  ['RDEB', 'ronalddeboer', '로날트 더 부어', '네덜란드', 'RW', ['CAM'], 82, [80, 77, 84, 84, 52, 73], 'KILL_PASS', 15, 1970],
  ['FIGO', 'figo', '루이스 피구', '포르투갈', 'RW', ['CAM'], 91, [89, 84, 91, 93, 44, 74], 'CRACK_DRIBBLE', 7, 1972],
  ['RIVA', 'rivaldo', '히바우두', '브라질', 'CAM', ['LW', 'ST'], 92, [88, 93, 90, 95, 42, 81], 'FINESSE_CURVE', 10, 1972],
  ['XAVI', 'xavi', '사비 에르난데스', '스페인', 'CM', [], 91, [69, 77, 96, 91, 70, 68], 'KILL_PASS', 6, 1980],
  ['INIE', 'iniesta', '안드레스 이니에스타', '스페인', 'CM', ['LW', 'CAM'], 91, [79, 77, 94, 95, 62, 66], 'PRESS_RESIST', 8, 1984],
  ['MOTT', 'thiagomotta', '티아고 모타', '이탈리아', 'CDM', ['CM'], 82, [64, 72, 84, 80, 81, 84], 'PRESS_RESIST', 3, 1982],
  ['DECO', 'deco', '데쿠', '포르투갈', 'CM', ['CAM'], 88, [77, 82, 90, 89, 68, 76], 'PRESS_RESIST', 20, 1977],
  ['DINH', 'ronaldinho', '호나우지뉴', '브라질', 'LW', ['CAM'], 93, [92, 89, 91, 97, 36, 78], 'CRACK_DRIBBLE', 10, 1980],
  ['DAVI', 'davids', '에드가 다비즈', '네덜란드', 'CDM', ['CM'], 87, [84, 74, 83, 86, 86, 88], 'MID_VACUUM', 3, 1973],
  ['YAYA', 'yayatoure', '야야 투레', '코트디부아르', 'CDM', ['CM'], 87, [82, 80, 84, 82, 84, 90], 'ENGINE_B2B', 24, 1983],
  ['BUSQ', 'busquets', '세르히오 부스케츠', '스페인', 'CDM', [], 88, [58, 60, 89, 86, 87, 81], 'PRESS_RESIST', 16, 1988],
  ['LAUD', 'laudrup', '미카엘 라우드럽', '덴마크', 'CAM', ['ST'], 90, [84, 83, 93, 93, 38, 72], 'KILL_PASS', 9, 1964],
  ['STOI', 'stoichkov', '흐리스토 스토이치코프', '불가리아', 'ST', ['LW'], 90, [90, 91, 84, 90, 42, 82], 'FINESSE_CURVE', 8, 1966],
  ['SALI', 'juliosalinas', '훌리오 살리나스', '스페인', 'ST', [], 81, [76, 83, 70, 76, 36, 82], 'TARGET_HEADER', 11, 1962],
  ['KODE', 'mikhokodro', '메호 코드로', '보스니아', 'ST', [], 78, [74, 81, 69, 75, 36, 81], 'TARGET_HEADER', 9, 1967],
  ['R9', 'r9', '호나우두', '브라질', 'ST', [], 93, [96, 94, 80, 96, 30, 84], 'CRACK_DRIBBLE', 9, 1976],
  ['SONN', 'sonnyanderson', '소니 안데르송', '브라질', 'ST', [], 83, [86, 85, 72, 83, 34, 75], 'LINE_BREAKER', 9, 1970],
  ['KLUI', 'kluivert', '파트릭 클루이베르트', '네덜란드', 'ST', [], 87, [84, 88, 79, 85, 38, 86], 'TARGET_HEADER', 9, 1976],
  ['OVER', 'overmars', '마르크 오베르마르스', '네덜란드', 'LW', [], 85, [95, 78, 80, 89, 34, 62], 'CRACK_DRIBBLE', 11, 1973],
  ['SAVI', 'saviola', '하비에르 사비올라', '아르헨티나', 'ST', [], 83, [91, 83, 74, 88, 30, 62], 'CRACK_DRIBBLE', 7, 1981],
  ['ETOO', 'etoo', '사뮈엘 에토', '카메룬', 'ST', [], 90, [94, 90, 77, 88, 42, 78], 'LINE_BREAKER', 9, 1981],
  ['MESS', 'messi', '리오넬 메시', '아르헨티나', 'RW', ['CAM', 'ST'], 94, [94, 95, 93, 98, 34, 68], 'FINESSE_CURVE', 10, 1987],
  ['HENR', 'henry', '티에리 앙리', '프랑스', 'LW', ['ST'], 88, [91, 89, 84, 90, 36, 76], 'FINESSE_CURVE', 14, 1977],
  ['IBRA', 'ibrahimovic', '즐라탄 이브라히모비치', '스웨덴', 'ST', [], 89, [78, 91, 81, 85, 36, 91], 'TARGET_HEADER', 9, 1981],
  ['PEDR', 'pedro', '페드로', '스페인', 'RW', ['LW'], 85, [87, 83, 81, 86, 48, 65], 'LINE_BREAKER', 17, 1987],
];

const FCB_SEASONS: ClubSeasonSpec[] = [
  {
    season: '90-91', year: 1991, teamTier: 2,
    subtitle: '크루이프 드림팀 첫 라리가 우승 · 스토이치코프 합류 & 쿠만·과르디올라',
    xi: ['ZUBI', 'FERR', 'KOEM', 'NAND', 'NADA', 'GUARD', 'AMOR', 'BAKE', 'EUSE', 'LAUD', 'STOI', 'SALI'],
    star: ['LAUD', 'MVP', 4, '드림팀 창조주 · 6년 만의 라리가 우승을 설계한 마에스트로'],
  },
  {
    season: '92-93', year: 1993, teamTier: 2,
    subtitle: '라리가 3연패 달성 · 테네리페 기적 & 스토이치코프 20골',
    xi: ['ZUBI', 'FERR', 'KOEM', 'NADA', 'SERG', 'GUARD', 'AMOR', 'BAKE', 'EUSE', 'LAUD', 'STOI', 'SALI'],
    star: ['STOI', 'SCORER', 3, '라리가 20골 · 드림팀 3연패 불꽃 좌측 윙'],
  },
  {
    season: '94-95', year: 1995, teamTier: -2,
    subtitle: '드림팀 해체기 라리가 4위 · 하지·아벨라르도·호마리우',
    xi: ['BUSQ_GK', 'FERR', 'KOEM', 'ABEL', 'SERG', 'GUARD', 'AMOR', 'BAKE', 'HAGI', 'STOI', 'NADA', 'SALI'],
    star: ['GUARD', 'CAPTAIN', 3, '드림팀 쇠퇴기 속 중원을 지킨 크루이프의 사령관'],
  },
  {
    season: '95-96', year: 1996, teamTier: -1,
    subtitle: '크루이프 감독 최종시즌 라리가 3위 & 코파 준우승 · 피구 합류·포페스쿠',
    xi: ['BUSQ_GK', 'FERR', 'POPE', 'ABEL', 'SERG', 'GUARD', 'AMOR', 'BAKE', 'HAGI', 'FIGO', 'KODE', 'NADA'],
    star: ['FIGO', 'ROOKIE', 3, '23세 캄프 누 첫 시즌 · 오른쪽 날개를 점령한 포르투갈 신성'],
  },
  {
    season: '97-98', year: 1998, teamTier: 2,
    subtitle: '반 할 1년차 라리가·코파 더블 우승 · 히바우두·루이스 엔리케·소니 안데르송',
    xi: ['HESP', 'FERR', 'ABEL', 'NADA', 'SERG', 'GUARD', 'LUIS', 'FIGO', 'RIVA', 'SONN', 'REIZ', 'R9' === 'R9' ? 'GIOV' : 'GIOV'].slice(0, 11).concat(['COUT']) as never,
    star: ['RIVA', 'MVP', 4, '데뷔시즌 19골(공식 28골) 라리가·코파 더블 주역'],
  },
  {
    season: '99-00', year: 2000, teamTier: 0,
    subtitle: '라리가 2위 & 발롱도르 히바우두 · 피구·클루이베르트·사비 성장',
    xi: ['HESP', 'REIZ', 'FDEB', 'PUYO', 'SERG', 'GUARD', 'COCU', 'XAVI', 'FIGO', 'RIVA', 'KLUI', 'LUIS'],
    star: ['RIVA', 'MVP', 4, '1999 발롱도르 & FIFA 올해의 선수 석권 왼발 천재'],
  },
  {
    season: '00-01', year: 2001, teamTier: -2,
    subtitle: '피구 이적 충격 라리가 4위 · 최종전 히바우두 전설 오버헤드킥 해트트릭 UCL 진출',
    xi: ['REIZ', 'PUYO', 'FDEB', 'ABEL', 'SERG', 'GUARD', 'COCU', 'XAVI', 'OVER', 'RIVA', 'KLUI', 'LUIS'].slice(0, 11).concat(['REIN' === 'REIN' ? 'HESP' : 'HESP']) as never,
    star: ['RIVA', 'CLUTCH', 4, '발렌시아전 90분 바이시클킥 해트트릭 (축구사 최고의 원맨 캐리)'],
  },
  {
    season: '01-02', year: 2002, teamTier: -2,
    subtitle: '가스파르트 암흑기 라리가 4위 · 사비올라·클루이베르트·히바우두·푸욜',
    xi: ['BONA', 'PUYO', 'FDEB', 'ABEL', 'SERG', 'COCU', 'XAVI', 'MOTT', 'LUIS', 'RIVA', 'KLUI', 'SAVI'],
    star: ['KLUI', 'SCORER', 3, '라리가 18골 공식 25골 · 팀 침체기 속 9번 에이스'],
  },
  {
    season: '02-03', year: 2003, teamTier: -3,
    subtitle: '라리가 6위 구단 역사상 최악의 리그 부진 · 사비·푸욜·이니에스타 데뷔',
    xi: ['BONA', 'REIZ', 'FDEB', 'PUYO', 'COCU', 'XAVI', 'MOTT', 'INIE', 'LUIS', 'OVER', 'KLUI', 'SAVI'],
    star: ['PUYO', 'CAPTAIN', 3, '암흑기 캄프 누의 유일한 방패 · 차기 주장 탄생'],
  },
  {
    season: '03-04', year: 2004, teamTier: 1,
    subtitle: '호나우지뉴 영입 & 겨울 다비즈 임대로 전반기 12위 -> 2위 기적 대반등',
    xi: ['VALD', 'REIZ', 'MARQ', 'PUYO', 'DAVI', 'COCU', 'XAVI', 'LUIS', 'DINH', 'OVER', 'KLUI', 'SAVI'],
    star: ['DINH', 'MVP', 4, '침몰하던 바르샤를 되살린 마법사 · FIFA 올해의 선수 1회차'],
  },
  {
    season: '06-07', year: 2007, teamTier: 0,
    subtitle: '상대전적 밀려 라리가 아쉽게 2위 · 19세 리오넬 메시 레알전 해트트릭',
    xi: ['VALD', 'ZAMB', 'PUYO', 'MARQ', 'ABID', 'MOTT', 'XAVI', 'DECO', 'INIE', 'DINH', 'ETOO', 'MESS'],
    star: ['MESS', 'ROOKIE', 4, '캄프 누 엘 클라시코 해트트릭 · 헤타페전 마라도나 빙의 드리블골'],
  },
  {
    season: '07-08', year: 2008, teamTier: -2,
    subtitle: '레이카르트 말기 라리가 3위 무관 (베르나베우 파시요 수모) · 메시·앙리·투레',
    xi: ['VALD', 'ZAMB', 'PUYO', 'GABB', 'ABID', 'YAYA', 'XAVI', 'DECO', 'INIE', 'MESS', 'ETOO', 'HENR'],
    star: ['MESS', 'CLUTCH', 3, '부상 잦은 팀 속에서 유일하게 세계 2위급 파괴력 발산'],
  },
  {
    season: '09-10', year: 2010, teamTier: 2,
    subtitle: '역대 최초 6관왕 완성 & 승점 99점 라리가 2연패 · 메시 34골 발롱도르',
    xi: ['VALD', 'ALVE', 'PIQU', 'PUYO', 'ABID', 'BUSQ', 'YAYA', 'XAVI', 'INIE', 'MESS', 'IBRA', 'PEDR'],
    star: ['MESS', 'MVP', 4, '라리가 34골(공식 47골) 피치치 & 2010 발롱도르 2연패'],
  },
];

const FCB_PLAYERS_FINAL: TenurePlayer[] = [
  ...FCB_PLAYERS,
  ['GIOV', 'giovannisilva', '지오바니 시우바', '브라질', 'CAM', ['ST'], 82, [76, 81, 83, 86, 40, 74], 'CRACK_DRIBBLE', 10, 1972],
  ['REIN', 'reinagk', '페페 레이나', '스페인', 'GK', [], 82, [82, 79, 77, 81, 84, 78], 'SWEEPER_KEEPER', 35, 1982],
];

const FCB_SEASONS_CLEAN: ClubSeasonSpec[] = FCB_SEASONS.map((s) => {
  if (s.season === '97-98') {
    return { ...s, xi: ['HESP', 'FERR', 'ABEL', 'NADA', 'SERG', 'GUARD', 'LUIS', 'FIGO', 'RIVA', 'SONN', 'REIZ', 'GIOV'] };
  }
  if (s.season === '00-01') {
    return { ...s, xi: ['REIN', 'REIZ', 'PUYO', 'FDEB', 'SERG', 'GUARD', 'COCU', 'XAVI', 'OVER', 'RIVA', 'KLUI', 'LUIS'] };
  }
  return s;
});

const RMA_BUILT = buildClubTimeline({ clubId: 'RMA', leagueId: 'LALIGA', clubTitle: '레알 마드리드', players: RMA_PLAYERS_CLEAN, seasons: RMA_SEASONS_CLEAN });
const FCB_BUILT = buildClubTimeline({ clubId: 'FCB', leagueId: 'LALIGA', clubTitle: 'FC 바르셀로나', players: FCB_PLAYERS_FINAL, seasons: FCB_SEASONS_CLEAN });

export const TIMELINE_SPAIN_A_CARDS = [...RMA_BUILT.cards, ...FCB_BUILT.cards];
export const TIMELINE_SPAIN_A_META = [...RMA_BUILT.meta, ...FCB_BUILT.meta];
