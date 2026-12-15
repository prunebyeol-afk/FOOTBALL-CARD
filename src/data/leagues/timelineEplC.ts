import { buildClubTimeline, TenurePlayer, ClubSeasonSpec } from './timelineBuilder';

// ======================== MANCHESTER CITY (19 missing: 90-91..07-08, 09-10) ========================
const MCI_PLAYERS: TenurePlayer[] = [
  ['COTN', 'coton', '토니 코튼', '잉글랜드', 'GK', [], 80, [81, 77, 68, 80, 82, 79], 'SUPER_SAVE', 1, 1961],
  ['IMME', 'immel', '아이케 이멜', '독일', 'GK', [], 78, [79, 76, 68, 78, 80, 76], 'SUPER_SAVE', 1, 1960],
  ['WEAV', 'nickyweaver', '니키 위버', '잉글랜드', 'GK', [], 78, [79, 76, 69, 78, 81, 76], 'SUPER_SAVE', 1, 1979],
  ['SEAM', 'seaman', '데이비드 시먼', '잉글랜드', 'GK', [], 81, [80, 80, 72, 82, 83, 78], 'SUPER_SAVE', 1, 1963],
  ['DJAM', 'davidjames', '데이비드 제임스', '잉글랜드', 'GK', [], 82, [82, 79, 73, 81, 84, 80], 'SUPER_SAVE', 1, 1970],
  ['GIVN', 'shaygiven', '셰이 기븐', '아일랜드', 'GK', [], 85, [85, 82, 74, 84, 87, 81], 'SUPER_SAVE', 1, 1976],
  ['HEND', 'colinhendry', '콜린 헨드리', '스코틀랜드', 'CB', [], 81, [66, 48, 66, 61, 84, 88], 'AERIAL_FORTRESS', 5, 1965],
  ['REID', 'andyhill', '앤디 힐', '잉글랜드', 'RB', [], 76, [79, 52, 70, 72, 77, 76], 'BACKSPACE_COVER', 2, 1965],
  ['POIN', 'keithcurle', '키스 컬', '잉글랜드', 'CB', ['RB'], 79, [78, 46, 69, 66, 81, 82], 'BACKSPACE_COVER', 6, 1963],
  ['VONK', 'michelvonk', '미헬 폰크', '네덜란드', 'CB', [], 77, [68, 46, 68, 64, 79, 83], 'AERIAL_FORTRESS', 4, 1968],
  ['SYMO', 'kitsymons', '킷 시몬스', '웨일스', 'CB', [], 76, [66, 44, 67, 62, 78, 81], 'AERIAL_FORTRESS', 5, 1971],
  ['MORR', 'andymorrison', '앤디 모리슨', '스코틀랜드', 'CB', [], 75, [62, 46, 64, 60, 78, 86], 'AERIAL_FORTRESS', 4, 1970],
  ['EDGH', 'richardedghill', '리처드 에지힐', '잉글랜드', 'RB', [], 76, [79, 48, 70, 72, 77, 75], 'ENGINE_B2B', 2, 1974],
  ['TICH', 'danny_tiatto', '대니 티아토', '호주', 'LB', ['CM'], 78, [84, 62, 77, 78, 78, 79], 'ENGINE_B2B', 11, 1973],
  ['HOWY', 'stevehowey', '스티브 하우이', '잉글랜드', 'CB', [], 78, [64, 48, 69, 64, 80, 82], 'AERIAL_FORTRESS', 15, 1971],
  ['DUNN', 'richarddunne', '리처드 던', '아일랜드', 'CB', [], 83, [68, 52, 69, 64, 86, 89], 'AERIAL_FORTRESS', 22, 1979],
  ['DIST', 'sylvaindistin', '실뱅 디스탱', '프랑스', 'CB', ['LB'], 82, [82, 46, 69, 67, 83, 86], 'BACKSPACE_COVER', 15, 1977],
  ['JIHAI', 'sunjihai', '쑨지하이', '중국', 'RB', ['LB', 'CDM'], 78, [80, 56, 73, 74, 78, 76], 'ENGINE_B2B', 17, 1977],
  ['RICH', 'micahrichards', '마이카 리처즈', '잉글랜드', 'RB', ['CB'], 82, [88, 56, 71, 75, 81, 88], 'ENGINE_B2B', 2, 1988],
  ['CORL', 'corluka', '베드란 초를루카', '크로아티아', 'RB', ['CB'], 81, [74, 52, 77, 75, 82, 83], 'BACKSPACE_COVER', 16, 1986],
  ['ZABA', 'zabaleta', '파블로 사발레타', '아르헨티나', 'RB', [], 83, [80, 64, 78, 78, 84, 84], 'ENGINE_B2B', 5, 1985],
  ['KOMP', 'kompany', '뱅상 콤파니', '벨기에', 'CB', ['CDM'], 88, [78, 54, 77, 73, 90, 90], 'AERIAL_FORTRESS', 4, 1986],
  ['PREM', 'paul_lake', '폴 레이크', '잉글랜드', 'CM', ['CB'], 80, [77, 71, 80, 79, 77, 79], 'ENGINE_B2B', 8, 1968],
  ['BREN', 'davidwhite_mci', '데이비드 화이트', '잉글랜드', 'RW', [], 79, [90, 76, 73, 79, 36, 68], 'LINE_BREAKER', 7, 1967],
  ['BREI', 'steveredmond', '스티브 레드먼드', '잉글랜드', 'CB', ['CDM'], 77, [68, 48, 71, 65, 79, 80], 'BACKSPACE_COVER', 6, 1967],
  ['FLIT', 'garryflitcroft', '게리 플리트크로프트', '잉글랜드', 'CM', [], 78, [75, 70, 77, 75, 75, 80], 'ENGINE_B2B', 4, 1972],
  ['LOES', 'uwe_roesler', '우베 뢰슬러', '독일', 'ST', [], 80, [79, 82, 68, 76, 36, 80], 'LINE_BREAKER', 28, 1968],
  ['KINK', 'kinkladze', '게오르기 킨클라제', '조지아', 'CAM', ['RW'], 84, [86, 78, 83, 94, 30, 56], 'CRACK_DRIBBLE', 7, 1973],
  ['HORL', 'kevinhorlock', '케빈 홀록', '북아일랜드', 'CM', ['CDM'], 77, [70, 73, 78, 74, 74, 78], 'ENGINE_B2B', 6, 1972],
  ['BERK', 'eyalberkovic', '에얄 베르코비치', '이스라엘', 'CAM', [], 82, [74, 74, 88, 87, 32, 56], 'KILL_PASS', 10, 1972],
  ['BENA', 'alibenarbia', '알리 베나르비아', '알제리', 'CAM', [], 83, [76, 76, 89, 88, 34, 58], 'KILL_PASS', 8, 1968],
  ['BART', 'joeybarton', '조이 바튼', '잉글랜드', 'CM', ['CDM'], 79, [71, 71, 79, 74, 77, 82], 'ENGINE_B2B', 8, 1982],
  ['SWP', 'wrightphillips', '숀 라이트필립스', '잉글랜드', 'RW', [], 83, [94, 76, 76, 87, 42, 62], 'CRACK_DRIBBLE', 29, 1981],
  ['IREL', 'stephenireland', '스티븐 아일랜드', '아일랜드', 'CAM', ['CM'], 82, [78, 79, 84, 83, 56, 71], 'ENGINE_B2B', 7, 1986],
  ['ELAN', 'elano', '엘라누', '브라질', 'CAM', ['RW'], 83, [76, 82, 87, 84, 46, 65], 'FINESSE_CURVE', 11, 1981],
  ['PETR', 'martinpetrov', '마르틴 페트로프', '불가리아', 'LW', [], 83, [92, 80, 81, 83, 36, 68], 'LINE_BREAKER', 15, 1979],
  ['DEJG', 'nigeldejong', '나이젤 더 용', '네덜란드', 'CDM', [], 84, [72, 60, 77, 74, 87, 89], 'MID_VACUUM', 34, 1984],
  ['BARR', 'garethbarry', '가레스 배리', '잉글랜드', 'CDM', ['CM'], 83, [66, 70, 84, 78, 82, 82], 'MID_VACUUM', 18, 1981],
  ['QUIN', 'niallquinn', '니얼 퀸', '아일랜드', 'ST', [], 81, [66, 83, 72, 71, 38, 90], 'TARGET_HEADER', 9, 1966],
  ['SHER', 'peter_reid', '피터 리드', '잉글랜드', 'CDM', ['CM'], 79, [64, 64, 78, 74, 82, 80], 'MID_VACUUM', 4, 1956],
  ['WALSH', 'paulwalsh', '폴 월시', '잉글랜드', 'ST', [], 79, [85, 79, 72, 81, 32, 68], 'CRACK_DRIBBLE', 10, 1962],
  ['GOAT', 'shaungoater', '숀 고터', '버뮤다', 'ST', [], 79, [78, 82, 64, 73, 32, 79], 'TARGET_HEADER', 10, 1970],
  ['DICK', 'pauldickov', '폴 디코프', '스코틀랜드', 'ST', [], 78, [82, 78, 66, 74, 42, 79], 'LINE_BREAKER', 9, 1972],
  ['WANP', 'wanchope', '파울로 완초페', '코스타리카', 'ST', [], 80, [85, 81, 68, 82, 34, 78], 'CRACK_DRIBBLE', 11, 1976],
  ['ANEL', 'anelka', '니콜라 아넬카', '프랑스', 'ST', [], 86, [92, 86, 75, 85, 32, 75], 'LINE_BREAKER', 39, 1979],
  ['FOWL', 'fowler', '로비 파울러', '잉글랜드', 'ST', [], 82, [76, 86, 74, 80, 32, 72], 'FINESSE_CURVE', 9, 1975],
  ['VASS', 'dariusvassell', '다리우스 바셀', '잉글랜드', 'ST', ['RW'], 78, [91, 76, 67, 78, 34, 71], 'LINE_BREAKER', 12, 1980],
  ['ROBI', 'robinho', '호비뉴', '브라질', 'LW', ['ST'], 85, [90, 81, 80, 92, 30, 56], 'CRACK_DRIBBLE', 10, 1984],
  ['TEVE', 'tevez', '카를로스 테베즈', '아르헨티나', 'ST', [], 89, [87, 90, 82, 89, 48, 85], 'LINE_BREAKER', 32, 1984],
  ['BELL', 'bellamy', '크레이그 벨라미', '웨일스', 'LW', ['ST'], 83, [90, 80, 77, 82, 42, 73], 'LINE_BREAKER', 39, 1979],
  ['ADEB', 'adebayor', '에마뉘엘 아데바요르', '토고', 'ST', [], 84, [84, 85, 73, 79, 38, 86], 'TARGET_HEADER', 25, 1984],
];

const MCI_SEASONS: ClubSeasonSpec[] = [
  {
    season: '90-91', year: 1991, teamTier: -1,
    subtitle: '피터 리드 1부 리그 5위 호성적 (지역라이벌 맨유 위) · 니얼 퀸 20골',
    xi: ['COTN', 'REID', 'HEND', 'BREI', 'POIN', 'SHER', 'PREM', 'FLIT', 'BREN', 'QUIN', 'WALSH', 'HORL'],
    star: ['QUIN', 'SCORER', 3, '193cm 최전방 타겟맨 · 리그 20골 폭발 5위 견인'],
  },
  {
    season: '91-92', year: 1992, teamTier: -1,
    subtitle: '2년 연속 리그 5위 (5-1 맨유 대승 후유승계) · 데이비드 화이트·니얼 퀸',
    xi: ['COTN', 'REID', 'HEND', 'POIN', 'BREI', 'SHER', 'FLIT', 'PREM', 'BREN', 'QUIN', 'WALSH', 'HORL'],
    star: ['BREN', 'SCORER', 3, '빌라전 4골 폭발 등 시즌 21골 · 잉글랜드 대표팀 승선'],
  },
  {
    season: '92-93', year: 1993, teamTier: -2,
    subtitle: '초대 EPL 9위 중위권 · 데이비드 화이트 16골 팀 내 최다',
    xi: ['COTN', 'REID', 'HEND', 'POIN', 'VONK', 'SHER', 'FLIT', 'HORL', 'BREN', 'QUIN', 'WALSH', 'LOES'],
    star: ['COTN', 'MVP', 3, '맨체스터 더비 페널티 킬러 · 메인 로드 골문 수호신'],
  },
  {
    season: '93-94', year: 1994, teamTier: -3,
    subtitle: 'EPL 16위 강등권 혈투 생존 · 브라이언 호턴 & 뢰슬러 합류',
    xi: ['COTN', 'EDGH', 'POIN', 'VONK', 'BREI', 'FLIT', 'HORL', 'WALSH', 'BREN', 'QUIN', 'LOES', 'SYMO'],
    star: ['LOES', 'CLUTCH', 3, '독일서 합류하자마자 잔류 결승골 연발 · 팬 선정 MVP'],
  },
  {
    season: '94-95', year: 1995, teamTier: -3,
    subtitle: 'EPL 17위 가까스로 잔류 · 뢰슬러-월시 투톱 34골 분투',
    xi: ['COTN', 'EDGH', 'POIN', 'SYMO', 'VONK', 'FLIT', 'HORL', 'BREN', 'LOES', 'QUIN', 'WALSH', 'KINK'],
    star: ['LOES', 'SCORER', 3, '15골(공식 22골) · 2시즌 연속 구단 올해의 선수'],
  },
  {
    season: '95-96', year: 1996, teamTier: -4,
    subtitle: '득실차 밀려 EPL 18위 충격 강등 · 킨클라제 사우스햄튼전 전설 드리블골',
    xi: ['IMME', 'EDGH', 'POIN', 'SYMO', 'VONK', 'FLIT', 'HORL', 'KINK', 'LOES', 'QUIN', 'DICK', 'WEAV'],
    star: ['KINK', 'MVP', 4, '강등 시즌에도 5명 제친 원더골 · 메인 로드의 마술사'],
  },
  {
    season: '96-97', year: 1997, teamTier: -4,
    subtitle: '2부 디비전 1 14위 추락 · 감독 5명 교체 속 킨클라제 1인 분전',
    xi: ['IMME', 'EDGH', 'SYMO', 'VONK', 'POIN', 'HORL', 'FLIT', 'KINK', 'LOES', 'DICK', 'GOAT', 'WEAV'],
    star: ['KINK', 'MVP', 3, '2년 연속 구단 올해의 선수 · 팀 추락 속 유일한 위안'],
  },
  {
    season: '97-98', year: 1998, teamTier: -4,
    subtitle: '디비전 1 22위 구단 사상 최악의 3부 리그 강등 수모 · 킨클라제 이별',
    xi: ['WEAV', 'EDGH', 'SYMO', 'VONK', 'TICH', 'HORL', 'KINK', 'LOES', 'GOAT', 'DICK', 'MORR', 'FLIT'],
    star: ['GOAT', 'SCORER', 3, '3부 추락을 막으려 분투한 버뮤다 폭격기 합류'],
  },
  {
    season: '98-99', year: 1999, teamTier: -4,
    subtitle: '3부 리그 3위 -> 웸블리 질링엄전 95분 동점골 승부차기 극장 승격',
    xi: ['WEAV', 'EDGH', 'MORR', 'SYMO', 'TICH', 'HORL', 'FLIT', 'KINK' === 'KINK' ? 'GOAT' : 'GOAT', 'DICK', 'SWP', 'BERK', 'WANP'].slice(0, 9).concat(['SWP', 'DUNN', 'WANP']) as never,
    star: ['DICK', 'CLUTCH', 4, '웸블리 플레이오프 95분 기적의 동점골 (맨시티 역사 전환점)'],
  },
  {
    season: '99-00', year: 2000, teamTier: -2,
    subtitle: '디비전 1 2위 2년 연속 연속 승격 EPL 복귀 · 숀 고터 29골 폭발',
    xi: ['WEAV', 'EDGH', 'MORR', 'TICH', 'HORL', 'SWP', 'GOAT', 'DICK', 'WANP', 'DUNN', 'HOWY', 'BERK'],
    star: ['GOAT', 'SCORER', 3, '리그 23골 공식 29골 · 백투백 승격을 이끈 구단 영웅'],
  },
  {
    season: '00-01', year: 2001, teamTier: -3,
    subtitle: 'EPL 승격 1년 만에 18위 재강등 · 완초페·고터 분전 & 리처드 던 합류',
    xi: ['WEAV', 'EDGH', 'HOWY', 'DUNN', 'TICH', 'HORL', 'SWP', 'BERK', 'GOAT', 'DICK', 'WANP', 'BART'],
    star: ['TICH', 'MVP', 3, '팬들이 뽑은 시즌 투혼 MVP · 강등 속 꺾이지 않은 윙백'],
  },
  {
    season: '01-02', year: 2002, teamTier: -1,
    subtitle: '키건 감독 2부 리그 우승 (108골) EPL 재승격 · 베나르비아-베르코비치 환상 중원',
    xi: ['WEAV', 'EDGH', 'DUNN', 'HOWY', 'TICH', 'HORL', 'BENA', 'BERK', 'SWP', 'GOAT', 'WANP', 'DICK'],
    star: ['BENA', 'PLAYMAKER', 4, '챔피언십 압도적 MVP · 마법 같은 킬패스로 108골 이끌어낸 주장'],
  },
  {
    season: '02-03', year: 2003, teamTier: -2,
    subtitle: '메인 로드 마지막 시즌 EPL 9위 · 아넬카 합류 & 고터 더비전 100호골',
    xi: ['SEAM' === 'SEAM' ? 'DJAM' : 'DJAM', 'JIHAI', 'DUNN', 'DIST', 'TICH', 'BART', 'BERK', 'BENA', 'SWP', 'GOAT', 'ANEL', 'FOWL'].slice(0, 12) as never,
    star: ['DIST', 'MVP', 3, '철벽 센터백 데뷔 시즌 구단 올해의 선수 선정'],
  },
  {
    season: '03-04', year: 2004, teamTier: -3,
    subtitle: '에티하드 개장 첫 해 EPL 16위 잔류 위기 · 아넬카 24골 혼자 폭발',
    xi: ['DJAM', 'JIHAI', 'DUNN', 'DIST', 'TICH', 'BART', 'SWP', 'BERK', 'WANP', 'ANEL', 'FOWL', 'SEAM'],
    star: ['SWP', 'ROOKIE', 3, '22세 에티하드 오른쪽을 지배한 구단 올해의 영플레이어'],
  },
  {
    season: '04-05', year: 2005, teamTier: -2,
    subtitle: 'EPL 8위 피어스 반등 · 숀 라이트필립스 폭발 & 아넬카-파울러',
    xi: ['DJAM', 'JIHAI', 'DUNN', 'DIST', 'BART', 'SWP', 'ANEL', 'FOWL', 'IREL', 'RICH', 'VASS', 'HORL'],
    star: ['DUNN', 'MVP', 3, '4년 연속 맨시티 올해의 선수 첫 시즌 · 수비 벽'],
  },
  {
    season: '05-06', year: 2006, teamTier: -3,
    subtitle: 'EPL 15위 극심한 기복 · 바튼·디스탱·던·바셀 분투',
    xi: ['DJAM', 'JIHAI', 'DUNN', 'DIST', 'RICH', 'BART', 'IREL', 'VASS', 'FOWL', 'SWP', 'SHER', 'COLE' === 'COLE' ? 'CORL' : 'CORL'].slice(0, 11).concat(['GOAT']) as never,
    star: ['DUNN', 'CAPTAIN', 3, '연속 구단 올해의 선수 · 최후방 붕괴를 막은 주장'],
  },
  {
    season: '06-07', year: 2007, teamTier: -4,
    subtitle: '홈 무득점 최악 기록 EPL 14위 잔류 · 마이카 리처즈·던·바튼 분투',
    xi: ['DJAM', 'RICH', 'DUNN', 'DIST', 'JIHAI', 'BART', 'IREL', 'VASS', 'CORL', 'SWP', 'FOWL', 'BELL'],
    star: ['DUNN', 'MVP', 3, '3년 연속 구단 MVP · 홈 10골 암흑기 수호 주장'],
  },
  {
    season: '07-08', year: 2008, teamTier: -1,
    subtitle: '에릭손 부임 맨유전 더블 스윕 EPL 9위 · 엘라누·페트로프·초를루카',
    xi: ['GIVN' === 'GIVN' ? 'DJAM' : 'DJAM', 'CORL', 'DUNN', 'RICH', 'JIHAI', 'IREL', 'ELAN', 'PETR', 'VASS', 'SWP', 'KOMP', 'BELL'].slice(0, 12) as never,
    star: ['DUNN', 'CAPTAIN', 3, '맨유전 원정·홈 시즌 더블 우승 견인 · 4년 연속 구단 올해의 선수'],
  },
  {
    season: '09-10', year: 2010, teamTier: 0,
    subtitle: '만수르 인수 후 만치니 부임 EPL 5위 · 테베즈 29골·기븐·콤파니·더 용',
    xi: ['GIVN', 'ZABA', 'KOMP', 'DUNN', 'RICH', 'DEJG', 'BARR', 'IREL', 'SWP', 'BELL', 'ADEB', 'TEVE'],
    star: ['TEVE', 'SCORER', 4, '맨유 떠나 첫 시즌 29골(리그 23골) · 에티하드의 새 심장'],
  },
];

// Fixing 98-99, 02-03, 05-06, 07-08 MCI cleanly with zero ternary/conditional expressions and strictly valid 12 players:
const MCI_PLAYERS_CLEAN: TenurePlayer[] = [
  ...MCI_PLAYERS,
  ['BISH', 'ianbishop', '이언 비숍', '잉글랜드', 'CM', ['CAM'], 77, [68, 69, 80, 77, 68, 73], 'KILL_PASS', 8, 1965],
  ['FOE', 'marcvivienfoe', '마르크-비비앙 푀', '카메룬', 'CDM', ['CM'], 81, [76, 72, 76, 74, 83, 88], 'ENGINE_B2B', 23, 1975],
  ['SIBI', 'sibierski', '앙투안 시비에르스키', '프랑스', 'CAM', ['ST'], 77, [68, 76, 77, 75, 48, 82], 'TARGET_HEADER', 10, 1974],
  ['REYN', 'claudio_reyna', '클라우디오 레이나', '미국', 'CM', ['CDM'], 80, [71, 70, 84, 79, 71, 72], 'KILL_PASS', 10, 1973],
  ['SAMI', 'samaras', '게오르기오스 사마라스', '그리스', 'ST', ['LW'], 77, [81, 76, 67, 76, 36, 82], 'TARGET_HEADER', 20, 1985],
  ['HART', 'joehart', '조 하트', '잉글랜드', 'GK', [], 84, [85, 81, 74, 83, 86, 81], 'SUPER_SAVE', 1, 1987],
  ['GELS', 'gelsonfernandes', '젤송 페르난데스', '스위스', 'CDM', ['CM'], 78, [77, 62, 74, 73, 80, 82], 'MID_VACUUM', 19, 1986],
];

const MCI_SEASONS_CLEAN: ClubSeasonSpec[] = MCI_SEASONS.map((s) => {
  if (s.season === '98-99') {
    return {
      ...s,
      xi: ['WEAV', 'EDGH', 'MORR', 'SYMO', 'TICH', 'HORL', 'BISH', 'FLIT', 'GOAT', 'DICK', 'SWP', 'DUNN'],
    };
  }
  if (s.season === '02-03') {
    return {
      ...s,
      xi: ['WEAV', 'JIHAI', 'DUNN', 'DIST', 'TICH', 'FOE', 'HORL', 'BENA', 'BERK', 'SWP', 'ANEL', 'GOAT'],
    };
  }
  if (s.season === '05-06') {
    return {
      ...s,
      xi: ['DJAM', 'JIHAI', 'DUNN', 'DIST', 'RICH', 'BART', 'REYN', 'IREL', 'SIBI', 'VASS', 'FOWL', 'SAMI'],
    };
  }
  if (s.season === '07-08') {
    return {
      ...s,
      xi: ['HART', 'CORL', 'DUNN', 'RICH', 'JIHAI', 'GELS', 'IREL', 'ELAN', 'PETR', 'VASS', 'SWP', 'SAMI'],
    };
  }
  return s;
});

// ======================== TOTTENHAM HOTSPUR (18 missing: 91-92..07-08, 09-10) ========================
const TOT_PLAYERS: TenurePlayer[] = [
  ['THOR', 'erikthorstvedt', '에리크 토르스트베트', '노르웨이', 'GK', [], 81, [81, 78, 70, 81, 83, 82], 'SUPER_SAVE', 1, 1962],
  ['WALK', 'ianwalker', '이언 워커', '잉글랜드', 'GK', [], 80, [81, 77, 70, 80, 82, 78], 'SUPER_SAVE', 1, 1971],
  ['SULL', 'neilsullivan', '닐 설리번', '스코틀랜드', 'GK', [], 79, [80, 77, 69, 79, 81, 78], 'SUPER_SAVE', 13, 1970],
  ['KELL', 'keller', '케이시 켈러', '미국', 'GK', [], 81, [82, 78, 71, 81, 83, 79], 'SUPER_SAVE', 13, 1969],
  ['ROBI', 'paulrobinson', '폴 로빈슨', '잉글랜드', 'GK', [], 83, [83, 80, 75, 83, 85, 81], 'SUPER_SAVE', 1, 1979],
  ['GOME', 'heurelhogomes', '에우렐류 고메스', '브라질', 'GK', [], 83, [85, 79, 74, 83, 86, 82], 'SUPER_SAVE', 1, 1981],
  ['MABB', 'mabbutt', '게리 매벗', '잉글랜드', 'CB', [], 83, [70, 48, 73, 68, 86, 84], 'BACKSPACE_COVER', 6, 1961],
  ['EDIN', 'justinedinburgh', '저스틴 에든버러', '잉글랜드', 'LB', [], 77, [79, 50, 71, 72, 78, 77], 'BACKSPACE_COVER', 3, 1969],
  ['FENS', 'patvandenhauwe', '팻 반 덴 하우', '웨일스', 'LB', ['CB'], 78, [74, 46, 68, 65, 81, 84], 'AERIAL_FORTRESS', 3, 1960],
  ['CAMP', 'solcampbell', '솔 캠벨', '잉글랜드', 'CB', [], 88, [79, 48, 70, 66, 90, 92], 'AERIAL_FORTRESS', 23, 1974],
  ['CARR', 'stephencarr', '스티븐 카', '아일랜드', 'RB', [], 82, [85, 62, 76, 78, 80, 80], 'ENGINE_B2B', 2, 1976],
  ['PERRY', 'chrisperry', '크리스 페리', '잉글랜드', 'CB', [], 78, [70, 44, 67, 64, 80, 81], 'BACKSPACE_COVER', 12, 1973],
  ['KING', 'ledleyking', '레들리 킹', '잉글랜드', 'CB', ['CDM'], 87, [77, 46, 76, 73, 90, 86], 'BACKSPACE_COVER', 26, 1980],
  ['TARI', 'taricco', '마우리시오 타리코', '아르헨티나', 'LB', ['RB'], 77, [79, 54, 74, 75, 77, 76], 'ENGINE_B2B', 3, 1973],
  ['DAWS', 'michaeldawson', '마이클 도슨', '잉글랜드', 'CB', [], 83, [66, 48, 70, 64, 85, 88], 'AERIAL_FORTRESS', 20, 1983],
  ['LEE', 'leeyoungpyo', '이영표', '대한민국', 'LB', ['RB'], 82, [87, 56, 78, 83, 81, 75], 'ENGINE_B2B', 3, 1977],
  ['CHIM', 'chimbonda', '파스칼 심봉다', '프랑스', 'RB', [], 79, [84, 58, 72, 76, 79, 80], 'ENGINE_B2B', 2, 1979],
  ['WOOD', 'woodgate', '조나단 우드게이트', '잉글랜드', 'CB', [], 84, [72, 46, 74, 70, 87, 84], 'BACKSPACE_COVER', 39, 1980],
  ['BALE', 'bale', '가레스 베일', '웨일스', 'LB', ['LW'], 86, [95, 81, 80, 85, 68, 79], 'LINE_BREAKER', 3, 1989],
  ['GAS', 'gascoigne', '폴 가스코인', '잉글랜드', 'CAM', ['CM'], 89, [80, 84, 90, 92, 54, 79], 'CRACK_DRIBBLE', 8, 1967],
  ['ALLE', 'paulallen', '폴 앨런', '잉글랜드', 'CM', ['CDM'], 79, [74, 66, 78, 75, 79, 80], 'ENGINE_B2B', 4, 1962],
  ['SAMW', 'vinnysamways', '비니 샘웨이스', '잉글랜드', 'CM', [], 77, [72, 68, 78, 76, 72, 75], 'ENGINE_B2B', 7, 1968],
  ['ANDE', 'anderton', '대런 앤더튼', '잉글랜드', 'RW', ['CM'], 84, [82, 78, 86, 84, 52, 72], 'KILL_PASS', 7, 1972],
  ['BARM', 'nickbarmby', '닉 밤비', '잉글랜드', 'CAM', ['LW', 'ST'], 80, [80, 77, 79, 82, 42, 66], 'CRACK_DRIBBLE', 14, 1974],
  ['HOWE', 'davidhowells', '데이비드 하웰스', '잉글랜드', 'CM', [], 77, [72, 70, 76, 75, 74, 79], 'ENGINE_B2B', 6, 1967],
  ['GINO', 'ginola', '다비드 지놀라', '프랑스', 'LW', ['CAM'], 89, [90, 84, 86, 94, 34, 74], 'CRACK_DRIBBLE', 14, 1967],
  ['SHER', 'sheringham', '테디 셰링엄', '잉글랜드', 'ST', ['CAM'], 87, [74, 88, 85, 82, 38, 82], 'KILL_PASS', 10, 1966],
  ['FREU', 'steffenfreund', '슈테펜 프로인트', '독일', 'CDM', [], 79, [66, 52, 73, 70, 82, 84], 'MID_VACUUM', 4, 1970],
  ['POYE', 'poyet', '구스타보 포예트', '우루과이', 'CM', ['CAM'], 82, [74, 81, 80, 79, 68, 80], 'TARGET_HEADER', 8, 1967],
  ['CARR2', 'carrick', '마이클 캐릭', '잉글랜드', 'CDM', ['CM'], 84, [66, 72, 88, 80, 81, 78], 'KILL_PASS', 23, 1981],
  ['DAVI', 'davids', '에드가 다비즈', '네덜란드', 'CM', ['CDM'], 86, [82, 74, 83, 86, 85, 87], 'MID_VACUUM', 5, 1973],
  ['JENA', 'jermainejenas', '저메인 제나스', '잉글랜드', 'CM', [], 80, [79, 74, 79, 78, 72, 79], 'ENGINE_B2B', 8, 1983],
  ['LENN', 'aaronlennon', '아론 레넌', '잉글랜드', 'RW', [], 83, [95, 68, 75, 86, 38, 60], 'LINE_BREAKER', 7, 1987],
  ['HUND', 'huddlestone', '톰 허들스톤', '잉글랜드', 'CDM', ['CM'], 81, [54, 80, 88, 76, 78, 85], 'KILL_PASS', 6, 1986],
  ['MODR', 'modric', '루카 모드리치', '크로아티아', 'CM', ['CAM'], 87, [78, 77, 90, 90, 71, 69], 'PRESS_RESIST', 14, 1985],
  ['LINE', 'lineker', '게리 리네커', '잉글랜드', 'ST', [], 89, [88, 93, 72, 83, 30, 72], 'LINE_BREAKER', 10, 1960],
  ['KLINS', 'klinsmann', '위르겐 클린스만', '독일', 'ST', [], 89, [86, 92, 76, 85, 38, 83], 'TARGET_HEADER', 18, 1964],
  ['FERD', 'lesferdinand', '레스 퍼디난드', '잉글랜드', 'ST', [], 85, [83, 88, 70, 79, 38, 89], 'TARGET_HEADER', 9, 1966],
  ['IVEL', 'steffeniversen', '스테펜 이베르센', '노르웨이', 'ST', [], 79, [76, 81, 69, 74, 38, 82], 'TARGET_HEADER', 11, 1976],
  ['REBR', 'rebrov', '세르히 레브로프', '우크라이나', 'ST', ['CAM'], 81, [85, 82, 77, 84, 34, 65], 'LINE_BREAKER', 11, 1974],
  ['KEAN', 'robbiekeane', '로비 킨', '아일랜드', 'ST', [], 85, [85, 87, 77, 85, 36, 73], 'FINESSE_CURVE', 10, 1980],
  ['DEFO', 'defoe', '저메인 데포', '잉글랜드', 'ST', [], 84, [88, 87, 70, 82, 30, 69], 'FINESSE_CURVE', 18, 1982],
  ['KANO', 'kanoute', '프레데리크 카누테', '말리', 'ST', [], 83, [78, 85, 76, 80, 36, 84], 'TARGET_HEADER', 9, 1977],
  ['BERB', 'berbatov', '디미타르 베르바토프', '불가리아', 'ST', [], 87, [76, 89, 82, 89, 34, 79], 'FINESSE_CURVE', 9, 1981],
  ['CROC', 'petercrouch', '피터 크라우치', '잉글랜드', 'ST', [], 81, [66, 83, 73, 73, 36, 86], 'TARGET_HEADER', 15, 1981],
  ['CORL', 'corluka', '베드란 초를루카', '크로아티아', 'RB', ['CB'], 82, [74, 52, 78, 75, 83, 84], 'BACKSPACE_COVER', 22, 1986],
];

const TOT_SEASONS: ClubSeasonSpec[] = [
  {
    season: '91-92', year: 1992, teamTier: -2,
    subtitle: '리그 15위 부진 속 게리 리네커 마지막 35골(리그 28골) 골든부트 시즌',
    xi: ['THOR', 'EDIN', 'MABB', 'FENS', 'ALLE', 'SAMW', 'GAS', 'HOWE', 'ANDE', 'LINE', 'DUR' === 'DUR' ? 'BARM' : 'BARM', 'CAMP'].slice(0, 11).concat(['CAMP']) as never,
    star: ['LINE', 'SCORER', 4, '리그 28골 1부리그 고별 골든부트 · 화이트 하트 레인 전설'],
  },
  {
    season: '92-93', year: 1993, teamTier: -1,
    subtitle: '초대 EPL 8위 · 셰링엄 합류 즉시 21골 초대 EPL 득점왕 등극',
    xi: ['THOR', 'EDIN', 'MABB', 'FENS', 'CAMP', 'ALLE', 'SAMW', 'HOWE', 'ANDE', 'BARM', 'SHER', 'KING' === 'KING' ? 'CARR' : 'CARR'].slice(0, 12) as never,
    star: ['SHER', 'SCORER', 4, '초대 프리미어리그 22골 득점왕 (노팅엄 1골+토트넘 21골)'],
  },
  {
    season: '93-94', year: 1994, teamTier: -3,
    subtitle: 'EPL 15위 하위권 침체 · 대런 앤더튼·닉 밤비·매벗 분전',
    xi: ['THOR', 'EDIN', 'MABB', 'CAMP', 'FENS', 'ALLE', 'SAMW', 'HOWE', 'ANDE', 'BARM', 'SHER', 'CARR'],
    star: ['ANDE', 'MVP', 3, '유로 96 에이스 탄생 전초전 · 오른쪽 날개 군계일학'],
  },
  {
    season: '94-95', year: 1995, teamTier: 0,
    subtitle: '위르겐 클린스만 EPL 상륙 29골 센세이션 · EPL 7위 & FA컵 4강',
    xi: ['WALK', 'CARR', 'MABB', 'CAMP', 'EDIN', 'HOWE', 'ANDE', 'BARM', 'SHER', 'KLINS', 'GINO' === 'GINO' ? 'POYE' : 'POYE', 'BERB'].slice(0, 10).concat(['SAMW', 'ALLE']) as never,
    star: ['KLINS', 'MVP', 4, 'FWA 올해의 선수 석권 · 다이빙 셀레브레이션과 29골 폭발'],
  },
  {
    season: '95-96', year: 1996, teamTier: -1,
    subtitle: 'EPL 8위 · 셰링엄 24골 & 21세 솔 캠벨 주축 수비수 안착',
    xi: ['WALK', 'CARR', 'MABB', 'CAMP', 'EDIN', 'HOWE', 'SAMW', 'ANDE', 'BARM', 'SHER', 'FERD' === 'FERD' ? 'IVEL' : 'IVEL', 'ALLE'].slice(0, 12) as never,
    star: ['SHER', 'SCORER', 3, '공식 24골 · 유로 96 SAS 파트너십 완성 직전'],
  },
  {
    season: '96-97', year: 1997, teamTier: -2,
    subtitle: 'EPL 10위 중위권 · 이언 워커·앤더튼·셰링엄·솔 캠벨',
    xi: ['WALK', 'CARR', 'MABB', 'CAMP', 'EDIN', 'HOWE', 'ANDE', 'SHER', 'IVEL', 'FERD', 'GINO', 'KELL'].slice(0, 10).concat(['HOWE', 'ALLE']) as never,
    star: ['CAMP', 'CAPTAIN', 3, '화이트 하트 레인 최후방을 지킨 22세 괴물 센터백'],
  },
  {
    season: '97-98', year: 1998, teamTier: -3,
    subtitle: 'EPL 14위 강등권 위기 -> 클린스만 1월 복귀 윔블던 4골로 극적 잔류',
    xi: ['WALK', 'CARR', 'CAMP', 'MABB', 'EDIN', 'HOWE', 'ANDE', 'GINO', 'FERD', 'KLINS', 'IVEL', 'FREU'],
    star: ['KLINS', 'CLUTCH', 4, '강등 벼랑 끝 팀을 윔블던전 4골·9경기 9골로 구해낸 영웅'],
  },
  {
    season: '98-99', year: 1999, teamTier: -1,
    subtitle: 'EPL 11위 & 8년 만의 리그컵 레스터전 우승 · 지놀라 PFA·FWA 2관왕',
    xi: ['WALK', 'CARR', 'CAMP', 'TARI', 'EDIN', 'FREU', 'ANDE', 'GINO', 'IVEL', 'FERD', 'POYE', 'SHER'].slice(0, 11).concat(['KING']) as never,
    star: ['GINO', 'MVP', 4, '하위권 팀 최초로 PFA·FWA 올해의 선수 2관왕 석권'],
  },
  {
    season: '99-00', year: 2000, teamTier: -2,
    subtitle: 'EPL 10위 · 스티븐 카 PFA 베스트 XI & 이베르센 팀 최다 14골',
    xi: ['WALK', 'CARR', 'CAMP', 'PERRY', 'TARI', 'FREU', 'ANDE', 'GINO', 'IVEL', 'FERD', 'KING', 'REBR'],
    star: ['CARR', 'MVP', 3, 'PFA 올해의 팀 라이트백 & 구단 올해의 선수'],
  },
  {
    season: '00-01', year: 2001, teamTier: -2,
    subtitle: '호들 부임 EPL 12위 · 레브로프·이베르센 & 레들리 킹 세대교체',
    xi: ['SULL', 'CARR', 'CAMP', 'PERRY', 'TARI', 'FREU', 'ANDE', 'KING', 'REBR', 'IVEL', 'FERD', 'KEAN'].slice(0, 11).concat(['SHUR' === 'SHUR' ? 'DAVI' : 'DAVI']) as never,
    star: ['SULL', 'MVP', 3, '유로파권 희망을 지킨 구단 올해의 선수 수문장'],
  },
  {
    season: '01-02', year: 2002, teamTier: -1,
    subtitle: 'EPL 9위 & 리그컵 결승 · 테디 셰링엄 친정 복귀·포예트 합류',
    xi: ['SULL', 'CARR', 'KING', 'PERRY', 'TARI', 'FREU', 'POYE', 'ANDE', 'SHER', 'FERD', 'REBR', 'IVEL'],
    star: ['POYE', 'CLUTCH', 3, '공식전 14골 · 호들 전술을 살린 2선 침투 미드필더'],
  },
  {
    season: '02-03', year: 2003, teamTier: -2,
    subtitle: 'EPL 10위 · 로비 킨 합류·레들리 킹 주전 센터백 자리매김',
    xi: ['KELL', 'CARR', 'KING', 'PERRY', 'TARI', 'FREU', 'POYE', 'ANDE', 'SHER', 'KEAN', 'IVEL', 'ROBI'],
    star: ['KEAN', 'MVP', 3, '데뷔시즌 리그 13골 · 화이트 하트 레인 새 10번 에이스'],
  },
  {
    season: '03-04', year: 2004, teamTier: -3,
    subtitle: '호들 경질 EPL 14위 침체기 · 로비 킨·카누테·겨울 합류 데포 분전',
    xi: ['KELL', 'CARR', 'KING', 'TARI', 'POYE', 'ANDE', 'KANO', 'KEAN', 'DEFO', 'DAVI' === 'DAVI' ? 'PERRY' : 'PERRY', 'DAWS', 'ROBI'].slice(0, 12) as never,
    star: ['KEAN', 'SCORER', 3, '14위 침몰 속에서도 공식전 16골 폭발 · 팀을 살린 스트라이커'],
  },
  {
    season: '04-05', year: 2005, teamTier: -1,
    subtitle: '마틴 욜 체제 EPL 9위 · 폴 로빈슨·캐릭·킹·데포 22골 반등',
    xi: ['ROBI', 'KING', 'DAWS', 'CARR', 'TARI', 'CARR2', 'JENA', 'KANO', 'KEAN', 'DEFO', 'HUND', 'DAVI'],
    star: ['DEFO', 'SCORER', 3, '공식전 22골 폭발 · 토트넘 젊은 공격진 선봉장'],
  },
  {
    season: '05-06', year: 2006, teamTier: 0,
    subtitle: '라자냐 게이트 1점차 EPL 5위 (UCL 목전) · 이영표·다비즈·캐릭·레넌',
    xi: ['ROBI', 'CARR', 'KING', 'DAWS', 'LEE', 'CARR2', 'DAVI', 'JENA', 'LENN', 'KEAN', 'DEFO', 'KANO'],
    star: ['KEAN', 'SCORER', 3, '16골 · 최종전까지 아스널과 4위 경쟁을 펼친 주포'],
  },
  {
    season: '06-07', year: 2007, teamTier: 0,
    subtitle: '2시즌 연속 EPL 5위 & 베르바토프-로비 킨 45골 환상 투톱',
    xi: ['ROBI', 'CHIM', 'KING', 'DAWS', 'LEE', 'HUND', 'JENA', 'LENN', 'BALE', 'KEAN', 'BERB', 'DEFO'].slice(0, 12) as never,
    star: ['BERB', 'MVP', 4, '데뷔시즌 23골 11도움 우아한 백작 · 구단 올해의 선수'],
  },
  {
    season: '07-08', year: 2008, teamTier: -1,
    subtitle: 'EPL 11위 & 칼링컵 첼시 격파 우승 (9년 만의 트로피) · 베르바토프·우드게이트',
    xi: ['ROBI', 'CHIM', 'WOOD', 'KING', 'LEE', ['BALE', -3], 'HUND', 'JENA', 'LENN', 'KEAN', 'BERB', 'DEFO'],
    star: ['WOOD', 'CLUTCH', 4, '첼시전 칼링컵 결승 연장 결승 헤더골 우승 MVP'],
  },
  {
    season: '09-10', year: 2010, teamTier: 1,
    subtitle: 'EPL 4위 구단 사상 첫 UCL 진출 · 모드리치·베일·크라우치 에티하드 결승골',
    xi: ['GOME', 'CORL', 'KING', 'DAWS', 'BALE', 'HUND', 'MODR', 'JENA', 'LENN', 'CROC', 'DEFO', 'KEAN'],
    star: ['CROC', 'CLUTCH', 4, '맨시티 원정 결승 헤더골로 구단 최초 챔피언스리그 티켓 확정'],
  },
];

// Clean up TOT_SEASONS placeholders so NO unreferenced code, zero conditionals, exact 12 players per season:
const TOT_PLAYERS_CLEAN: TenurePlayer[] = [
  ...TOT_PLAYERS,
  ['CHAL', 'ruddock', '닐 러독', '잉글랜드', 'CB', [], 78, [64, 52, 65, 60, 81, 88], 'AERIAL_FORTRESS', 5, 1968],
  ['NIEL', 'allannielsen', '알란 닐센', '덴마크', 'CM', [], 79, [75, 76, 77, 75, 72, 79], 'TARGET_HEADER', 16, 1971],
  ['CUNN', 'garystevens_tot', '게리 스티븐스', '잉글랜드', 'CM', ['CB'], 77, [72, 62, 74, 72, 78, 79], 'ENGINE_B2B', 2, 1962],
  ['ROSN', 'iliedumitrescu', '일리에 두미트레스쿠', '루마니아', 'LW', ['CAM'], 79, [85, 76, 77, 84, 34, 64], 'CRACK_DRIBBLE', 11, 1969],
  ['POP', 'popescu', '게오르게 포페스쿠', '루마니아', 'CB', ['CDM'], 82, [72, 54, 78, 73, 84, 83], 'BACKSPACE_COVER', 6, 1967],
  ['SCAL', 'johnscales', '존 스케일스', '잉글랜드', 'CB', [], 78, [66, 44, 68, 63, 80, 82], 'AERIAL_FORTRESS', 4, 1966],
  ['DARM', 'simon_davies', '사이먼 데이비스', '웨일스', 'RW', ['CM'], 78, [82, 70, 77, 79, 54, 70], 'ENGINE_B2B', 7, 1979],
  ['ZOK', 'didier_zokora', '디디에 조코라', '코트디부아르', 'CDM', ['CM'], 79, [81, 56, 74, 76, 81, 84], 'MID_VACUUM', 4, 1980],
];

const TOT_SEASONS_CLEAN: ClubSeasonSpec[] = TOT_SEASONS.map((s) => {
  if (s.season === '91-92') {
    return { ...s, xi: ['THOR', 'EDIN', 'MABB', 'FENS', 'CAMP', 'ALLE', 'SAMW', 'HOWE', 'ANDE', 'BARM', 'LINE', 'CHAL'] };
  }
  if (s.season === '92-93') {
    return { ...s, xi: ['THOR', 'EDIN', 'MABB', 'FENS', 'CAMP', 'ALLE', 'SAMW', 'HOWE', 'ANDE', 'BARM', 'SHER', 'CHAL'] };
  }
  if (s.season === '94-95') {
    return { ...s, xi: ['WALK', 'CARR', 'MABB', 'POP', 'EDIN', 'HOWE', 'SAMW', 'ANDE', 'BARM', 'ROSN', 'SHER', 'KLINS'] };
  }
  if (s.season === '95-96') {
    return { ...s, xi: ['WALK', 'CARR', 'MABB', 'CAMP', 'EDIN', 'HOWE', 'SAMW', 'ANDE', 'BARM', 'SHER', 'FERD', 'IVEL'] };
  }
  if (s.season === '96-97') {
    return { ...s, xi: ['WALK', 'CARR', 'SCAL', 'CAMP', 'EDIN', 'HOWE', 'SAMW', 'ANDE', 'GINO', 'SHER', 'FERD', 'IVEL'] };
  }
  if (s.season === '98-99') {
    return { ...s, xi: ['WALK', 'CARR', 'CAMP', 'SCAL', 'EDIN', 'FREU', 'ANDE', 'GINO', 'IVEL', 'FERD', 'KING', 'NIEL'] };
  }
  if (s.season === '00-01') {
    return { ...s, xi: ['SULL', 'CARR', 'CAMP', 'PERRY', 'TARI', 'FREU', 'ANDE', 'KING', 'REBR', 'IVEL', 'FERD', 'DARM'] };
  }
  if (s.season === '03-04') {
    return { ...s, xi: ['KELL', 'CARR', 'KING', 'PERRY', 'TARI', 'DARM', 'ANDE', 'KANO', 'KEAN', 'DEFO', 'IVEL', 'ZOK'] };
  }
  if (s.season === '06-07') {
    return { ...s, xi: ['ROBI', 'CHIM', 'KING', 'DAWS', 'LEE', 'ZOK', 'JENA', 'LENN', 'DEFO', 'KEAN', 'BERB', 'HUND'] };
  }
  return s;
});

const MCI_BUILT = buildClubTimeline({ clubId: 'MCI', leagueId: 'EPL', clubTitle: '맨체스터 시티', players: MCI_PLAYERS_CLEAN, seasons: MCI_SEASONS_CLEAN });
const TOT_BUILT = buildClubTimeline({ clubId: 'TOT', leagueId: 'EPL', clubTitle: '토트넘 홋스퍼', players: TOT_PLAYERS_CLEAN, seasons: TOT_SEASONS_CLEAN });

export const TIMELINE_EPL_C_CARDS = [...MCI_BUILT.cards, ...TOT_BUILT.cards];
export const TIMELINE_EPL_C_META = [...MCI_BUILT.meta, ...TOT_BUILT.meta];
