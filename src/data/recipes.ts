import type { Recipe, TileId } from '../core/types';
export const RECIPES: Recipe[] = [
  {ids:['alpha','alpha'],product:'maltose',score:100,eq:'α-Glc ×2 → Maltose',dTemp:.05,dPh:0},
  {ids:['alpha','alpha','alpha'],product:'amylose',byproduct:'water',score:320,eq:'α-Glc ×3 → Amylose + H₂O',dTemp:.08,dPh:0},
  {ids:['alpha','alpha','alpha','alpha'],product:'glycogen',byproduct:'water',score:750,eq:'α-Glc ×4 → Glycogen + H₂O',dTemp:.12,dPh:0},
  {ids:['amino','amino'],product:'dipeptide',score:120,eq:'AA ×2 → Dipeptide (pI 6.7)',dTemp:.05,dPh:0},
  {ids:['amino','amino','amino'],product:'polypeptide',byproduct:'water',score:380,eq:'AA ×3 → Polypeptide (pI 6.4) + H₂O',dTemp:.08,dPh:0},
  {ids:['alpha','oxygen'],product:'co2',score:220,eq:'α-Glc + O₂ → CO₂ + ATP',dTemp:.4,dPh:-.35,respiration:true},
  {ids:['amino','oxygen'],product:'nh3',score:200,eq:'AA + O₂ → NH₃ (탈아미노)',dTemp:.15,dPh:.45},
  {ids:['water','co2'],product:null,score:140,eq:'H₂O + CO₂ → H₂CO₃',dTemp:0,dPh:-.75},
  {ids:['water','nh3'],product:null,score:140,eq:'H₂O + NH₃ → NH₄⁺ + OH⁻',dTemp:0,dPh:.65},
  {ids:['glycerol','fatty'],product:'mono',score:160,eq:'Glycerol + FA → Monoglyceride',dTemp:.05,dPh:0},
  {ids:['glycerol','fatty','fatty'],product:'tg',byproduct:'water',score:450,eq:'Glycerol + FA ×2 → Triglyceride + H₂O',dTemp:.1,dPh:0},
  {ids:['glycerol','fatty','fatty','fatty'],product:'tg',byproduct:'water',score:800,eq:'Glycerol + FA ×3 → Triglyceride + H₂O',dTemp:.14,dPh:0},
  {ids:['mono','fatty'],product:'tg',score:300,eq:'Monoglyceride + FA → Triglyceride',dTemp:.08,dPh:0},
  {ids:['mono','phosphate'],product:'phospholipid',score:340,eq:'Monoglyceride + Phosphate → Phospholipid',dTemp:.06,dPh:0},
  {ids:['buffer','water'],product:'water',score:60,eq:'Buffer + H₂O → pH 7.3 복귀',dTemp:0,dPh:0,buffer:true}
];
export const HYDROLYSIS: Partial<Record<TileId,[number,TileId]>> = {
  maltose:[180,'alpha'],amylose:[320,'alpha'],glycogen:[450,'alpha'],
  dipeptide:[200,'amino'],polypeptide:[380,'amino'],tg:[420,'glycerol']
};
