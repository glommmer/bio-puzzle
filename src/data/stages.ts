import type { StageDef } from '../core/types';
export const STAGES: StageDef[] = [
  {name:'Stage 1 · pH 반전과 다중 축합',target:2400,pool:{alpha:28,amino:24,water:13,oxygen:10},fixed:[]},
  {name:'Stage 2 · 지질과 극성 정렬',target:3600,pool:{alpha:24,amino:20,water:11,oxygen:9,glycerol:7,fatty:9},fixed:[]},
  {name:'Stage 3 · 효소 촉매와 항상성 위기',target:5000,pool:{alpha:20,amino:17,water:12,oxygen:9,glycerol:7,fatty:11,buffer:5,beta:4},fixed:[['amylase',1,3],['protease',3,3]],eventTurn:8,heat:4.5},
  {name:'Stage 4 · Cellulose와 인지질',target:6200,pool:{beta:10,alpha:18,amino:15,water:11,oxygen:8,glycerol:7,fatty:11,phosphate:8},fixed:[['amylase',1,3],['lipase',3,3]]},
  {name:'Stage 5 · 호흡과 기체 교환',target:7500,pool:{oxygen:12,alpha:20,amino:15,water:11,glycerol:7,fatty:11,phosphate:7,beta:9},fixed:[['mito',2,3],['amylase',0,3],['lipase',4,3]],eventTurn:10,heat:3.5}
];
