export type TileId = 'alpha'|'beta'|'amino'|'water'|'maltose'|'amylose'|'glycogen'|'dipeptide'|'polypeptide'|'glycerol'|'fatty'|'mono'|'tg'|'phosphate'|'phospholipid'|'oxygen'|'co2'|'nh3'|'buffer'|'amylase'|'lipase'|'protease'|'mito';
export type MoveKind = 'up'|'down'|'fixed'|'dynamic';
export interface TileDef { name:string; ko:string; icon:string; cls:string; move:MoveKind; pI?:number; desc:string }
export interface Tile { id:TileId; uid:number; denatured?:boolean; stress?:number; justSpawned?:boolean }
export interface Recipe { ids:TileId[]; product:TileId|null; byproduct?:TileId; score:number; eq:string; dTemp:number; dPh:number; buffer?:boolean; hydrolysis?:boolean; respiration?:boolean }
export interface StageDef { name:string; target:number; pool:Partial<Record<TileId,number>>; fixed:[TileId,number,number][]; eventTurn?:number; heat?:number }
export interface UpgradeDef { id:string; name:string; desc:string; cost:number }
export interface GameState { stage:number; score:number; credits:number; upgrades:string[]; discovered:string[]; board:(Tile|null)[]; pool:TileId[]; temp:number; ph:number; turn:number; undo:number; over:boolean; nextUid:number }
export interface Step { type:'synthesis'|'sort'|'refill'|'cascade'|'sort-refill'; board:(Tile|null)[]; pool:TileId[]; temp:number; ph:number; score:number; scoreDelta:number; label:string; highlightCells:number[]; popup?:boolean; chainDepth?:number }
export interface ExecuteResult { recipe:Recipe; chain:number; flippedCount:number; flippedCells:number[]; steps:Step[]; popups:string[]; scoreDelta:number; dTemp:number; dPh:number }
