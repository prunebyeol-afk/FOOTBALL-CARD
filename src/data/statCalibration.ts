import { CardClass, CardTemplate, PlayerStats, PosGroup, Position, SkillId } from '../types/game';

type StatTuple = [pac: number, sho: number, pas: number, dri: number, def: number, phy: number];
export type CareerBracket = [minYear: number, maxYear: number, ovr: number, stats: StatTuple];

/** Position-weighted OVR calculator accounting for modern tactical sub-archetypes (mezzala, regista, wingback). */
export function calcPositionOvr(pos: Position, s: PlayerStats): number {
  let raw = 80;
  switch (pos) {
    case 'GK':
      raw = s.def * 0.30 + s.pac * 0.22 + s.sho * 0.18 + s.dri * 0.16 + s.phy * 0.08 + s.pas * 0.06;
      break;
    case 'CB':
      raw = Math.max(
        s.def * 0.44 + s.phy * 0.28 + s.pac * 0.14 + s.pas * 0.08 + s.dri * 0.06,
        s.def * 0.56 + s.phy * 0.30 + s.pac * 0.08 + s.pas * 0.04 + s.dri * 0.02
      );
      break;
    case 'LB':
    case 'RB':
      raw = Math.max(
        s.def * 0.31 + s.pac * 0.25 + s.pas * 0.16 + s.dri * 0.15 + s.phy * 0.13,
        s.pac * 0.26 + s.pas * 0.24 + s.def * 0.25 + s.dri * 0.16 + s.phy * 0.09,
        s.pas * 0.38 + s.dri * 0.24 + s.def * 0.18 + s.pac * 0.14 + s.phy * 0.06,
        s.def * 0.38 + s.phy * 0.18 + s.pac * 0.20 + s.pas * 0.14 + s.dri * 0.10
      );
      break;
    case 'CDM':
      raw = Math.max(
        s.def * 0.36 + s.phy * 0.24 + s.pas * 0.22 + s.dri * 0.12 + s.pac * 0.06,
        s.pas * 0.44 + s.dri * 0.28 + s.def * 0.16 + s.sho * 0.07 + s.phy * 0.03 + s.pac * 0.02,
        s.def * 0.40 + s.pas * 0.26 + s.pac * 0.14 + s.dri * 0.14 + s.phy * 0.06
      );
      break;
    case 'CM':
      raw = Math.max(
        s.pas * 0.29 + s.dri * 0.22 + s.def * 0.17 + s.phy * 0.15 + s.sho * 0.10 + s.pac * 0.07,
        s.pas * 0.50 + s.dri * 0.34 + s.sho * 0.08 + s.def * 0.04 + s.phy * 0.02 + s.pac * 0.02,
        s.sho * 0.34 + s.pas * 0.30 + s.dri * 0.16 + s.phy * 0.12 + s.def * 0.05 + s.pac * 0.03,
        s.def * 0.34 + s.phy * 0.30 + s.pas * 0.18 + s.dri * 0.10 + s.pac * 0.08
      );
      break;
    case 'CAM':
      raw = Math.max(
        s.pas * 0.34 + s.dri * 0.34 + s.sho * 0.22 + s.pac * 0.07 + s.phy * 0.03,
        s.sho * 0.36 + s.dri * 0.30 + s.pas * 0.24 + s.pac * 0.07 + s.phy * 0.03
      );
      break;
    case 'LW':
    case 'RW':
      raw = Math.max(
        s.pac * 0.29 + s.dri * 0.32 + s.sho * 0.22 + s.pas * 0.14 + s.phy * 0.03,
        s.dri * 0.32 + s.pas * 0.28 + s.sho * 0.22 + s.pac * 0.15 + s.phy * 0.03,
        s.sho * 0.42 + s.pac * 0.24 + s.dri * 0.22 + s.phy * 0.07 + s.pas * 0.05,
        s.sho * 0.30 + s.pas * 0.30 + s.dri * 0.24 + s.pac * 0.12 + s.phy * 0.04
      );
      break;
    case 'ST':
      raw = Math.max(
        s.sho * 0.40 + s.pac * 0.23 + s.dri * 0.19 + s.phy * 0.12 + s.pas * 0.06,
        s.sho * 0.39 + s.phy * 0.21 + s.dri * 0.17 + s.pac * 0.15 + s.pas * 0.08,
        s.sho * 0.42 + s.pas * 0.18 + s.dri * 0.18 + s.phy * 0.14 + s.pac * 0.08
      );
      break;
  }
  return Math.max(60, Math.min(99, Math.round(raw)));
}

const NATURAL_NEIGHBORS: Record<Position, Position[]> = {
  GK: [],
  CB: ['CDM', 'RB'],
  LB: ['RB', 'CDM'],
  RB: ['LB', 'CDM'],
  CDM: ['CM', 'CB'],
  CM: ['CDM', 'CAM'],
  CAM: ['CM', 'RW'],
  LW: ['RW', 'ST'],
  RW: ['LW', 'ST'],
  ST: ['LW', 'CAM'],
};

/** Returns primary + declared alt positions + natural tactical neighbor roles (max 4, deduplicated). */
export function getNaturalPositionsForOvr(
  tpl: Pick<CardTemplate, 'pos' | 'altPos'>
): Position[] {
  if (tpl.pos === 'GK') return ['GK'];
  const out: Position[] = [tpl.pos];
  for (const p of tpl.altPos) {
    if (!out.includes(p) && p !== 'GK') out.push(p);
  }
  for (const n of NATURAL_NEIGHBORS[tpl.pos] || []) {
    if (out.length >= 4) break;
    if (!out.includes(n)) out.push(n);
  }
  return out;
}

export function getMultiPositionOvrs(
  tpl: Pick<CardTemplate, 'pos' | 'altPos'>,
  stats: PlayerStats
): { pos: Position; ovr: number }[] {
  const positions = getNaturalPositionsForOvr(tpl);
  return positions.map((pos) => ({
    pos,
    ovr: calcPositionOvr(pos, stats),
  }));
}

/** Curated multi-season career arcs: [minYear, maxYear, ovr, [pac, sho, pas, dri, def, phy]] */
export const CAREER_CURVES: Record<string, CareerBracket[]> = {
  messi: [
    [2005, 2007, 85, [94, 80, 81, 93, 28, 59]],
    [2008, 2010, 93, [95, 92, 91, 97, 36, 68]],
    [2011, 2013, 94, [94, 95, 93, 98, 36, 70]],
    [2014, 2016, 94, [91, 95, 94, 98, 34, 69]],
    [2017, 2020, 94, [87, 94, 95, 97, 34, 68]],
    [2021, 2022, 93, [81, 93, 96, 97, 32, 66]],
    [2023, 2023, 92, [79, 92, 96, 97, 32, 66]],
    [2024, 2026, 90, [72, 91, 95, 95, 28, 63]],
  ],
  ronaldo: [
    [2003, 2005, 86, [95, 78, 79, 93, 34, 72]],
    [2006, 2008, 92, [96, 92, 83, 95, 36, 84]],
    [2009, 2012, 93, [95, 95, 83, 93, 36, 86]],
    [2013, 2015, 94, [94, 96, 84, 92, 35, 87]],
    [2016, 2018, 93, [88, 96, 82, 87, 35, 87]],
    [2019, 2026, 90, [82, 94, 79, 83, 34, 84]],
  ],
  modric: [
    [2008, 2015, 89, [79, 77, 92, 91, 74, 70]],
    [2016, 2019, 92, [76, 80, 95, 94, 75, 71]],
    [2020, 2026, 89, [68, 78, 95, 92, 71, 67]],
  ],
  kroos: [
    [2010, 2014, 88, [69, 84, 92, 84, 72, 72]],
    [2015, 2019, 90, [62, 83, 95, 85, 75, 72]],
    [2020, 2026, 90, [56, 82, 97, 85, 73, 69]],
  ],
  busquets: [
    [2008, 2014, 88, [64, 65, 90, 86, 89, 81]],
    [2015, 2019, 89, [56, 65, 91, 86, 90, 80]],
    [2020, 2026, 85, [46, 62, 90, 84, 85, 76]],
  ],
  xavi: [
    [2005, 2007, 89, [72, 75, 94, 90, 68, 66]],
    [2008, 2012, 92, [68, 76, 97, 92, 68, 66]],
    [2013, 2016, 89, [60, 74, 96, 90, 65, 62]],
  ],
  iniesta: [
    [2006, 2009, 89, [82, 76, 92, 94, 62, 63]],
    [2010, 2015, 92, [81, 80, 95, 96, 63, 64]],
    [2016, 2018, 89, [71, 76, 94, 94, 60, 60]],
  ],
  pirlo: [
    [2003, 2008, 90, [69, 82, 96, 89, 71, 65]],
    [2009, 2016, 90, [58, 82, 97, 89, 68, 62]],
  ],
  sergioramos: [
    [2006, 2011, 87, [88, 69, 77, 78, 86, 86]],
    [2012, 2018, 91, [82, 72, 78, 76, 93, 91]],
    [2019, 2026, 89, [71, 72, 77, 74, 91, 89]],
  ],
  ramos: [
    [2006, 2011, 87, [88, 69, 77, 78, 86, 86]],
    [2012, 2018, 91, [82, 72, 78, 76, 93, 91]],
    [2019, 2026, 89, [71, 72, 77, 74, 91, 89]],
  ],
  kane: [
    [2015, 2019, 89, [73, 93, 80, 82, 42, 85]],
    [2020, 2022, 90, [69, 94, 88, 84, 44, 85]],
    [2023, 2026, 91, [66, 95, 89, 85, 44, 85]],
  ],
  lewandowski: [
    [2011, 2014, 88, [84, 90, 76, 85, 42, 85]],
    [2015, 2021, 92, [80, 95, 80, 88, 43, 88]],
    [2022, 2026, 89, [71, 93, 79, 85, 42, 85]],
  ],
  benzema: [
    [2008, 2013, 86, [86, 86, 78, 86, 38, 79]],
    [2014, 2018, 88, [80, 88, 82, 87, 38, 80]],
    [2019, 2026, 92, [77, 94, 87, 90, 39, 82]],
  ],
  mbappe: [
    [2016, 2018, 89, [96, 86, 78, 91, 36, 74]],
    [2019, 2026, 92, [98, 92, 83, 94, 36, 78]],
  ],
  haaland: [
    [2020, 2026, 91, [90, 95, 69, 81, 43, 92]],
  ],
  son: [
    [2015, 2019, 87, [92, 88, 80, 87, 42, 72]],
    [2020, 2026, 89, [89, 92, 83, 88, 42, 74]],
  ],
  salah: [
    [2017, 2021, 90, [94, 90, 83, 91, 44, 78]],
    [2022, 2026, 90, [88, 91, 86, 91, 44, 79]],
  ],
  rooney: [
    [2005, 2010, 90, [88, 91, 84, 88, 56, 89]],
    [2011, 2016, 88, [77, 90, 87, 85, 58, 86]],
  ],
  vandijk: [
    [2018, 2021, 91, [83, 62, 80, 75, 94, 94]],
    [2022, 2026, 90, [78, 60, 81, 74, 93, 93]],
  ],
  debruyne: [
    [2015, 2019, 90, [79, 87, 94, 88, 60, 78]],
    [2020, 2026, 91, [72, 89, 96, 88, 62, 78]],
  ],
  rodri: [
    [2020, 2026, 91, [67, 81, 92, 85, 90, 89]],
  ],
  kante: [
    [2015, 2021, 90, [84, 68, 81, 84, 92, 87]],
    [2022, 2026, 86, [77, 67, 81, 83, 88, 82]],
  ],
  trent: [
    [2018, 2026, 87, [79, 73, 93, 82, 76, 72]],
  ],
  fabregas: [
    [2006, 2010, 88, [74, 78, 93, 88, 64, 69]],
    [2011, 2016, 88, [64, 79, 94, 87, 63, 68]],
  ],
  davidsilva: [
    [2010, 2014, 89, [81, 78, 93, 93, 46, 62]],
    [2015, 2020, 90, [70, 78, 95, 94, 48, 62]],
  ],
  ozil: [
    [2010, 2016, 89, [79, 77, 94, 91, 36, 59]],
    [2017, 2020, 86, [70, 75, 93, 90, 34, 56]],
  ],
  riquelme: [
    [2004, 2010, 89, [63, 83, 95, 93, 36, 69]],
  ],
  scholes: [
    [1998, 2005, 88, [73, 87, 92, 86, 68, 75]],
    [2006, 2012, 88, [60, 87, 94, 85, 68, 74]],
  ],
  carrick: [
    [2007, 2014, 85, [62, 73, 89, 81, 84, 79]],
  ],
  jorginho: [
    [2018, 2023, 86, [58, 69, 90, 85, 81, 71]],
  ],
  suarez: [
    [2010, 2016, 91, [85, 93, 82, 91, 44, 83]],
    [2017, 2024, 88, [72, 92, 81, 86, 40, 81]],
  ],
  neymar: [
    [2011, 2014, 88, [94, 83, 81, 94, 34, 61]],
    [2015, 2019, 92, [93, 88, 87, 96, 36, 64]],
    [2020, 2026, 90, [86, 87, 90, 96, 34, 62]],
  ],
  robben: [
    [2004, 2009, 87, [94, 84, 80, 91, 34, 66]],
    [2010, 2016, 91, [92, 89, 83, 94, 34, 67]],
  ],
  bale: [
    [2007, 2009, 82, [91, 70, 77, 81, 76, 77]],
    [2011, 2018, 90, [95, 89, 84, 88, 54, 81]],
    [2019, 2023, 85, [82, 88, 83, 85, 48, 76]],
  ],
  hazard: [
    [2012, 2019, 91, [91, 85, 87, 95, 36, 69]],
  ],
  dimaria: [
    [2011, 2016, 88, [91, 82, 89, 91, 62, 69]],
    [2017, 2024, 88, [82, 83, 90, 91, 46, 67]],
  ],
  ibrahimovic: [
    [2006, 2013, 90, [82, 92, 81, 89, 36, 91]],
    [2014, 2022, 89, [71, 93, 81, 86, 34, 90]],
  ],
  drogba: [
    [2004, 2013, 90, [85, 92, 74, 83, 44, 94]],
  ],
  terry: [
    [2004, 2012, 89, [69, 55, 76, 70, 92, 91]],
    [2013, 2017, 87, [58, 53, 75, 68, 91, 88]],
  ],
  chiellini: [
    [2004, 2008, 84, [82, 54, 72, 74, 85, 86]],
    [2011, 2022, 89, [70, 50, 68, 67, 93, 91]],
  ],
  thiagosilva: [
    [2011, 2017, 90, [80, 56, 81, 77, 93, 86]],
    [2018, 2025, 87, [66, 54, 81, 76, 91, 83]],
  ],
  maldini: [
    [2002, 2008, 91, [84, 56, 83, 79, 95, 87]],
  ],
  muller: [
    [2010, 2016, 88, [82, 87, 86, 84, 56, 75]],
    [2017, 2024, 88, [70, 86, 91, 84, 55, 72]],
  ],
  gerrard: [
    [2004, 2011, 90, [82, 90, 90, 84, 80, 88]],
    [2012, 2015, 86, [68, 87, 91, 82, 76, 82]],
  ],
  lampard: [
    [2004, 2013, 89, [73, 90, 89, 83, 74, 82]],
  ],
  pepe: [
    [2010, 2016, 87, [80, 52, 71, 69, 90, 91]],
    [2017, 2024, 87, [71, 50, 72, 68, 91, 88]],
  ],
  marcelo: [
    [2011, 2019, 88, [85, 75, 85, 92, 80, 77]],
  ],
  rcarlos: [
    [2000, 2006, 90, [94, 88, 85, 85, 82, 86]],
  ],
  walker: [
    [2017, 2024, 86, [94, 62, 78, 79, 85, 86]],
  ],
  hakimi: [
    [2019, 2026, 86, [95, 74, 81, 84, 79, 78]],
  ],
  alphonsodavies: [
    [2019, 2026, 85, [96, 68, 78, 87, 77, 77]],
  ],
  ribery: [
    [2006, 2015, 90, [91, 84, 87, 94, 44, 69]],
  ],
  henry: [
    [2000, 2007, 92, [95, 93, 84, 93, 39, 82]],
    [2008, 2010, 89, [88, 91, 84, 90, 38, 80]],
  ],
  vieira: [
    [2000, 2007, 90, [83, 78, 86, 84, 89, 92]],
  ],
  beckham: [
    [2000, 2007, 89, [77, 88, 96, 84, 62, 74]],
  ],
  park: [
    [2002, 2012, 85, [86, 75, 82, 83, 76, 88]],
  ],
  aguero: [
    [2011, 2020, 90, [88, 93, 79, 91, 34, 76]],
  ],
  vanpersie: [
    [2007, 2009, 88, [86, 89, 83, 88, 36, 75]],
    [2010, 2013, 91, [81, 95, 85, 87, 36, 78]],
    [2014, 2016, 88, [73, 93, 84, 84, 35, 76]],
  ],
  inzaghi: [
    [2002, 2008, 86, [83, 94, 68, 78, 36, 67]],
  ],
  berbatov: [
    [2007, 2012, 86, [74, 89, 84, 91, 38, 77]],
  ],
  timowerner: [
    [2019, 2020, 88, [96, 89, 75, 86, 42, 73]],
    [2021, 2026, 84, [95, 83, 74, 83, 44, 72]],
  ],
  ftorres: [
    [2007, 2010, 89, [93, 91, 75, 87, 36, 81]],
    [2011, 2016, 85, [85, 86, 74, 83, 36, 79]],
  ],
  etoo: [
    [2005, 2011, 90, [94, 91, 77, 88, 42, 80]],
  ],
  totti: [
    [2000, 2008, 90, [81, 91, 93, 91, 42, 79]],
    [2009, 2014, 87, [66, 90, 93, 88, 38, 76]],
  ],
  delpiero: [
    [2001, 2009, 89, [80, 91, 88, 92, 36, 68]],
  ],
  kaka: [
    [2004, 2009, 92, [93, 88, 89, 94, 42, 76]],
  ],
  ronaldinho: [
    [2002, 2007, 93, [92, 88, 91, 97, 38, 75]],
  ],
  sneijder: [
    [2008, 2012, 90, [81, 88, 93, 89, 54, 70]],
  ],
  vidic: [
    [2006, 2013, 89, [75, 55, 71, 68, 92, 94]],
  ],
  ferdinand: [
    [2005, 2013, 89, [84, 54, 79, 75, 91, 88]],
  ],
  nesta: [
    [2002, 2009, 90, [80, 50, 74, 72, 94, 88]],
  ],
  cannavaro: [
    [2005, 2009, 90, [82, 48, 72, 71, 94, 86]],
  ],
  puyol: [
    [2005, 2012, 89, [79, 52, 75, 72, 93, 92]],
  ],
  lahm: [
    [2006, 2017, 89, [85, 62, 87, 86, 90, 71]],
  ],
  cafu: [
    [2002, 2006, 89, [91, 67, 85, 85, 86, 83]],
  ],
  ashleycole: [
    [2003, 2012, 87, [88, 60, 80, 83, 88, 80]],
  ],
  robertson: [
    [2018, 2024, 86, [87, 63, 85, 82, 84, 81]],
  ],
  casemiro: [
    [2016, 2023, 88, [66, 76, 81, 77, 90, 91]],
  ],
  makelele: [
    [2000, 2008, 88, [78, 56, 81, 79, 91, 88]],
  ],
  xabialonso: [
    [2005, 2014, 88, [64, 80, 94, 83, 84, 79]],
  ],
  kimmich: [
    [2019, 2026, 89, [73, 76, 91, 86, 85, 80]],
  ],
  verratti: [
    [2012, 2017, 87, [73, 62, 89, 92, 81, 69]],
    [2018, 2024, 87, [66, 64, 91, 93, 83, 68]],
  ],
  bellingham: [
    [2022, 2026, 90, [82, 87, 87, 91, 78, 86]],
  ],
  fvalverde: [
    [2021, 2026, 89, [89, 85, 87, 86, 82, 86]],
  ],
  dzeko: [
    [2008, 2014, 86, [76, 88, 76, 80, 44, 86]],
    [2015, 2023, 86, [66, 90, 78, 79, 44, 86]],
  ],
  giroud: [
    [2012, 2024, 84, [58, 88, 76, 75, 42, 88]],
  ],
  carrick_extra: [
    [2006, 2015, 85, [62, 73, 89, 81, 84, 79]],
  ],
  buffon: [
    [2003, 2009, 91, [90, 88, 76, 88, 93, 90]],
    [2010, 2019, 90, [86, 87, 75, 90, 91, 89]],
  ],
  neuer: [
    [2010, 2018, 92, [91, 88, 91, 90, 93, 90]],
    [2019, 2026, 90, [86, 86, 90, 89, 91, 88]],
  ],
  casillas: [
    [2002, 2014, 90, [91, 85, 76, 87, 93, 84]],
  ],
  cech: [
    [2004, 2015, 89, [87, 88, 74, 89, 91, 89]],
  ],
  courtois: [
    [2014, 2026, 90, [86, 89, 76, 89, 92, 90]],
  ],
  alisson: [
    [2018, 2026, 90, [88, 86, 86, 89, 91, 87]],
  ],
  ederson: [
    [2017, 2026, 88, [86, 82, 93, 85, 87, 84]],
  ],
  vandersar: [
    [2005, 2011, 89, [86, 87, 81, 88, 90, 88]],
  ],
  kahn: [
    [2000, 2006, 91, [88, 87, 73, 89, 94, 93]],
  ],
  // === EXPANDED MULTI-YEAR ARCS (+41 STARS) ===
  danialves: [
    [2008, 2013, 89, [91, 74, 86, 88, 82, 78]],
    [2014, 2019, 87, [84, 74, 88, 87, 81, 75]],
  ],
  hummels: [
    [2010, 2016, 88, [74, 58, 83, 76, 91, 88]],
    [2017, 2025, 87, [63, 56, 84, 75, 92, 87]],
  ],
  raul: [
    [1999, 2004, 91, [86, 94, 85, 90, 42, 75]],
    [2005, 2012, 88, [74, 92, 84, 85, 42, 73]],
  ],
  davidvilla: [
    [2007, 2011, 90, [89, 93, 81, 89, 36, 72]],
    [2012, 2015, 85, [79, 90, 79, 85, 35, 69]],
  ],
  griezmann: [
    [2015, 2019, 90, [87, 91, 86, 90, 48, 72]],
    [2020, 2025, 89, [78, 89, 89, 90, 56, 72]],
  ],
  saka: [
    [2021, 2022, 86, [89, 80, 82, 88, 56, 72]],
    [2023, 2026, 89, [88, 86, 86, 91, 58, 76]],
  ],
  boateng: [
    [2010, 2016, 89, [84, 54, 80, 74, 91, 91]],
    [2017, 2022, 84, [71, 52, 81, 72, 87, 86]],
  ],
  carvajal: [
    [2013, 2018, 86, [87, 62, 81, 82, 85, 82]],
    [2019, 2025, 87, [83, 64, 83, 82, 88, 83]],
  ],
  gotze: [
    [2010, 2015, 87, [85, 81, 86, 92, 46, 67]],
    [2016, 2022, 83, [74, 79, 86, 88, 48, 66]],
  ],
  lautaro: [
    [2020, 2022, 87, [86, 88, 75, 86, 46, 83]],
    [2023, 2026, 90, [85, 92, 78, 88, 48, 85]],
  ],
  gundogan: [
    [2011, 2014, 85, [76, 78, 87, 86, 76, 74]],
    [2015, 2025, 88, [69, 84, 90, 89, 75, 73]],
  ],
  emimartinez: [
    [2020, 2021, 86, [85, 85, 79, 86, 88, 85]],
    [2022, 2026, 88, [87, 86, 82, 88, 91, 88]],
  ],
  arturovidal: [
    [2011, 2017, 89, [78, 84, 83, 82, 88, 92]],
    [2018, 2023, 84, [66, 80, 81, 79, 86, 89]],
  ],
  kimminjae: [
    [2021, 2023, 88, [86, 46, 74, 72, 91, 90]],
    [2024, 2026, 86, [85, 45, 73, 71, 88, 88]],
  ],
  mandzukic: [
    [2012, 2015, 86, [81, 88, 73, 78, 52, 89]],
    [2016, 2020, 84, [75, 86, 75, 77, 56, 89]],
  ],
  pique: [
    [2008, 2015, 88, [75, 56, 81, 76, 91, 89]],
    [2016, 2022, 88, [63, 55, 82, 75, 91, 88]],
  ],
  evra: [
    [2003, 2010, 86, [89, 60, 80, 82, 85, 81]],
    [2011, 2016, 85, [80, 58, 80, 80, 86, 80]],
  ],
  r9: [
    [1997, 2002, 93, [96, 95, 81, 96, 32, 84]],
    [2003, 2008, 90, [86, 94, 80, 91, 30, 83]],
  ],
  deco: [
    [2002, 2006, 90, [79, 82, 92, 91, 66, 72]],
  ],
  reus: [
    [2012, 2016, 88, [91, 87, 85, 89, 44, 67]],
    [2017, 2021, 89, [83, 89, 89, 90, 44, 68]],
    [2022, 2025, 84, [71, 86, 88, 86, 42, 65]],
  ],
  donnarumma: [
    [2020, 2026, 89, [88, 85, 74, 88, 93, 89]],
  ],
  godin: [
    [2010, 2018, 89, [73, 49, 71, 68, 93, 91]],
  ],
  schweinsteiger: [
    [2004, 2008, 84, [83, 80, 84, 84, 68, 81]],
    [2010, 2015, 89, [74, 84, 89, 84, 84, 87]],
  ],
  marquinhos: [
    [2017, 2021, 87, [84, 54, 79, 77, 90, 84]],
    [2022, 2026, 88, [81, 54, 81, 78, 91, 85]],
  ],
  alaba: [
    [2012, 2018, 87, [86, 76, 84, 84, 85, 80]],
    [2019, 2024, 87, [79, 74, 86, 82, 88, 81]],
  ],
  figo: [
    [2000, 2004, 90, [87, 83, 90, 93, 44, 76]],
    [2005, 2008, 87, [77, 81, 91, 90, 44, 74]],
  ],
  shevchenko: [
    [2002, 2006, 91, [91, 94, 79, 89, 38, 82]],
  ],
  cavani: [
    [2010, 2018, 89, [84, 91, 74, 81, 52, 87]],
  ],
  tevez: [
    [2007, 2016, 88, [86, 90, 82, 89, 48, 85]],
  ],
  higuain: [
    [2011, 2018, 88, [81, 92, 76, 85, 36, 81]],
  ],
  jamesrodriguez: [
    [2010, 2019, 87, [78, 87, 91, 89, 46, 69]],
  ],
  sterling: [
    [2013, 2022, 87, [94, 82, 80, 90, 44, 67]],
  ],
  eriksen: [
    [2016, 2022, 87, [73, 83, 93, 86, 54, 66]],
  ],
  mascherano: [
    [2010, 2016, 87, [76, 58, 80, 76, 91, 87]],
  ],
  navas: [
    [2015, 2021, 88, [90, 85, 76, 88, 91, 80]],
  ],
  carvalho: [
    [2003, 2010, 88, [80, 48, 76, 75, 92, 85]],
  ],
  diegocosta: [
    [2013, 2017, 88, [84, 90, 70, 81, 46, 93]],
  ],
  coman: [
    [2015, 2025, 85, [94, 77, 80, 89, 38, 66]],
  ],
  barzagli: [
    [2008, 2018, 87, [77, 44, 70, 68, 92, 87]],
  ],
  lucio: [
    [2001, 2011, 88, [82, 62, 76, 76, 91, 93]],
  ],
  bonucci: [
    [2011, 2022, 87, [72, 56, 85, 75, 90, 86]],
  ],
  gattuso: [
    [2002, 2011, 85, [76, 62, 75, 73, 90, 92]],
  ],
  nedved: [
    [1999, 2005, 90, [87, 90, 90, 90, 62, 86]],
  ],
  giggs: [
    [1990, 1995, 88, [94, 79, 85, 92, 44, 68]],
    [1996, 2001, 91, [94, 83, 89, 95, 48, 71]],
    [2002, 2006, 89, [88, 82, 91, 92, 54, 72]],
    [2007, 2012, 87, [76, 80, 92, 88, 60, 72]],
  ],
  seedorf: [
    [1992, 1996, 86, [84, 82, 86, 86, 75, 84]],
    [1997, 2001, 88, [83, 86, 89, 88, 76, 87]],
    [2002, 2007, 90, [79, 88, 92, 90, 77, 88]],
    [2008, 2013, 86, [68, 86, 90, 86, 72, 84]],
  ],
  javierzanetti: [
    [1995, 1999, 89, [88, 68, 84, 86, 88, 88]],
    [2000, 2005, 91, [88, 70, 87, 88, 91, 90]],
    [2006, 2010, 89, [84, 72, 88, 87, 90, 89]],
    [2011, 2014, 85, [76, 68, 86, 84, 87, 85]],
  ],
  derossi: [
    [2002, 2005, 85, [76, 74, 84, 80, 85, 86]],
    [2006, 2011, 89, [74, 81, 88, 83, 89, 91]],
    [2012, 2015, 88, [68, 79, 88, 81, 89, 89]],
    [2016, 2019, 85, [60, 75, 87, 79, 87, 85]],
  ],
  bergkamp: [
    [1990, 1994, 88, [83, 88, 88, 90, 40, 74]],
    [1995, 2000, 92, [80, 91, 94, 94, 42, 75]],
    [2001, 2006, 88, [70, 86, 93, 90, 42, 72]],
  ],
  ballack: [
    [1998, 2002, 90, [78, 88, 89, 85, 81, 90]],
    [2003, 2007, 91, [76, 90, 91, 86, 82, 92]],
    [2008, 2012, 87, [66, 85, 89, 81, 81, 88]],
  ],
  davids: [
    [1991, 1996, 86, [86, 72, 82, 86, 84, 87]],
    [1997, 2002, 90, [88, 77, 86, 89, 90, 92]],
    [2003, 2007, 85, [78, 73, 84, 85, 86, 87]],
  ],
  degea: [
    [2010, 2012, 82, [82, 79, 75, 81, 84, 76]],
    [2013, 2015, 87, [87, 83, 76, 86, 90, 82]],
    [2016, 2018, 91, [90, 86, 77, 90, 94, 86]],
    [2019, 2024, 86, [85, 82, 73, 85, 89, 82]],
  ],
  lloris: [
    [2008, 2012, 88, [88, 84, 74, 87, 90, 84]],
    [2013, 2019, 87, [87, 83, 73, 86, 90, 83]],
    [2020, 2024, 84, [84, 81, 71, 84, 86, 80]],
  ],
  fowler: [
    [1992, 1995, 85, [85, 88, 72, 83, 34, 73]],
    [1996, 2002, 89, [85, 92, 77, 87, 36, 77]],
    [2003, 2008, 81, [73, 84, 75, 79, 34, 73]],
  ],
  seaman: [
    [1990, 1995, 88, [87, 88, 75, 88, 89, 88]],
    [1996, 2000, 89, [88, 89, 76, 90, 90, 89]],
    [2001, 2005, 85, [83, 86, 74, 86, 85, 85]],
  ],
  costacurta: [
    [1990, 1996, 89, [78, 50, 77, 74, 91, 86]],
    [1997, 2001, 85, [72, 48, 76, 72, 88, 83]],
    [2002, 2004, 83, [73, 48, 77, 72, 86, 82]],
  ],
  garyneville: [
    [1994, 1997, 84, [82, 56, 78, 75, 84, 82]],
    [1998, 2004, 86, [81, 58, 82, 77, 87, 85]],
    [2005, 2011, 83, [72, 55, 81, 74, 86, 82]],
  ],
  hierro: [
    [1990, 1995, 89, [74, 74, 84, 75, 90, 90]],
    [1996, 1999, 90, [73, 73, 85, 74, 92, 91]],
    [2000, 2004, 87, [63, 70, 84, 71, 90, 89]],
  ],
  desailly: [
    [1992, 1997, 89, [81, 60, 77, 75, 91, 93]],
    [1998, 2001, 90, [79, 56, 75, 73, 92, 94]],
    [2002, 2005, 84, [69, 52, 72, 69, 87, 88]],
  ],
  solcampbell: [
    [1992, 1997, 86, [82, 48, 66, 66, 87, 92]],
    [1998, 2004, 90, [83, 50, 70, 68, 91, 95]],
    [2005, 2007, 87, [75, 48, 68, 66, 89, 92]],
  ],
  zeroberto: [
    [1996, 2001, 88, [89, 78, 86, 90, 73, 82]],
    [2002, 2006, 88, [86, 78, 88, 90, 76, 83]],
    [2007, 2010, 86, [79, 76, 87, 87, 79, 82]],
  ],
  frankdeboer: [
    [1990, 1997, 88, [76, 66, 86, 78, 89, 85]],
    [1998, 2004, 87, [70, 65, 87, 77, 89, 84]],
  ],
  ledleyking: [
    [1998, 2003, 85, [80, 48, 72, 70, 86, 86]],
    [2004, 2010, 88, [80, 50, 75, 72, 90, 88]],
    [2011, 2013, 83, [68, 46, 74, 68, 87, 84]],
  ],
  carragher: [
    [1996, 2001, 84, [79, 50, 74, 72, 86, 86]],
    [2002, 2008, 87, [72, 46, 71, 66, 90, 88]],
    [2009, 2014, 82, [60, 44, 70, 64, 86, 85]],
  ],
  albelda: [
    [1997, 2000, 85, [72, 62, 80, 75, 86, 87]],
    [2001, 2007, 87, [70, 64, 82, 76, 89, 89]],
    [2008, 2014, 82, [60, 60, 80, 73, 85, 84]],
  ],
  ulffkirsten: [
    [1990, 1998, 88, [82, 91, 68, 80, 40, 86]],
    [1999, 2003, 84, [73, 87, 68, 76, 38, 84]],
  ],
  lacazette: [
    [2011, 2013, 85, [87, 84, 74, 84, 40, 74]],
    [2014, 2017, 88, [87, 89, 77, 86, 40, 77]],
    [2018, 2021, 84, [77, 85, 78, 82, 44, 78]],
    [2022, 2025, 84, [70, 86, 80, 82, 44, 79]],
  ],
  vertonghen: [
    [2005, 2012, 86, [77, 62, 79, 75, 87, 86]],
    [2013, 2019, 87, [74, 60, 80, 75, 89, 87]],
    [2020, 2022, 84, [64, 58, 79, 72, 87, 85]],
  ],
  daleyblind: [
    [2008, 2014, 85, [76, 62, 86, 81, 84, 77]],
    [2015, 2018, 84, [72, 60, 87, 80, 85, 78]],
    [2019, 2025, 84, [63, 60, 88, 81, 85, 77]],
  ],
  coupet: [
    [1991, 1997, 86, [87, 84, 73, 85, 88, 81]],
    [1998, 2007, 89, [89, 87, 76, 88, 91, 85]],
    [2008, 2012, 81, [81, 80, 72, 82, 83, 79]],
  ],
  panucci: [
    [1993, 1998, 85, [82, 62, 78, 77, 86, 84]],
    [1999, 2004, 86, [79, 64, 80, 78, 87, 86]],
    [2005, 2009, 83, [71, 64, 79, 75, 85, 84]],
  ],
  gabi: [
    [2001, 2008, 79, [70, 66, 79, 74, 78, 79]],
    [2009, 2018, 85, [67, 71, 84, 79, 86, 86]],
  ],
  koke: [
    [2011, 2013, 83, [74, 72, 85, 81, 74, 76]],
    [2014, 2019, 87, [72, 76, 89, 84, 81, 82]],
    [2020, 2025, 85, [64, 73, 88, 82, 83, 82]],
  ],
  szczesny: [
    [2010, 2014, 83, [83, 79, 73, 82, 86, 81]],
    [2015, 2021, 87, [86, 84, 75, 86, 89, 85]],
    [2022, 2026, 85, [83, 83, 74, 86, 87, 84]],
  ],
  aubameyang: [
    [2013, 2015, 84, [95, 82, 72, 82, 38, 70]],
    [2016, 2019, 89, [95, 89, 75, 84, 38, 74]],
    [2020, 2023, 85, [87, 86, 74, 81, 38, 72]],
  ],
  anelka: [
    [1997, 2001, 85, [92, 84, 72, 85, 34, 74]],
    [2002, 2007, 86, [89, 86, 75, 86, 36, 77]],
    [2008, 2012, 86, [83, 87, 79, 86, 38, 78]],
  ],
  malouda: [
    [1999, 2003, 85, [87, 78, 82, 86, 52, 76]],
    [2004, 2011, 87, [85, 82, 85, 88, 56, 80]],
  ],
  juninho: [
    [1997, 2005, 91, [78, 89, 94, 90, 58, 74]],
    [2006, 2009, 89, [72, 88, 93, 88, 58, 73]],
  ],
  vieri: [
    [1997, 2004, 90, [85, 93, 72, 83, 40, 93]],
    [2005, 2009, 82, [71, 86, 70, 77, 38, 88]],
  ],
  hyypia: [
    [1999, 2006, 87, [74, 54, 74, 70, 89, 91]],
    [2007, 2011, 80, [62, 50, 72, 66, 84, 86]],
  ],
  havertz: [
    [2016, 2021, 83, [81, 81, 83, 84, 54, 74]],
    [2022, 2025, 85, [81, 86, 81, 84, 56, 80]],
  ],
  parejo: [
    [2011, 2017, 85, [64, 79, 88, 84, 72, 73]],
    [2018, 2022, 86, [58, 80, 90, 84, 74, 74]],
  ],
  pjanic: [
    [2008, 2015, 86, [72, 80, 89, 86, 68, 70]],
    [2016, 2021, 86, [65, 79, 90, 85, 79, 73]],
  ],
  mkhitaryan: [
    [2013, 2020, 85, [83, 81, 85, 86, 58, 72]],
    [2021, 2025, 84, [72, 77, 86, 84, 74, 74]],
  ],
  handanovic: [
    [2012, 2017, 86, [86, 83, 73, 86, 88, 84]],
    [2018, 2023, 86, [85, 84, 74, 87, 88, 85]],
  ],
  canizares: [
    [1998, 2004, 89, [90, 86, 75, 88, 91, 85]],
    [2005, 2008, 85, [86, 83, 74, 85, 87, 82]],
  ],
  berndschneider: [
    [1998, 2004, 86, [83, 81, 88, 87, 64, 74]],
    [2005, 2009, 82, [76, 78, 86, 84, 62, 71]],
  ],
};

function clampStat(v: number, min = 30, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function getSignatureKeys(pos: Position, skillId: SkillId, stats: PlayerStats): (keyof PlayerStats)[] {
  const keys: (keyof PlayerStats)[] = (['pac', 'sho', 'pas', 'dri', 'def', 'phy'] as (keyof PlayerStats)[])
    .slice()
    .sort((a, b) => stats[b] - stats[a]);
  // Prioritize skill-relevant attribute if tied or near top
  const skillBoost: Partial<Record<SkillId, keyof PlayerStats>> = {
    LINE_BREAKER: 'pac',
    FINESSE_CURVE: 'sho',
    TARGET_HEADER: 'phy',
    CRACK_DRIBBLE: 'dri',
    KILL_PASS: 'pas',
    PRESS_RESIST: 'dri',
    ENGINE_B2B: 'phy',
    BACKSPACE_COVER: 'def',
    AERIAL_FORTRESS: 'def',
    MID_VACUUM: 'def',
    SUPER_SAVE: 'def',
    SWEEPER_KEEPER: 'pas',
  };
  const pref = skillBoost[skillId];
  if (pref && !keys.slice(0, 3).includes(pref) && stats[pref] >= 70) {
    return [keys[0], keys[1], pref];
  }
  if (pos === 'GK' && !keys.slice(0, 2).includes('def')) {
    return ['def', 'pac', 'dri'];
  }
  return keys.slice(0, 3);
}

function polarizeOutfieldRole(tpl: CardTemplate, stats: PlayerStats): PlayerStats {
  const s: PlayerStats = { ...stats };
  const isB2b = tpl.skillId === 'ENGINE_B2B';
  const isPlaymakerSkill = tpl.skillId === 'KILL_PASS' || tpl.skillId === 'PRESS_RESIST';

  if (tpl.pos === 'ST') {
    s.def = Math.min(s.def, 48);
    s.sho = clampStat(s.sho + 2);
    if (s.phy < 78) s.phy = clampStat(s.phy - 2);
    if (tpl.skillId === 'TARGET_HEADER') {
      s.phy = clampStat(s.phy + 3);
      if (s.pac >= 78 && tpl.ovr < 89) s.pac = clampStat(s.pac - 3);
    }
  } else if (tpl.pos === 'LW' || tpl.pos === 'RW') {
    s.def = Math.min(s.def, isB2b ? 56 : 48);
    if (s.phy <= 75) s.phy = clampStat(s.phy - 3);
    if (s.pac >= 85) s.pac = clampStat(s.pac + 1);
    if (s.dri >= 84) s.dri = clampStat(s.dri + 1);
  } else if (tpl.pos === 'CAM') {
    s.def = Math.min(s.def, isB2b ? 62 : 52);
    if (s.phy <= 74) s.phy = clampStat(s.phy - 4);
    s.pas = clampStat(s.pas + 2);
    s.dri = clampStat(s.dri + 2);
  } else if (tpl.pos === 'CB') {
    s.sho = Math.min(s.sho, 62);
    s.def = clampStat(s.def + 2);
    s.phy = clampStat(s.phy + 2);
    if (s.dri >= 76) s.dri = clampStat(s.dri - 2);
  } else if (tpl.pos === 'LB' || tpl.pos === 'RB') {
    s.sho = Math.min(s.sho, 72);
    if (s.pac >= 84) s.pac = clampStat(s.pac + 1);
  } else if (tpl.pos === 'CDM') {
    if (s.sho > 78 && tpl.skillId !== 'FINESSE_CURVE') s.sho = clampStat(s.sho - 3);
    if (isPlaymakerSkill && s.pac < 78) {
      s.pac = clampStat(Math.min(72, s.pac - 4));
      s.pas = clampStat(s.pas + 2);
    } else {
      s.def = clampStat(s.def + 2);
      s.phy = clampStat(s.phy + 2);
    }
  } else if (tpl.pos === 'CM') {
    if (isPlaymakerSkill && s.pac <= 77) {
      s.pac = clampStat(Math.min(72, s.pac - 4));
      s.pas = clampStat(s.pas + 2);
      if (s.def < 76) s.def = clampStat(s.def - 4);
    } else if (tpl.skillId === 'FINESSE_CURVE') {
      s.def = clampStat(s.def - 3);
      s.sho = clampStat(s.sho + 2);
    }
  }

  // Ensure clear identity & avoid overly flat cards unless pure ENGINE_B2B
  const vals = Object.values(s);
  const spread = Math.max(...vals) - Math.min(...vals);
  if (spread <= 20 && (!isB2b || spread <= 15)) {
    const ordered = (['pac', 'sho', 'pas', 'dri', 'def', 'phy'] as (keyof PlayerStats)[])
      .slice()
      .sort((a, b) => s[b] - s[a]);
    const topK = ordered[0];
    const secK = ordered[1];
    const botK = ordered[ordered.length - 1];
    s[topK] = clampStat(s[topK] + 3);
    s[secK] = clampStat(s[secK] + 2);
    s[botK] = clampStat(s[botK] - (isB2b ? 4 : 7));
  }

  return s;
}

function alignOvrWithStats(pos: Position, targetOvr: number, stats: PlayerStats, minOvr: number, maxOvr: number): number {
  const posOvr = calcPositionOvr(pos, stats);
  if (Math.abs(posOvr - targetOvr) <= 2) return clampStat(targetOvr, minOvr, maxOvr);
  // Nudge toward position OVR while preserving curated ceiling
  const blended = Math.round(targetOvr * 0.55 + posOvr * 0.45);
  return clampStat(blended, minOvr, maxOvr);
}

function buildAwardSpecializedStats(
  cardClass: CardClass,
  pos: Position,
  posGroup: PosGroup,
  skillId: SkillId,
  baseOvr: number,
  baseStats: PlayerStats,
  preserveSeasonRatings = false
): { ovr: number; stats: PlayerStats } {
  const s: PlayerStats = { ...baseStats };
  const sig = getSignatureKeys(pos, skillId, baseStats);
  const bump = (k: keyof PlayerStats, add: number) => {
    const weakGuard = posGroup !== 'GK' && s[k] < 60 ? 0 : add;
    s[k] = clampStat(s[k] + weakGuard);
  };

  let nextOvr = baseOvr;

  switch (cardClass) {
    case 'ROOKIE': {
      nextOvr = clampStat(baseOvr + 3, 86, 93);
      bump('pac', 5);
      bump('dri', 5);
      bump('sho', 2);
      bump('pas', 2);
      break;
    }
    case 'SCORER': {
      nextOvr = clampStat(baseOvr + 4, 87, 96);
      bump('sho', 6);
      bump('pac', 2);
      bump('dri', 2);
      bump('phy', 2);
      bump('pas', 1);
      break;
    }
    case 'PLAYMAKER': {
      nextOvr = clampStat(baseOvr + 4, 87, 95);
      bump('pas', 6);
      bump('dri', 4);
      bump('sho', 1);
      bump('pac', 1);
      break;
    }
    case 'GOLDEN_GLOVE': {
      nextOvr = clampStat(baseOvr + 4, 87, 95);
      bump('def', 5); // REF
      bump('pac', 4); // DIV
      bump('dri', 4); // POS
      bump('sho', 3); // HAN
      bump('phy', 3); // CMD
      bump('pas', 1); // KIC
      break;
    }
    case 'TOTS': {
      nextOvr = clampStat(baseOvr + 3, 87, 95);
      bump(sig[0], 4);
      bump(sig[1], 4);
      bump(sig[2], 3);
      for (const k of ['pac', 'sho', 'pas', 'dri', 'def', 'phy'] as (keyof PlayerStats)[]) {
        if (!sig.includes(k)) bump(k, 1);
      }
      break;
    }
    case 'UCL_HERO': {
      nextOvr = clampStat(baseOvr + 4, 88, 96);
      if (posGroup === 'ATK') {
        bump('sho', 4);
        bump('dri', 4);
        bump('pac', 3);
        bump('pas', 2);
        bump('phy', 1);
      } else if (posGroup === 'MID') {
        bump('pas', 4);
        bump('dri', 4);
        bump('phy', 3);
        bump('sho', 2);
        bump('def', 1);
      } else if (posGroup === 'DEF') {
        bump('def', 5);
        bump('phy', 4);
        bump('pac', 2);
        bump('pas', 2);
      } else {
        bump('def', 5);
        bump('pac', 4);
        bump('phy', 4);
        bump('dri', 3);
        bump('sho', 2);
      }
      break;
    }
    case 'MVP': {
      nextOvr = clampStat(baseOvr + 4, 90, 96);
      bump(sig[0], 5);
      bump(sig[1], 4);
      bump(sig[2], 4);
      for (const k of ['pac', 'sho', 'pas', 'dri', 'def', 'phy'] as (keyof PlayerStats)[]) {
        if (!sig.includes(k)) bump(k, 1);
      }
      break;
    }
    case 'BALLON': {
      nextOvr = clampStat(baseOvr + 5, 95, 97);
      bump(sig[0], 5);
      bump(sig[1], 5);
      bump(sig[2], 4);
      for (const k of ['pac', 'sho', 'pas', 'dri', 'def', 'phy'] as (keyof PlayerStats)[]) {
        if (!sig.includes(k) && s[k] >= 65) bump(k, 2);
      }
      break;
    }
    case 'CAPTAIN': {
      nextOvr = clampStat(baseOvr + 3, preserveSeasonRatings ? 82 : 86, 94);
      bump(sig[0], 4);
      bump(sig[1], 3);
      bump('phy', 3);
      bump('pas', 2);
      break;
    }
    case 'CLUTCH': {
      nextOvr = clampStat(baseOvr + 3, preserveSeasonRatings ? 82 : 86, 94);
      bump(sig[0], 4);
      bump(sig[1], 4);
      bump('sho', 2);
      bump('dri', 2);
      break;
    }
    case 'WONDERKID': {
      nextOvr = clampStat(baseOvr + 3, preserveSeasonRatings ? 82 : 86, 94);
      bump('pac', 4);
      bump('dri', 4);
      bump(sig[0], 3);
      bump(sig[1], 2);
      break;
    }
    default:
      break;
  }

  const minAwardOvr =
    cardClass === 'BALLON'
      ? 95
      : preserveSeasonRatings
      ? Math.max(82, Math.min(92, baseOvr + 2))
      : 86;
  nextOvr = alignOvrWithStats(pos, nextOvr, s, minAwardOvr, cardClass === 'BALLON' ? 97 : 96);
  if (preserveSeasonRatings) {
    const posCheck = calcPositionOvr(pos, s);
    if (Math.abs(nextOvr - posCheck) > 3) {
      nextOvr = clampStat(posCheck + Math.sign(nextOvr - posCheck) * 2, minAwardOvr, cardClass === 'BALLON' ? 97 : 96);
    }
  }
  return { ovr: nextOvr, stats: s };
}

export function calibrateSquadCards(
  rawCards: CardTemplate[],
  calcPriceFn: (ovr: number, cardClass: CardClass) => number,
  preserveSeasonRatings = false
): CardTemplate[] {
  const calibratedById = new Map<string, CardTemplate>();
  const seasonByPid = new Map<string, CardTemplate>();

  // Pass 1: Calibrate SEASON base cards with career arcs & role polarization
  for (const c of rawCards) {
    if (c.cardClass !== 'SEASON') continue;

    let ovr = c.ovr;
    let stats: PlayerStats = { ...c.stats };

    const curve = preserveSeasonRatings ? undefined : CAREER_CURVES[c.playerId];
    if (curve) {
      const bracket =
        curve.find(([minY, maxY]) => c.year >= minY && c.year <= maxY) ||
        curve.reduce((best, cur) =>
          Math.abs((cur[0] + cur[1]) / 2 - c.year) < Math.abs((best[0] + best[1]) / 2 - c.year) ? cur : best
        );
      ovr = bracket[2];
      const st = bracket[3];
      stats = { pac: st[0], sho: st[1], pas: st[2], dri: st[3], def: st[4], phy: st[5] };
    } else if (c.pos !== 'GK') {
      stats = polarizeOutfieldRole(c, stats);
      ovr = alignOvrWithStats(c.pos, c.ovr, stats, preserveSeasonRatings ? 72 : 75, 94);
    } else {
      ovr = alignOvrWithStats('GK', c.ovr, stats, preserveSeasonRatings ? 72 : 75, 93);
    }

    if (preserveSeasonRatings) {
      const posCheck = calcPositionOvr(c.pos, stats);
      if (Math.abs(ovr - posCheck) > 3) {
        ovr = clampStat(posCheck + Math.sign(ovr - posCheck) * 2, 72, c.pos === 'GK' ? 93 : 94);
      }
    }

    const updated: CardTemplate = {
      ...c,
      ovr,
      stats,
      basePrice: calcPriceFn(ovr, c.cardClass),
    };
    calibratedById.set(c.id, updated);
    seasonByPid.set(c.playerId, updated);
  }

  // Pass 2: Calibrate Award / Special variants with class specialization on top of calibrated SEASON
  return rawCards.map((c) => {
    if (c.cardClass === 'SEASON') {
      return calibratedById.get(c.id) || c;
    }

    const baseTpl = seasonByPid.get(c.playerId);
    const seedStats = baseTpl ? baseTpl.stats : c.pos !== 'GK' ? polarizeOutfieldRole(c, c.stats) : c.stats;
    const seedOvr = baseTpl ? baseTpl.ovr : Math.max(82, c.ovr - 3);

    const specialized = buildAwardSpecializedStats(
      c.cardClass,
      c.pos,
      c.posGroup,
      c.skillId,
      seedOvr,
      seedStats,
      preserveSeasonRatings
    );

    return {
      ...c,
      ovr: specialized.ovr,
      stats: specialized.stats,
      basePrice: calcPriceFn(specialized.ovr, c.cardClass),
    };
  });
}
