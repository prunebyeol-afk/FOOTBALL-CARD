import { ManagerDef, ManagerId, SetDeckMatchMods, TacticId } from '../types/game';

export const MANAGERS: Record<ManagerId, ManagerDef> = {
  DEFAULT_COACH: {
    id: 'DEFAULT_COACH',
    name: '비센테 델 보스케',
    title: '온화한 밸런스 명장',
    nation: '스페인',
    preferredTactic: 'POSSESSION',
    specialtyTag: '안정 체력 · 벤치 지원',
    description: '기본 제공 실명 명장으로 안정적인 체력 관리와 유연한 벤치 교체 효율을 제공합니다.',
    hireCostBp: 0,
    accent: '#94a3b8',
    baseMods: { staminaDrainMult: 0.96, subJokerBonus: 1.0 },
    tacticMatchBonus: { midBonus: 0.8 },
  },
  FERGUSON: {
    id: 'FERGUSON',
    name: '알렉스 퍼거슨',
    title: '퍼기 타임의 제왕',
    nation: '스코틀랜드',
    preferredTactic: 'WING_PLAY',
    specialtyTag: "70'+ 퍼기 타임 · 슈퍼 조커",
    description: '후반 막판 극적인 결승골과 교체 조커의 폭발력을 극대화하는 트레블 명장.',
    hireCostBp: 120000,
    accent: '#ef4444',
    baseMods: { lateClutchBonus: 2.5, subJokerBonus: 2.5 },
    tacticMatchBonus: { atkBonus: 1.5 },
  },
  GUARDIOLA: {
    id: 'GUARDIOLA',
    name: '펩 과르디올라',
    title: '포지션 플레이의 마스터',
    nation: '스페인',
    preferredTactic: 'POSSESSION',
    specialtyTag: '중원 장악 · 카운터 무력화',
    description: '압도적인 패스 점유와 카운터 저항으로 6관왕·트레블을 구현한 전술 혁신가.',
    hireCostBp: 150000,
    accent: '#38bdf8',
    baseMods: { midBonus: 2.5, counterResistPct: 0.08 },
    tacticMatchBonus: { tacticEdgeBonus: 1.5 },
  },
  MOURINHO: {
    id: 'MOURINHO',
    name: '조제 무리뉴',
    title: '스페셜 원 질식 수비',
    nation: '포르투갈',
    preferredTactic: 'LOW_BLOCK',
    specialtyTag: '철벽 포백 · 역습 카운터',
    description: '수비 조직력과 골키퍼 선방, 상대 스킬 차단 카운터를 극한으로 끌어올립니다.',
    hireCostBp: 140000,
    accent: '#818cf8',
    baseMods: { defBonus: 2.5, gkBonus: 2.0, skillCounterBonusPct: 0.1 },
    tacticMatchBonus: { giantKillerBonus: 1.5 },
  },
  KLOPP: {
    id: 'KLOPP',
    name: '위르겐 클롭',
    title: '헤비메탈 게겐프레싱',
    nation: '독일',
    preferredTactic: 'GEGENPRESS',
    specialtyTag: '전반 블리츠 · 강철 체력',
    description: '경기 초반 전방 압박 템포와 강철 같은 후반 지구력을 부여합니다.',
    hireCostBp: 140000,
    accent: '#f97316',
    baseMods: { firstHalfBonus: 2.0, staminaDrainMult: 0.82, tempoBonus: 0.08 },
    tacticMatchBonus: { atkBonus: 1.5 },
  },
  ANCELOTTI: {
    id: 'ANCELOTTI',
    name: '카를로 안첼로티',
    title: '대유연성 마에스트로',
    nation: '이탈리아',
    preferredTactic: 'COUNTER',
    specialtyTag: '전술 역상성 완화 · 스킬 발동',
    description: '다국적·스타 혼성 스쿼드의 상성 약점을 지우고 선수 고유 스킬을 살려냅니다.',
    hireCostBp: 150000,
    accent: '#facc15',
    baseMods: { tacticResistPct: 0.35, skillTriggerBonusPct: 0.07 },
    tacticMatchBonus: { midBonus: 1.5 },
  },
  SIMEONE: {
    id: 'SIMEONE',
    name: '디에고 시메오네',
    title: '언더독 투혼 촐리스모',
    nation: '아르헨티나',
    preferredTactic: 'LOW_BLOCK',
    specialtyTag: '자이언트 킬러 · 수비 투지',
    description: '체급이 더 높은 초호화 팀을 상대로 맹렬히 물고 늘어지는 최강의 언더독 감독.',
    hireCostBp: 110000,
    accent: '#f43f5e',
    baseMods: { giantKillerBonus: 3.0, defBonus: 2.0, staminaDrainMult: 0.86 },
    tacticMatchBonus: { skillCounterBonusPct: 0.08 },
  },
  HIDDINK: {
    id: 'HIDDINK',
    name: '거스 히딩크',
    title: '기적의 토너먼트 마법사',
    nation: '네덜란드',
    preferredTactic: 'COUNTER',
    specialtyTag: '언더독 혁명 · 무한 체력',
    description: '약체·다크호스 팀의 체력과 전술 역습 효율을 끌어올려 4강 기적을 재현합니다.',
    hireCostBp: 100000,
    accent: '#22c55e',
    baseMods: { giantKillerBonus: 2.5, staminaDrainMult: 0.8, lateClutchBonus: 1.5 },
    tacticMatchBonus: { tacticEdgeBonus: 1.2 },
  },
  WENGER: {
    id: 'WENGER',
    name: '아르센 벵거',
    title: '아름다운 무패 패싱 축구',
    nation: '프랑스',
    preferredTactic: 'POSSESSION',
    specialtyTag: '공격 전개 · 판타지 스킬',
    description: '창의적인 원터치 공격과 고유 스킬 발동률·카운터 저항을 동시에 끌어올립니다.',
    hireCostBp: 120000,
    accent: '#dc2626',
    baseMods: { atkBonus: 2.0, skillTriggerBonusPct: 0.09, counterResistPct: 0.06 },
    tacticMatchBonus: { midBonus: 1.5 },
  },
  ZIDANE: {
    id: 'ZIDANE',
    name: '지네딘 지단',
    title: 'UCL 3연패 큰 경기의 화신',
    nation: '프랑스',
    preferredTactic: 'WING_PLAY',
    specialtyTag: '빅매치 클러치 · 조커 감각',
    description: '결정적인 순간 스타들의 스킬 폭발과 후반전·교체 승부수로 트로피를 휩씁니다.',
    hireCostBp: 160000,
    accent: '#e2e8f0',
    baseMods: { skillTriggerBonusPct: 0.08, lateClutchBonus: 2.0, subJokerBonus: 2.0 },
    tacticMatchBonus: { tacticResistPct: 0.25 },
  },
};

export const MANAGER_ORDER: ManagerId[] = [
  'DEFAULT_COACH',
  'FERGUSON',
  'GUARDIOLA',
  'MOURINHO',
  'KLOPP',
  'ANCELOTTI',
  'SIMEONE',
  'HIDDINK',
  'WENGER',
  'ZIDANE',
];

export const MAX_MANAGER_LV = 5;

const UPGRADE_COSTS: Record<number, { bp: number; manuals: number }> = {
  1: { bp: 60000, manuals: 4 },
  2: { bp: 120000, manuals: 8 },
  3: { bp: 220000, manuals: 14 },
  4: { bp: 380000, manuals: 22 },
};

export function getManagerUpgradeCost(curLv: number): { bp: number; manuals: number } | null {
  if (curLv >= MAX_MANAGER_LV) return null;
  return UPGRADE_COSTS[Math.max(1, curLv)] || null;
}

export function getManagerEffectiveMods(
  managerId: ManagerId,
  level: number,
  teamTactic: TacticId
): Partial<SetDeckMatchMods> {
  const def = MANAGERS[managerId] || MANAGERS.DEFAULT_COACH;
  const lv = Math.max(1, Math.min(MAX_MANAGER_LV, Math.round(level || 1)));
  const scale = 1 + (lv - 1) * 0.15;
  const out: Partial<SetDeckMatchMods> = {};

  const pctKeys = new Set<keyof SetDeckMatchMods>([
    'skillTriggerBonusPct',
    'skillCounterBonusPct',
    'counterResistPct',
    'tacticResistPct',
    'tempoBonus',
  ]);

  for (const [k, raw] of Object.entries(def.baseMods) as [keyof SetDeckMatchMods, number][]) {
    if (k === 'staminaDrainMult') {
      const reduction = (1 - raw) * (1 + (lv - 1) * 0.12);
      out.staminaDrainMult = Math.max(0.72, Math.round((1 - reduction) * 100) / 100);
    } else if (pctKeys.has(k)) {
      out[k] = Math.round(raw * scale * 1000) / 1000;
    } else {
      out[k] = Math.round(raw * scale * 10) / 10;
    }
  }

  if (teamTactic === def.preferredTactic) {
    for (const [k, bonus] of Object.entries(def.tacticMatchBonus) as [keyof SetDeckMatchMods, number][]) {
      if (k === 'staminaDrainMult') {
        out.staminaDrainMult = Math.max(0.7, (out.staminaDrainMult ?? 1) * bonus);
      } else {
        out[k] = (out[k] || 0) + bonus;
      }
    }
  }

  return out;
}
