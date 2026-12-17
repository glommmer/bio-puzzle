import type { UpgradeDef } from '../core/types';
export const UPGRADES: UpgradeDef[] = [
  {id:'glycogen',name:'Glycogen Branching',desc:'당 폭발 점수 ×1.5',cost:45},
  {id:'lipidRaft',name:'Lipid Raft',desc:'실제로 위로 이동한 비극성 타일당 +25',cost:40},
  {id:'inducedFit',name:'Induced Fit',desc:'효소 촉매 점수 ×1.8',cost:50},
  {id:'thermalBuffer',name:'Water Thermal Buffer',desc:'물의 비열 완충 2배',cost:40},
  {id:'hydrolysisLoop',name:'Hydrolysis Loop',desc:'가수분해 ×1.5, 연쇄 시작 깊이 +1',cost:50},
  {id:'poolExpansion',name:'Pool Expansion',desc:'다음 스테이지 풀 +8',cost:35},
  {id:'lysosome',name:'Lysosome',desc:'변성 효소 1개를 즉시 제거',cost:30},
  {id:'chaperone',name:'Chaperone',desc:'변성 효소 복구와 온도·pH 안정화',cost:45}
];
