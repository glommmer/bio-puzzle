import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/data/stages';
import {
  directionOf, executeRecipe, makeTile, newRun, recipeFor, simulate, sortBoard, startStage, validMoves
} from '../src/core/engine';
import type { GameState, TileId } from '../src/core/types';

function blank(ids: [number, TileId][], ph = 7.3): GameState {
  const state = newRun();
  state.board = Array.from({ length: 35 }, () => makeTile(state, 'alpha'));
  state.pool = ['alpha', 'amino', 'water', 'oxygen'];
  state.ph = ph; state.score = 0;
  for (const [i, id] of ids) state.board[i] = makeTile(state, id);
  return state;
}

describe('pH bidirectional control', () => {
  it('does not vent newly spawned CO2 in the same turn and keeps pH below 7', () => {
    const state = blank([[0, 'alpha'], [1, 'oxygen'], [10, 'amino']], 7.3);
    const result = executeRecipe(state, [0, 1])!;
    expect(state.board.some(t => t?.id === 'co2')).toBe(true);
    expect(state.ph).toBeLessThan(7.0);
    expect(directionOf(state.board.find(t => t?.id === 'amino')!, state.ph)).toBe('down');
    expect(result.steps.length).toBeGreaterThanOrEqual(3);
  });
  it('allows carbonic reaction next turn', () => {
    const state = blank([[0, 'water'], [1, 'co2'], [10, 'amino']], 6.9);
    expect(recipeFor(state, [0, 1])?.eq).toContain('H₂CO₃');
    executeRecipe(state, [0, 1]);
    expect(state.ph).toBeLessThan(6.3);
  });
  it('deamination raises pH and flips amino acid back up', () => {
    const state = blank([[0, 'amino'], [1, 'oxygen'], [10, 'amino']], 6.8);
    expect(directionOf(state.board[10]!, state.ph)).toBe('down');
    executeRecipe(state, [0, 1]);
    expect(state.board.some(t => t?.id === 'nh3')).toBe(true);
    expect(state.ph).toBeGreaterThan(7.0);
    expect(directionOf(state.board.find(t => t?.id === 'amino')!, state.ph)).toBe('up');
  });
});

describe('upgrades and bursts', () => {
  it('lipid raft only pays for tiles that actually moved up', () => {
    const state = blank([[30, 'fatty']]);
    state.upgrades = ['lipidRaft'];
    const moved = sortBoard(state);
    expect(moved).toBeGreaterThan(0);
    expect(state.score).toBe(moved * 25);
    const score = state.score;
    sortBoard(state);
    expect(state.score).toBe(score);
  });
  it('hydrolysis loop boosts score and cascade depth', () => {
    const plain = blank([[0, 'water'], [1, 'maltose'], [2, 'maltose'], [3, 'maltose']]);
    const loop = blank([[0, 'water'], [1, 'maltose'], [2, 'maltose'], [3, 'maltose']]);
    loop.upgrades = ['hydrolysisLoop'];
    const a = simulate(plain, [0, 1])!;
    const b = simulate(loop, [0, 1])!;
    expect(b.scoreDelta).toBeGreaterThan(a.scoreDelta);
  });
  it('mitochondrion doubles adjacent respiration', () => {
    const plain = blank([[0, 'alpha'], [1, 'oxygen']]);
    const mito = blank([[0, 'alpha'], [1, 'oxygen'], [5, 'mito']]);
    expect(simulate(mito, [0, 1])!.scoreDelta).toBeGreaterThan(simulate(plain, [0, 1])!.scoreDelta);
  });
  it('glycogen adjacent burst fires', () => {
    const state = blank([[0, 'alpha'], [1, 'alpha'], [30, 'glycogen'], [31, 'glycogen']]);
    const result = executeRecipe(state, [0, 1])!;
    expect(result.popups.join(' ')).toContain('Glycogen');
  });
});

describe('stage balance autoplay', () => {
  it('stage pools and targets increase consistently', () => {
    const totals = STAGES.map(s => Object.values(s.pool).reduce((a, b) => a + (b ?? 0), 0));
    expect(totals).toEqual([75, 80, 85, 88, 92]);
    expect(STAGES.map(s => s.target)).toEqual([2400, 3600, 5000, 6200, 7500]);
  });
  it('greedy autoplay can clear every stage without deadlock', () => {
    for (let stage = 0; stage < STAGES.length; stage++) {
      const state = newRun();
      startStage(state, stage);
      let turns = 0;
      while (state.score < STAGES[stage].target && turns < 80) {
        const moves = validMoves(state);
        expect(moves.length).toBeGreaterThan(0);
        let best: { gain: number; state: GameState } | null = null;
        for (const move of moves) {
          const sim = simulate(state, move);
          if (sim && (!best || sim.scoreDelta > best.gain)) best = { gain: sim.scoreDelta, state: sim.state };
        }
        expect(best).not.toBeNull();
        Object.assign(state, best!.state);
        state.turn++;
        turns++;
      }
      expect(state.score).toBeGreaterThanOrEqual(STAGES[stage].target);
    }
  });
});
