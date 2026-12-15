import { LeagueId } from '../types/game';

export type ChemistryGroup = 'PRIMARY' | 'LEAGUE' | 'PHILOSOPHY' | 'STYLE' | 'THEME';

export interface ChemistryRecipeItem {
  id: string;
  group: ChemistryGroup;
  name: string;
  condition: string;
  bonusText: string;
  passiveText: string;
  tip: string;
  marketPreset?: {
    searchQ?: string;
    leagueF?: LeagueId | 'ALL';
  };
}

export const CHEMISTRY_RECIPES: ChemistryRecipeItem[] = [
  // PRIMARY SPINES
  {
    id: 'cy',
    group: 'PRIMARY',
    name: '구단-연도 세트덱',
    condition: '동일 구단·동일 시즌 5 / 8 / 10 / 11명 (수상자 포함)',
    bonusText: '+2 / +4 / +6 / +8 ALL + 언더독 보정(최대 +7)',
    passiveText: '언더독 구단은 자이언트 킬러(+1.5~+2.5) 동시 발동',
    tip: '중소·다크호스 구단도 풀스쿼드 완성 시 빅클럽과 동급 체급으로 격상됩니다.',
  },
  {
    id: 'dynasty_bridge',
    group: 'PRIMARY',
    name: '왕조 브릿지 (2~3연속 시즌)',
    condition: '동일 구단 2~3연속 시즌 혼합 5 / 8 / 11명',
    bonusText: '+3 / +6 / +9 ALL',
    passiveText: "미드 +1~2 · 70'+클러치 +1.5~2 · 템포 +4~6%",
    tip: '예: 맨유 06-07+07-08+08-09 또는 아스널 02-03~04-05 연속 왕조를 섞어도 9 ALL 왕조 브릿지가 완성됩니다.',
  },
  {
    id: 'club',
    group: 'PRIMARY',
    name: '올타임 구단 왕조',
    condition: '시즌 무관 동일 구단 5 / 8 / 11명',
    bonusText: '+2 / +5 / +8~+9 ALL',
    passiveText: "다시즌 8명+ 혼성 시 70'+클러치 +1.5 · 3시즌+ 11명 시 +9 ALL",
    tip: '여러 해 레전드를 한 클럽에 모아 황금 베스트11을 꾸릴 수 있습니다.',
  },
  {
    id: 'yr',
    group: 'PRIMARY',
    name: '단일 연도 올스타',
    condition: '2개+ 구단 소속 같은 연도 선수 5 / 8 / 11명',
    bonusText: '+2 / +5 / +8 ALL',
    passiveText: "70'+클러치 +2.0 · 스킬발동 +6%p",
    tip: '예: 2010 남아공 월드컵·인테르 트레블·첼시 더블 스타들을 한 연도로 결합하세요.',
    marketPreset: { searchQ: '2010' },
  },
  {
    id: 'era',
    group: 'PRIMARY',
    name: '연대 올타임 (90s·00s·10s·20s) & 5년 세대덱',
    condition: '10년 올타임(90-99/00-09/10-19/20-26) 5/8/11명 또는 5년 세대 6/9/11명',
    bonusText: '+2 / +5 / +8~+9 ALL',
    passiveText: '3개 연도+ 올타임 11명 시 +9 ALL + 시대별 버프(00s ATK+2.5, 10s MID+2.5·체력-15%, 20s 조커+2.5)',
    tip: '90년대부터 2020년대까지 같은 시대 스타들을 전 구단에서 모아 올타임 드림팀을 완성하세요.',
  },
  {
    id: 'nat',
    group: 'PRIMARY',
    name: '단일 국적 국가대표',
    condition: '동일 국적(국대·클럽 혼합 가능) 5 / 8 / 11명',
    bonusText: '+2 / +5 / +8 ALL',
    passiveText: 'DEF +1.5 · 체력소모 -15%',
    tip: '국대 카드와 해외파 클럽 카드를 섞어 순수 국적 올스타를 완성하세요.',
    marketPreset: { leagueF: 'NATIONAL' },
  },
  {
    id: 'un_multi',
    group: 'PRIMARY',
    name: '다국적 UN 연합군',
    condition: '서로 다른 8 / 10 / 11개 국적 선발 편성',
    bonusText: '+2 / +5 / +8 ALL',
    passiveText: '스킬발동 +8%p · 전술 역상성 피해 50% 완화',
    tip: '연도 올스타·시대 덱의 서브 코어로 얹으면 상성 면역급 시너지를 냅니다.',
  },

  // LEAGUE AXIS
  {
    id: 'lg_single',
    group: 'LEAGUE',
    name: '단일 리그 제패',
    condition: '같은 리그 소속 시즌 선수 6 / 9 / 11명',
    bonusText: '+1 / +2 / +3 ALL (단일 구단/국대 코어는 +2 상한)',
    passiveText: '특정 리그 중심 편성 시 기본 체급 보강',
    tip: '단일 리그 스쿼드에 자연스럽게 따라오는 보조 축입니다.',
  },
  {
    id: 'lg_hybrid',
    group: 'LEAGUE',
    name: '멀티리그 전술 연합',
    condition: '3개+ 리그(각 2명↑) 또는 4개+ 리그 혼성 편성',
    bonusText: '+2 ~ +3 ALL',
    passiveText: '전술상성 +1.8 · 교체 조커 OVR +2.5',
    tip: 'PL·라리가·분데스·세리에 에이스를 섞는 혼성 덱의 핵심 가성비 효과입니다.',
  },

  // COMPETING PHILOSOPHIES
  {
    id: 'phil_rebel',
    group: 'PHILOSOPHY',
    name: '다크호스 반란군',
    condition: '평균 OVR 85.2 이하 구단·언더독 선수 6 / 9명+',
    bonusText: '+2 / +4 ALL',
    passiveText: "자이언트 킬러 +3.5 · 70'+클러치 +2.0",
    tip: '레스터·아탈란타·빌라·빌바오·레버쿠젠02·모로코 등 비우승 명문으로 강팀 사냥!',
    marketPreset: { searchQ: '레스터' },
  },
  {
    id: 'phil_pure',
    group: 'PHILOSOPHY',
    name: '순혈 정규군단',
    condition: '수상/특수 카드 3장 이하 & 정규 SEASON 8 / 11명',
    bonusText: '+2 / +4 ALL',
    passiveText: '체력소모 -22% · 수비 카운터 +10%p · 자이언트 킬러 +2',
    tip: '비싼 발롱/아이콘 없이 고강화 정규(+5/+8) 카드만으로 최강 조직력을 발휘합니다.',
  },
  {
    id: 'phil_award',
    group: 'PHILOSOPHY',
    name: '수상자 갈락티코',
    condition: 'TOTS·MVP·득점왕·도움왕·발롱·아이콘 등 특수카드 4 / 7 / 10명',
    bonusText: '+1 / +2 / +3 ALL',
    passiveText: '전원 공격 스킬 발동률 +6%p',
    tip: '수상 카드가 모인 중후반 스타 군단에 어울리는 화려한 철학입니다.',
  },

  // TACTICAL SKILL ARCHETYPES
  {
    id: 'style_tikitaka',
    group: 'STYLE',
    name: '티키타카 오케스트라',
    condition: '대지를 가르는 패스 + 탈압박 마에스트로 4 / 6명+',
    bonusText: '전술 특화 패시브 (강화·스킬훈련 연동)',
    passiveText: 'MID +2.5~4 · 카운터저항 +8~12%p · 스킬 +5%p',
    tip: '훈련실에서 미드필더 스킬을 패스/탈압박으로 교정하면 어떤 구단에서도 발동 가능!',
  },
  {
    id: 'style_catenaccio',
    group: 'STYLE',
    name: '카테나치오 철벽망',
    condition: '뒷공간커버·공중요새·슈퍼세이브·진공청소기 5 / 7명+',
    bonusText: '전술 특화 패시브',
    passiveText: 'DEF +2.5~4 · GK +2 · 수비 카운터 +10~15%p',
    tip: '저실점·질식수비 우승을 노리는 이탈리아·ATM 컨셉에 제격입니다.',
  },
  {
    id: 'style_blitz',
    group: 'STYLE',
    name: '게겐프레스 질주',
    condition: '라인 브레이커 + 무한 엔진 B2B + 스위퍼 키퍼 4 / 6명+',
    bonusText: '전술 특화 패시브',
    passiveText: 'ATK +2~3.5 · 전반 블리츠 +2 · 체력 -20% · 템포 +8%',
    tip: '초반 몰아치기와 압박 축구를 선호한다면 이 스킬 조합을 맞추세요.',
  },
  {
    id: 'style_fantasista',
    group: 'STYLE',
    name: '크랙 판타지스타',
    condition: '크랙 드리블 + 예리한 감아차기 4 / 6명+',
    bonusText: '전술 특화 패시브',
    passiveText: 'ATK +2.5~4 · 스킬발동 +9~13%p · 카운터저항 +6%p',
    tip: '개인기 윙어와 중거리 슛 장인을 모아 화려한 득점 쇼를 연출합니다.',
  },
  {
    id: 'style_air',
    group: 'STYLE',
    name: '제공권 쌍두마차',
    condition: '타점 높은 헤더 2명+ & 공중 요새 2명+ 동시 배치',
    bonusText: '전술 특화 패시브',
    passiveText: "ATK +2 · DEF +2 · 70'+클러치 +3",
    tip: '전후방 높이 싸움으로 세트피스 및 막판 극장 헤더골 확률을 끌어올립니다.',
  },

  // STORY THEMES
  {
    id: 'theme_no10',
    group: 'THEME',
    name: 'No.10 판타지스타 의회',
    condition: '등번호 10번 선수 3명 이상 동시 선발',
    bonusText: '+1 ALL',
    passiveText: 'MID +2 · 스킬발동 +8%p',
    tip: '메시·네이마르·모드리치·토티·외질·리켈메 등 각 팀 10번들을 한 자리에 모으세요.',
    marketPreset: { searchQ: '메시' },
  },
  {
    id: 'theme_7_9',
    group: 'THEME',
    name: '7&9 쌍포의 법칙',
    condition: '등번호 7번 2명+ & 등번호 9번 2명+ 동시 배치',
    bonusText: '공격 특화 패시브',
    passiveText: "ATK +3 · 70'+클러치 +2",
    tip: '7번 윙어들과 9번 스트라이커들의 전통 등번호 시너지입니다.',
  },
  {
    id: 'theme_rivals',
    group: 'THEME',
    name: '금단의 더비 연합',
    condition: '숙명의 라이벌 양 구단 각 2명+ (예: 바르샤+레알, 맨유+리버풀)',
    bonusText: '+2 ALL',
    passiveText: '스킬발동 +7%p · 경기 템포 +10%',
    tip: '북런던·밀라노·데어 클라시커·남미/유럽/한일 라이벌 조합 모두 인정됩니다.',
  },
  {
    id: 'theme_youth_vet',
    group: 'THEME',
    name: '세대교체: 클래식 × 넥스트젠',
    condition: '2008년 이전 레전드 4명+ & 2021년 이후 스타 4명+',
    bonusText: '+2 ALL',
    passiveText: "체력 -16% · 전반 +1.5 · 70'+클러치 +1.5",
    tip: '00년대 전설과 20년대 신성의 완벽한 신구 조화 덱입니다.',
  },
  {
    id: 'theme_asia',
    group: 'THEME',
    name: '아시아의 불꽃 / 유럽-남미 융합',
    condition: '한·일 4명+ (아시아) 또는 유럽 4+ & 남미 4+ (대륙 융합)',
    bonusText: '+1 ~ +2 ALL',
    passiveText: '체력 -22% · 자이언트 킬러 +2.5 (아시아) / 공수 밸런스+스킬 (융합)',
    tip: '대륙 간 혼성이나 한·일 핵심 스타 연합으로 색다른 케미를 만들 수 있습니다.',
  },
  {
    id: 'theme_nextgen',
    group: 'THEME',
    name: '황금 세대 원더키드',
    condition: 'WONDERKID · ROOKIE 클래스 선수 4명+ 동시 선발',
    bonusText: '+1 ALL',
    passiveText: '전반 +2.5 · 체력소모 -18% · 템포 +8%',
    tip: '메시·음바페·야말·이강인 등 원더키드 변주 카드로 전반 초반 폭주하는 조합입니다.',
  },
  {
    id: 'theme_dark_age',
    group: 'THEME',
    name: '암흑기 반란군',
    condition: '언더독 보정 +5 이상 구단-시즌 카드 4명+ (2개+ 구단-시즌 혼합)',
    bonusText: '+2 ALL',
    passiveText: '자이언트킬러 +4.5 · 체력 -15% · 카운터 +8%p',
    tip: '35년 역사 속 침체기·암흑기 시즌 카드들을 조합해 거함 킬러 언더독 시너지를 폭발시키세요.',
  },
  {
    id: 'theme_one_club',
    group: 'THEME',
    name: '원클럽맨 충성심',
    condition: '동일 구단 5시즌+ 출전 원클럽맨 4명+ (2시즌+ 다연도 편성)',
    bonusText: '+1 ALL',
    passiveText: "70'+클러치 +2.5 · 체력 -15% · 역상성 피해 -30%",
    tip: '메시·제라드·토티·말디니·스콜스·뮐러 같은 35년 레전드 원클럽맨들을 다시즌으로 묶으세요.',
  },
  {
    id: 'theme_bigmatch',
    group: 'THEME',
    name: '클러치 · 캡틴 지휘부',
    condition: 'CLUTCH · CAPTAIN · UCL_HERO 클래스 4명+ 선발',
    bonusText: '+1 ALL',
    passiveText: "70'+클러치 +3 · 전술 역상성 -35%",
    tip: '결승전 영웅들과 캡틴 카드를 모아 막판 승부와 상성 안정성을 동시에 잡으세요.',
  },
];
