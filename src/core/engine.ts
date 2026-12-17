import { TILES } from '../data/tiles';
import { RECIPES, HYDROLYSIS } from '../data/recipes';
import { STAGES } from '../data/stages';
import type { ExecuteResult, GameState, Recipe, Step, Tile, TileId } from './types';

export const W = 5;
export const H = 7;
export const idx = (x: number, y: number) => y * W + x;
export const pos = (i: number) => ({ x: i % W, y: Math.floor(i / W) });
export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export function neighbors(i: number): number[] {
  const { x, y } = pos(i);
  return [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]]
    .filter(([a, b]) => a >= 0 && a < W && b >= 0 && b < H)
    .map(([a, b]) => idx(a, b));
}
export const adjacent = (a: number, b: number) => neighbors(a).includes(b);
export const pathAdjacent = (path: number[]) => path.every((v, i) => i === 0 || adjacent(path[i - 1], v));

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function shuffle<T>(a: T[], seed: number): T[] {
  const r = rng(seed); const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function expand(pool: Partial<Record<TileId, number>>): TileId[] {
  return Object.entries(pool).flatMap(([id, n]) => Array.from({ length: n ?? 0 }, () => id as TileId));
}
export function makeTile(state: GameState, id: TileId, justSpawned = false): Tile {
  return { id, uid: state.nextUid++, denatured: false, stress: 0, justSpawned };
}
export function newRun(): GameState {
  const state: GameState = {
    stage: 0, score: 0, credits: 0, upgrades: [], discovered: [], board: [], pool: [],
    temp: 37, ph: 7.3, turn: 0, undo: 3, over: false, nextUid: 1
  };
  startStage(state, 0);
  return state;
}
export function startStage(state: GameState, stage: number): GameState {
  const cfg = STAGES[stage];
  state.stage = stage; state.score = 0; state.turn = 0; state.undo = 3;
  state.temp = 37; state.ph = 7.3; state.over = false;
  let pool = shuffle(expand(cfg.pool), 20261217 + stage * 997);
  if (state.upgrades.includes('poolExpansion')) {
    pool = pool.concat(shuffle(expand(cfg.pool), stage + 77).slice(0, 8));
  }
  state.board = Array.from({ length: W * H }, () => makeTile(state, pool.shift()!));
  state.pool = pool;
  for (const [id, x, y] of cfg.fixed) state.board[idx(x, y)] = makeTile(state, id);
  sortBoard(state);
  return state;
}
export function directionOf(tile: Tile, ph: number): 'up' | 'down' | 'fixed' {
  const def = TILES[tile.id];
  if (def.move === 'dynamic') return ph > (def.pI ?? 7) ? 'up' : 'down';
  return def.move;
}
export function sortBoard(state: GameState): number {
  const beforeY = new Map<number, number>();
  state.board.forEach((tile, i) => { if (tile) beforeY.set(tile.uid, pos(i).y); });
  for (let x = 0; x < W; x++) {
    const cells: Tile[] = [];
    for (let y = 0; y < H; y++) {
      const tile = state.board[idx(x, y)];
      if (tile && directionOf(tile, state.ph) !== 'fixed') cells.push(tile);
    }
    const up = cells.filter(t => directionOf(t, state.ph) === 'up');
    const down = cells.filter(t => directionOf(t, state.ph) !== 'up');
    const positions: number[] = [];
    for (let y = 0; y < H; y++) {
      const old = state.board[idx(x, y)];
      if (!old || directionOf(old, state.ph) !== 'fixed') positions.push(y);
    }
    positions.forEach((y, i) => {
      if (i < up.length) state.board[idx(x, y)] = up[i];
      else if (i >= positions.length - down.length) state.board[idx(x, y)] = down[i - (positions.length - down.length)];
      else state.board[idx(x, y)] = null;
    });
  }
  let movedUp = 0;
  state.board.forEach((tile, i) => {
    if (!tile) return;
    const nonpolar: TileId[] = ['fatty', 'tg', 'oxygen', 'co2', 'nh3'];
    if (nonpolar.includes(tile.id) && pos(i).y < (beforeY.get(tile.uid) ?? pos(i).y)) movedUp++;
  });
  if (state.upgrades.includes('lipidRaft') && movedUp) state.score += movedUp * 25;
  return movedUp;
}
export function refill(state: GameState) {
  for (let i = 0; i < state.board.length; i++) {
    if (!state.board[i] && state.pool.length) state.board[i] = makeTile(state, state.pool.shift()!);
  }
}
function counts(ids: TileId[]) {
  const m = new Map<TileId, number>();
  for (const id of ids) m.set(id, (m.get(id) ?? 0) + 1);
  return m;
}
export function recipeFor(state: GameState, path: number[]): Recipe | null {
  if (path.length < 2 || path.length > 4 || !pathAdjacent(path)) return null;
  const ids = path.map(i => state.board[i]?.id);
  if (ids.some(id => !id)) return null;
  const tileIds = ids as TileId[];
  const c = counts(tileIds);
  for (const recipe of RECIPES) {
    const rc = counts(recipe.ids);
    if (c.size === rc.size && [...rc].every(([id, n]) => c.get(id) === n)) return recipe;
  }
  if (tileIds.length === 2 && tileIds.includes('water')) {
    const polymer = tileIds.find(id => HYDROLYSIS[id]);
    if (polymer) {
      const enzymeAdjacent = path.some(i => neighbors(i).some(j =>
        ['amylase', 'protease', 'lipase'].includes(state.board[j]?.id ?? '') && !state.board[j]?.denatured));
      const [score, monomer] = HYDROLYSIS[polymer]!;
      return {
        ids: tileIds, product: enzymeAdjacent ? monomer : null,
        score: score * (enzymeAdjacent ? 2 : 1),
        eq: `H₂O + ${TILES[polymer].name} → 능동 가수분해${enzymeAdjacent ? ' + 단량체 복원' : ''}`,
        dTemp: .03, dPh: .05, hydrolysis: true
      };
    }
  }
  return null;
}
export function isRecipePrefix(state: GameState, path: number[]): boolean {
  if (recipeFor(state, path)) return true;
  const ids = path.map(i => state.board[i]?.id).filter(Boolean) as TileId[];
  const c = counts(ids);
  if (RECIPES.some(recipe => {
    const rc = counts(recipe.ids);
    return [...c].every(([id, n]) => (rc.get(id) ?? 0) >= n);
  })) return true;
  return ids.length === 1 && (ids[0] === 'water' || Boolean(HYDROLYSIS[ids[0]]));
}
export function combinableNeighbors(state: GameState, path: number[]): number[] {
  const last = path[path.length - 1];
  return neighbors(last).filter(j => !path.includes(j) && isRecipePrefix(state, [...path, j]));
}
export function homeostasisMultiplier(state: GameState) {
  return state.temp >= 35.5 && state.temp <= 39.5 && state.ph >= 6.6 && state.ph <= 7.8 ? 1.2 : 1;
}
export function applyHomeostasis(state: GameState, dTemp: number, dPh: number) {
  const waters = state.board.filter(t => t?.id === 'water').length;
  const factor = 1 + waters * (state.upgrades.includes('thermalBuffer') ? .16 : .08);
  state.temp += dTemp / factor;
  state.ph += dPh / (1 + state.board.filter(t => t?.id === 'buffer').length * .25);
  state.temp += (37 - state.temp) * .08;
  state.ph += (7.3 - state.ph) * .03;
}
function addScore(state: GameState, base: number, depth: number, label: string, popups: string[]) {
  let points = base * Math.pow(2, depth - 1) * homeostasisMultiplier(state);
  if ((label.includes('Starch') || label.includes('Amylose') || label.includes('Glycogen')) && state.upgrades.includes('glycogen')) points *= 1.5;
  if (label.includes('효소') && state.upgrades.includes('inducedFit')) points *= 1.8;
  points = Math.round(points);
  state.score += points;
  popups.push(`+${points} ${label}${depth > 1 ? ` Chain ×${Math.pow(2, depth - 1)}!` : ''}`);
  return points;
}
interface AutoAction { type: 'gas' | 'burst' | 'enzyme'; cells: number[]; products?: TileId[]; score: number; label: string; dPh?: number }
export function findAuto(state: GameState): AutoAction[] {
  const actions: AutoAction[] = [];
  const used = new Set<number>();
  for (let x = 0; x < W; x++) {
    const i = idx(x, 0);
    const tile = state.board[i];
    if (tile && !tile.justSpawned && !used.has(i)) {
      if (tile.id === 'co2') { actions.push({ type: 'gas', cells: [i], score: 120, label: 'CO₂ 배출 pH +0.40', dPh: .4 }); used.add(i); }
      if (tile.id === 'nh3') { actions.push({ type: 'gas', cells: [i], score: 120, label: 'NH₃ 배출 pH -0.20', dPh: -.2 }); used.add(i); }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x <= W - 3; x++) {
    const cells = [idx(x, y), idx(x + 1, y), idx(x + 2, y)];
    if (cells.every(i => state.board[i]?.id === 'beta' && !used.has(i))) {
      actions.push({ type: 'burst', cells, score: 500, label: 'Cellulose 직선 폭발' });
      cells.forEach(i => used.add(i));
    }
  }
  for (let x = 0; x < W; x++) for (let y = 0; y <= H - 3; y++) {
    const cells = [idx(x, y), idx(x, y + 1), idx(x, y + 2)];
    if (cells.every(i => state.board[i]?.id === 'beta' && !used.has(i))) {
      actions.push({ type: 'burst', cells, score: 500, label: 'Cellulose 직선 폭발' });
      cells.forEach(i => used.add(i));
    }
  }
  const enzymeMap: Partial<Record<TileId, { substrates: TileId[]; products: TileId[] }>> = {
    amylase: { substrates: ['maltose', 'amylose', 'glycogen'], products: ['alpha', 'alpha'] },
    lipase: { substrates: ['tg'], products: ['mono', 'fatty'] },
    protease: { substrates: ['dipeptide', 'polypeptide'], products: ['amino', 'amino'] }
  };
  for (let i = 0; i < state.board.length; i++) {
    const tile = state.board[i];
    if (!tile || tile.denatured || !enzymeMap[tile.id]) continue;
    const rule = enzymeMap[tile.id]!;
    const substrate = neighbors(i).find(j => rule.substrates.includes(state.board[j]?.id as TileId) && !used.has(j));
    const water = neighbors(i).find(j => state.board[j]?.id === 'water' && !used.has(j));
    if (substrate !== undefined && water !== undefined) {
      actions.push({ type: 'enzyme', cells: [substrate, water], products: rule.products, score: 190, label: `${TILES[tile.id].name} 효소 촉매 가수분해` });
      used.add(substrate); used.add(water);
    }
  }
  const burstMap: Partial<Record<TileId, [number, string]>> = {
    maltose: [280, 'Starch 저장 폭발'], amylose: [600, 'Amylose 폭발'], glycogen: [900, 'Glycogen 폭발'],
    dipeptide: [320, 'Polypeptide 접힘 폭발'], polypeptide: [650, 'Polypeptide 폭발'], tg: [550, 'Lipid Droplet 저장 폭발']
  };
  for (let i = 0; i < state.board.length; i++) {
    const id = state.board[i]?.id;
    if (!id || !burstMap[id] || used.has(i)) continue;
    const j = neighbors(i).find(n => state.board[n]?.id === id && !used.has(n));
    if (j !== undefined) {
      actions.push({ type: 'burst', cells: [i, j], score: burstMap[id]![0], label: burstMap[id]![1] });
      used.add(i); used.add(j);
    }
  }
  return actions;
}
function applyAuto(state: GameState, depth: number, popups: string[]): AutoAction[] {
  const actions = findAuto(state);
  for (const action of actions) {
    let score = action.score;
    if (action.type === 'enzyme' && state.upgrades.includes('hydrolysisLoop')) score *= 1.5;
    addScore(state, score, depth, action.label, popups);
    if (action.type === 'enzyme') {
      state.board[action.cells[0]] = makeTile(state, action.products![0]);
      state.board[action.cells[1]] = makeTile(state, action.products![1]);
      applyHomeostasis(state, .05, -.03);
    } else {
      for (const i of action.cells) state.board[i] = null;
      if (action.dPh) state.ph += action.dPh;
    }
    if (!state.discovered.includes(action.label)) state.discovered.push(action.label);
  }
  return actions;
}
function snapshot(type: Step['type'], state: GameState, label: string, scoreDelta = 0, highlightCells: number[] = [], popup = false, chainDepth?: number): Step {
  return {
    type, board: clone(state.board), pool: [...state.pool], temp: state.temp, ph: state.ph,
    score: state.score, scoreDelta, label, highlightCells, popup, chainDepth
  };
}
export function resolveCascade(state: GameState, popups: string[], steps: Step[] = [], startDepth = 1): number {
  let depth = startDepth;
  let chains = 0;
  while (depth <= 6) {
    const before = state.score;
    const local: string[] = [];
    const actions = applyAuto(state, depth, local);
    if (!actions.length) break;
    popups.push(...local);
    steps.push(snapshot('cascade', state, local.join(' · '), state.score - before,
      actions.flatMap(a => a.cells), true, depth));
    sortBoard(state);
    refill(state);
    sortBoard(state);
    steps.push(snapshot('sort-refill', state, `정렬·리필 Chain ×${Math.pow(2, depth - 1)}`, 0, [], false, depth));
    chains++;
    depth++;
  }
  return chains;
}
export function executeRecipe(state: GameState, path: number[]): ExecuteResult | null {
  const recipe = recipeFor(state, path);
  if (!recipe) return null;
  const before = { score: state.score, temp: state.temp, ph: state.ph };
  const directionsBefore = new Map(state.board.filter(Boolean).map(t => [t!.uid, directionOf(t!, state.ph)]));
  const popups: string[] = [];
  const steps: Step[] = [];
  const anchor = path[0];
  for (const i of path) state.board[i] = null;
  if (recipe.product) {
    const gas = recipe.product === 'co2' || recipe.product === 'nh3';
    state.board[anchor] = makeTile(state, recipe.product, gas);
  }
  const empty = path.slice(recipe.product ? 1 : 0);
  if (recipe.byproduct && empty.length) state.board[empty[0]] = makeTile(state, recipe.byproduct);
  if (recipe.buffer) state.ph += (7.3 - state.ph) * .8;

  const mitoAdjacent = recipe.respiration && path.some(i => neighbors(i).some(j => state.board[j]?.id === 'mito'));
  let score = recipe.score;
  if (mitoAdjacent) score *= 2;
  if (recipe.hydrolysis && state.upgrades.includes('hydrolysisLoop')) score *= 1.5;
  applyHomeostasis(state, recipe.dTemp * (mitoAdjacent ? .5 : 1), recipe.dPh);
  addScore(state, score, 1, recipe.eq.split('→')[1]?.trim() || '반응', popups);
  steps.push(snapshot('synthesis', state, recipe.eq, state.score - before.score, path, true));

  sortBoard(state);
  const flippedCells: number[] = [];
  state.board.forEach((tile, i) => {
    if (tile && directionsBefore.has(tile.uid) && directionsBefore.get(tile.uid) !== directionOf(tile, state.ph)) {
      flippedCells.push(i);
    }
  });
  steps.push(snapshot('sort', state, flippedCells.length ? `pI 반전! ${flippedCells.length}개` : '극성 정렬',
    0, flippedCells, flippedCells.length > 0));
  refill(state);
  sortBoard(state);
  steps.push(snapshot('refill', state, '풀 리필'));

  const startDepth = recipe.hydrolysis && state.upgrades.includes('hydrolysisLoop') ? 2 : 1;
  const chain = resolveCascade(state, popups, steps, startDepth);
  if (validMoves(state).length === 0 && state.pool.length > 0) {
    const movable = state.board.filter(tile => tile && directionOf(tile, state.ph) !== 'fixed') as Tile[];
    const shuffled = shuffle(movable, state.score + state.turn * 7919 + state.pool.length);
    let k = 0;
    state.board = state.board.map(tile => tile && directionOf(tile, state.ph) !== 'fixed' ? shuffled[k++] : tile);
    sortBoard(state);
    steps.push(snapshot('sort', state, '대사 재배열! 새 조합 생성', 0, [], true));
    popups.push('대사 재배열!');
  }
  for (const tile of state.board) if (tile) tile.justSpawned = false;
  return {
    recipe, chain, flippedCount: flippedCells.length, flippedCells, steps, popups,
    scoreDelta: state.score - before.score, dTemp: state.temp - before.temp, dPh: state.ph - before.ph
  };
}
export function simulate(state: GameState, path: number[]) {
  const copy = clone(state);
  const result = executeRecipe(copy, path);
  return result ? { ...result, state: copy } : null;
}
export function validMoves(state: GameState): number[][] {
  const moves: number[][] = [];
  const seen = new Set<string>();
  const walk = (path: number[]) => {
    if (path.length >= 2 && recipeFor(state, path)) {
      const key = [...path].sort((a, b) => a - b).join(',');
      if (!seen.has(key)) { seen.add(key); moves.push([...path]); }
    }
    if (path.length >= 4) return;
    for (const next of combinableNeighbors(state, path)) walk([...path, next]);
  };
  for (let i = 0; i < state.board.length; i++) if (state.board[i]) walk([i]);
  return moves;
}
export function updateDenaturation(state: GameState) {
  for (const tile of state.board) {
    if (!tile || !['amylase', 'lipase', 'protease'].includes(tile.id)) continue;
    if (state.temp > 42 || state.ph < 5.8 || state.ph > 8.6) tile.stress = (tile.stress ?? 0) + 1;
    else tile.stress = Math.max(0, (tile.stress ?? 0) - 1);
    if ((tile.stress ?? 0) >= 2) tile.denatured = true;
  }
}
