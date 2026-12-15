import { MatchRivalry } from '../types/game';

interface RivalryPairDef {
  id: string;
  a: string;
  b: string;
  name: string;
  subtitle: string;
  bpBonusPct: number;
  bonusGems: number;
}

export const RIVALRIES: RivalryPairDef[] = [
  {
    id: 'EL_CLASICO',
    a: 'RMA',
    b: 'FCB',
    name: '엘 클라시코',
    subtitle: '세계 축구 최대의 라이벌전',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'NORTHWEST_DERBY',
    a: 'MUN',
    b: 'LIV',
    name: '노스웨스트 더비',
    subtitle: '잉글랜드 최다 우승 명문 격돌',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'MANCHESTER_DERBY',
    a: 'MUN',
    b: 'MCI',
    name: '맨체스터 더비',
    subtitle: '맨체스터의 주인을 가리는 혈투',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'NORTH_LONDON_DERBY',
    a: 'ARS',
    b: 'TOT',
    name: '북런던 더비',
    subtitle: '북런던의 자존심 대격돌',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'LONDON_DERBY',
    a: 'ARS',
    b: 'CHE',
    name: '런던 빅 더비',
    subtitle: '런던 패권을 건 전통의 맞대결',
    bpBonusPct: 30,
    bonusGems: 20,
  },
  {
    id: 'WEST_LONDON_BLUE',
    a: 'CHE',
    b: 'TOT',
    name: '런던 라이벌 더비',
    subtitle: '스탬포드 브리지 vs 토트넘 홋스퍼',
    bpBonusPct: 30,
    bonusGems: 20,
  },
  {
    id: 'PL_MODERN_CLASSIC',
    a: 'LIV',
    b: 'MCI',
    name: '프리미어리그 현대 클래식',
    subtitle: '클롭과 과르디올라 시대의 정점 대결',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'PL_TRADITION_CLASH',
    a: 'MUN',
    b: 'ARS',
    name: '90~00년대 PL 전통 클래식',
    subtitle: '퍼거슨 vs 벵거 세기의 명승부 재현',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'TYNE_LONDON_CLASH',
    a: 'NEW',
    b: 'LIV',
    name: '세인트 제임스 클래식',
    subtitle: '전통의 4:3 난타전 명승부 라이벌',
    bpBonusPct: 28,
    bonusGems: 18,
  },
  {
    id: 'MADRID_DERBY',
    a: 'RMA',
    b: 'ATM',
    name: '마드리드 더비',
    subtitle: '스페인 수도 마드리드 패권전',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'DER_KLASSIKER',
    a: 'BAY',
    b: 'BVB',
    name: '데어 클라시커',
    subtitle: '분데스리가 절대 최강자 결정전',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'BUNDES_CHALLENGE',
    a: 'BAY',
    b: 'LEV',
    name: '분데스리가 패권 대결',
    subtitle: '바이에른 왕조 vs 무패 레버쿠젠',
    bpBonusPct: 30,
    bonusGems: 20,
  },
  {
    id: 'REVIER_CLASH',
    a: 'BVB',
    b: 'S04',
    name: '레비어 더비',
    subtitle: '루르 지방 최고의 전통 더비',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'DERBY_DELLA_MADONNINA',
    a: 'INT',
    b: 'ACM',
    name: '델라 마돈니나 (밀라노 더비)',
    subtitle: '산 시로와 주세페 메아차의 혈투',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'DERBY_D_ITALIA',
    a: 'INT',
    b: 'JUV',
    name: '데르비 디탈리아',
    subtitle: '이탈리아 축구를 대표하는 최대 라이벌전',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'SERIE_PRESTIGE',
    a: 'ACM',
    b: 'JUV',
    name: '세리에A 명가 클래식',
    subtitle: '로소네리 vs 비안코네리 황금기 격돌',
    bpBonusPct: 30,
    bonusGems: 20,
  },
  {
    id: 'DERBY_DELLA_CAPITALE',
    a: 'ROM',
    b: 'LAZ',
    name: '데르비 델라 카피탈레 (로마 더비)',
    subtitle: '올림피코 스타디움의 영원한 라이벌전',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'DERBY_DEL_SOLE',
    a: 'JUV',
    b: 'NAP',
    name: '남북 이탈리아 더비',
    subtitle: '토리노와 나폴리의 자존심 대결',
    bpBonusPct: 30,
    bonusGems: 20,
  },
  {
    id: 'LE_CLASSIQUE',
    a: 'PSG',
    b: 'MAR',
    name: '르 클라시크',
    subtitle: '파리와 마르세유의 프랑스 최대 라이벌전',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'LIGUE1_DYNASTY',
    a: 'PSG',
    b: 'LYO',
    name: '리그1 왕조 대결',
    subtitle: '파리 vs 리옹 2000~2020년대 최강 격돌',
    bpBonusPct: 30,
    bonusGems: 20,
  },
  {
    id: 'DE_TOPPER',
    a: 'AJX',
    b: 'PSV',
    name: '데 토퍼르',
    subtitle: '에레디비시 양대 거인의 충돌',
    bpBonusPct: 32,
    bonusGems: 20,
  },
  {
    id: 'O_CLASSICO',
    a: 'BEN',
    b: 'POR',
    name: '오 클라시코',
    subtitle: '포르투갈을 양분하는 최고 명문 라이벌',
    bpBonusPct: 32,
    bonusGems: 20,
  },
  {
    id: 'LISBON_DERBY',
    a: 'BEN',
    b: 'SCP',
    name: '리스본 더비',
    subtitle: '리스본의 왕좌를 건 격돌',
    bpBonusPct: 32,
    bonusGems: 20,
  },
  {
    id: 'HANIL_DERBY',
    a: 'KOR',
    b: 'JPN',
    name: '한일전 라이벌 매치',
    subtitle: '숙명의 아시아 라이벌 정면 대결',
    bpBonusPct: 40,
    bonusGems: 30,
  },
  {
    id: 'SUPERCLASICO_AMERICAS',
    a: 'BRA',
    b: 'ARG',
    name: '수페르클라시코 데 라스 아메리카스',
    subtitle: '삼바 군단 vs 알비셀레스테 세기의 대결',
    bpBonusPct: 38,
    bonusGems: 28,
  },
  {
    id: 'ENG_GER_CLASH',
    a: 'ENG',
    b: 'GER',
    name: '영독 전통 라이벌전',
    subtitle: '축구 종가 vs 전차 군단 숙명의 대결',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'TRANSALPINE_DERBY',
    a: 'FRA',
    b: 'ITA',
    name: '알프스 더비',
    subtitle: '아트 사커 vs 아주리의 유럽 패권전',
    bpBonusPct: 35,
    bonusGems: 25,
  },
  {
    id: 'IBERIAN_DERBY',
    a: 'ESP',
    b: 'POR_NT',
    name: '이베리아 더비',
    subtitle: '무적함대 스페인 vs 포르투갈 기술 대결',
    bpBonusPct: 32,
    bonusGems: 22,
  },
];

export function findMatchRivalry(
  clubA: string,
  clubB: string,
  rankA?: number,
  rankB?: number,
  round?: number
): MatchRivalry | undefined {
  if (!clubA || !clubB) return undefined;

  if (clubA !== clubB) {
    const found = RIVALRIES.find(
      (r) => (r.a === clubA && r.b === clubB) || (r.a === clubB && r.b === clubA)
    );
    if (found) {
      return {
        id: found.id,
        name: found.name,
        subtitle: found.subtitle,
        bpBonusPct: found.bpBonusPct,
        bonusGems: found.bonusGems,
      };
    }
  }

  if ((round ?? 0) >= 6 && rankA && rankB && rankA <= 2 && rankB <= 2) {
    return {
      id: 'TITLE_CLASH',
      name: '1·2위 선두 쟁탈 타이틀 매치',
      subtitle: '승점 6점짜리 디비전 우승 분수령',
      bpBonusPct: 25,
      bonusGems: 15,
      isTitleClash: true,
    };
  }

  return undefined;
}
