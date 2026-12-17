import './style.css';
import { TILES } from '../data/tiles';
import { STAGES } from '../data/stages';
import { UPGRADES } from '../data/upgrades';
import {
  adjacent, applyHomeostasis, clone, combinableNeighbors, directionOf, executeRecipe,
  homeostasisMultiplier, isRecipePrefix, newRun, recipeFor, refill, shuffle, simulate,
  sortBoard, startStage, updateDenaturation, validMoves
} from '../core/engine';
import type { GameState, TileId } from '../core/types';
import { AudioEngine } from '../platform/audio';
import { haptic } from '../platform/haptics';
import { storage } from '../platform/storage';

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
<div class="app">
  <header><div><h1>생명 합성 v2.1</h1><div class="sub" id="stageLabel"></div></div><div class="credits" id="credits"></div></header>
  <section class="hud">
    <div class="card"><div>목표 대사 점수</div><div class="score"><span id="score"></span> / <span id="target"></span></div>
      <div class="bar"><i id="scoreBar"></i></div><div class="sub" id="poolLabel"></div></div>
    <div class="card">
      <div class="gauge"><label><span>온도</span><b id="tempLabel"></b></label><div class="bar"><i id="tempBar"></i></div></div>
      <div class="gauge"><label><span>pH</span><b id="phLabel"></b></label><div class="bar"><i id="phBar"></i></div></div>
      <div class="sub" id="homeostasisLabel"></div>
    </div>
  </section>
  <section class="preview" id="previewBar"></section>
  <main class="board" id="board" aria-label="5 by 7 molecule board"></main>
  <div class="controls">
    <button class="btn" id="undoBtn">되돌리기</button>
    <button class="btn" id="infoBtn">ⓘ 도감</button>
    <button class="btn" id="muteBtn">🔊 소리</button>
    <button class="btn primary" id="hintBtn">조합 힌트</button>
  </div>
  <div class="log" id="log"></div>
</div>
<div class="overlay" id="overlay"><div class="sheet" id="sheet"></div></div>`;

const boardEl = document.querySelector<HTMLDivElement>('#board')!;
const cells: HTMLButtonElement[] = [];
for (let i = 0; i < 35; i++) {
  const button = document.createElement('button');
  button.className = 'tile';
  button.dataset.i = String(i);
  button.innerHTML = '<span class="order"></span><span class="badge"></span><span class="pi"></span><span class="icon"></span><span class="name"></span>';
  boardEl.appendChild(button);
  cells.push(button);
}

let state: GameState = newRun();
let selected: number[] = [];
let previewInfo: ReturnType<typeof simulate> = null;
let undoStack: GameState[] = [];
let busy = false;
let pointerActive = false;
let dragMoved = false;
let longPressTimer: number | undefined;
const audio = new AudioEngine();

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function save() {
  await storage.set('bio-puzzle-save', JSON.stringify({ state, muted: audio.muted }));
}
async function load() {
  try {
    const raw = await storage.get('bio-puzzle-save');
    if (!raw) return;
    const parsed = JSON.parse(raw) as { state: GameState; muted: boolean };
    if (parsed.state?.board?.length === 35) state = parsed.state;
    audio.muted = Boolean(parsed.muted);
  } catch { /* fresh run */ }
}
function log(text: string) { $('#log').textContent = text; }
function popup(text: string) {
  const el = document.createElement('div');
  el.className = 'popup'; el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 820);
}
function render(highlightCells: number[] = [], flippedCells: number[] = []) {
  const cfg = STAGES[state.stage];
  $('#stageLabel').textContent = cfg.name;
  $('#credits').textContent = `💎 ${state.credits}`;
  $('#score').textContent = String(state.score);
  $('#target').textContent = String(cfg.target);
  ($('#scoreBar') as HTMLElement).style.width = `${Math.min(100, state.score / cfg.target * 100)}%`;
  $('#poolLabel').textContent = `남은 풀 ${state.pool.length}개 · 턴 ${state.turn} · Undo ${state.undo}회`;
  $('#tempLabel').textContent = `${state.temp.toFixed(1)}°C`;
  $('#phLabel').textContent = state.ph.toFixed(2);
  ($('#tempBar') as HTMLElement).style.width = `${Math.max(0, Math.min(100, (state.temp - 25) / 25 * 100))}%`;
  ($('#phBar') as HTMLElement).style.width = `${Math.max(0, Math.min(100, (state.ph - 4) / 6 * 100))}%`;
  $('#homeostasisLabel').textContent = homeostasisMultiplier(state) > 1 ? '항상성 보너스 ×1.2 · 효소 Optimal' : '항상성 구간 이탈';
  $('#muteBtn').textContent = audio.muted ? '🔇 음소거' : '🔊 소리';

  const combinable = new Set(selected.length ? combinableNeighbors(state, selected) : []);
  cells.forEach((cell, i) => {
    const tile = state.board[i];
    const order = cell.querySelector<HTMLElement>('.order')!;
    const badge = cell.querySelector<HTMLElement>('.badge')!;
    const pi = cell.querySelector<HTMLElement>('.pi')!;
    const icon = cell.querySelector<HTMLElement>('.icon')!;
    const name = cell.querySelector<HTMLElement>('.name')!;
    const selectedIndex = selected.indexOf(i);
    cell.className = 'tile';
    if (!tile) {
      cell.classList.add('empty');
      order.textContent = ''; badge.textContent = ''; pi.textContent = '';
      icon.textContent = '·'; name.textContent = '빈칸';
      return;
    }
    const def = TILES[tile.id];
    const dir = directionOf(tile, state.ph);
    cell.classList.add(def.cls);
    if (selectedIndex >= 0) cell.classList.add('selected');
    if (combinable.has(i)) cell.classList.add('combinable');
    if (highlightCells.includes(i)) cell.classList.add('highlight');
    if (flippedCells.includes(i)) cell.classList.add('flipped-now');
    if (tile.denatured) cell.classList.add('denatured');
    order.textContent = selectedIndex >= 0 ? String(selectedIndex + 1) : '';
    badge.textContent = dir === 'up' ? '↑' : dir === 'down' ? '↓' : '◆';
    badge.className = `badge ${dir}`;
    pi.textContent = def.pI ? `pI ${def.pI.toFixed(1)}` : '';
    pi.style.display = def.pI ? '' : 'none';
    icon.textContent = def.icon;
    name.textContent = def.name;
    cell.setAttribute('aria-label', def.name);
  });
  ($('#undoBtn') as HTMLButtonElement).disabled = !undoStack.length || state.undo <= 0;
  updatePreviewBar();
}
function updatePreviewBar() {
  const bar = $('#previewBar');
  if (previewInfo) {
    bar.innerHTML = `<div>${previewInfo.recipe.eq}<small>예상 +${previewInfo.scoreDelta}점 · Chain ${previewInfo.chain} · Δ온도 ${previewInfo.dTemp.toFixed(2)}°C · ΔpH ${previewInfo.dPh.toFixed(2)} · pI 반전 ${previewInfo.flippedCount}개</small></div><b>실행</b>`;
  } else if (selected.length) {
    const tile = state.board[selected[0]];
    bar.innerHTML = `<div>${tile ? TILES[tile.id].name : ''} 선택됨<small>빛나는 이웃으로 경로를 이어보세요.</small></div>`;
  } else {
    bar.textContent = '타일을 눌러 경로를 시작하세요. 조합 가능한 이웃이 빛납니다.';
  }
}
function setPath(path: number[]) {
  selected = path;
  previewInfo = path.length >= 2 ? simulate(state, path) : null;
  render();
}
function cellFromPoint(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.tile');
  return el ? Number(el.dataset.i) : null;
}
function extendTo(i: number) {
  if (selected.length >= 2 && selected[selected.length - 2] === i) {
    setPath(selected.slice(0, -1));
    dragMoved = true;
    return;
  }
  if (!selected.length || selected.includes(i) || selected.length >= 4) return;
  const last = selected[selected.length - 1];
  if (!adjacent(last, i)) return;
  const path = [...selected, i];
  if (isRecipePrefix(state, path)) {
    setPath(path);
    dragMoved = true;
    audio.select();
    void haptic('light');
  }
}
boardEl.addEventListener('pointerdown', event => {
  if (busy || state.over) return;
  audio.unlock();
  const i = cellFromPoint(event.clientX, event.clientY);
  if (i === null) return;
  pointerActive = true;
  dragMoved = false;
  boardEl.setPointerCapture?.(event.pointerId);
  if (selected.length && selected[selected.length - 1] === i && previewInfo) {
    void execute(selected);
    pointerActive = false;
    return;
  }
  if (!selected.length || !adjacent(selected[selected.length - 1], i)) setPath([i]);
  else extendTo(i);
  audio.select();
  longPressTimer = window.setTimeout(() => {
    const tile = state.board[i];
    if (tile) showEncyclopedia(tile.id);
  }, 650);
});
boardEl.addEventListener('pointermove', event => {
  if (!pointerActive || busy) return;
  const i = cellFromPoint(event.clientX, event.clientY);
  if (i !== null) extendTo(i);
});
window.addEventListener('pointerup', () => {
  if (longPressTimer) clearTimeout(longPressTimer);
  if (pointerActive && dragMoved && selected.length >= 2 && previewInfo) void execute(selected);
  pointerActive = false;
  dragMoved = false;
});
window.addEventListener('pointercancel', () => {
  pointerActive = false;
  dragMoved = false;
  if (longPressTimer) clearTimeout(longPressTimer);
});

async function execute(path: number[]) {
  if (busy || state.over) return;
  const sim = simulate(state, path);
  if (!sim) return;
  busy = true;
  undoStack.push(clone(state));
  if (undoStack.length > 3) undoStack.shift();
  selected = []; previewInfo = null;
  for (const step of sim.steps) {
    state.board = clone(step.board);
    state.pool = [...step.pool];
    state.temp = step.temp; state.ph = step.ph; state.score = step.score;
    render(step.highlightCells, step.type === 'sort' ? step.highlightCells : []);
    log(step.label);
    if (step.popup && step.label) popup(step.label);
    if (step.type === 'synthesis') { audio.synthesis(); void haptic('medium'); }
    if (step.type === 'sort' && step.highlightCells.length) { audio.flip(); void haptic('medium'); }
    if (step.type === 'cascade') { audio.chain(step.chainDepth ?? 1); void haptic('heavy'); }
    await wait(260);
  }
  state = sim.state;
  state.turn++;
  const cfg = STAGES[state.stage];
  if (cfg.eventTurn === state.turn) {
    applyHomeostasis(state, cfg.heat ?? 0, -.4);
    sortBoard(state);
    popup(`열 스트레스 +${cfg.heat}°C`);
    render();
    await wait(300);
  }
  updateDenaturation(state);
  busy = false;
  log(sim.popups.join(' · ') || '반응 완료');
  render();
  await save();
  checkEnd();
}
function showSheet(html: string) {
  $('#sheet').innerHTML = html;
  $('#overlay').classList.add('open');
}
function closeOverlay() { $('#overlay').classList.remove('open'); }
function showEncyclopedia(id: TileId) {
  const def = TILES[id];
  const moveText = def.move === 'dynamic'
    ? '↕ pH > pI 부상(↑) / pH ≤ pI 침강(↓)'
    : def.move === 'up' ? '↑ 항상 부상' : def.move === 'down' ? '↓ 항상 침강' : '◆ 고정/경계';
  showSheet(`<h2>A-Level 도감</h2>
    <div class="ency-list">${Object.entries(TILES).map(([key, value]) => `<button data-ency="${key}">${value.name}</button>`).join('')}</div>
    <h3>${def.name} · ${def.ko}</h3><p>${def.desc}</p><p>이동 규칙: ${moveText}</p>
    <p>발견 기록: ${state.discovered.length ? state.discovered.join(', ') : '아직 없음'}</p>
    <button class="btn primary" id="closeSheet">닫기</button>`);
  document.querySelectorAll<HTMLButtonElement>('[data-ency]').forEach(button => {
    button.onclick = () => showEncyclopedia(button.dataset.ency as TileId);
  });
  $('#closeSheet').onclick = closeOverlay;
}
function showShop(earned: number) {
  audio.clear();
  const offers = shuffle(UPGRADES.filter(u => !state.upgrades.includes(u.id)), state.stage * 131 + state.credits).slice(0, 3);
  showSheet(`<h2>Stage 클리어!</h2><p>크레딧 +${earned} · 보유 ${state.credits}</p>
    <div class="shop">${offers.map(u => `<button data-upgrade="${u.id}" ${state.credits < u.cost ? 'disabled' : ''}><b>${u.name} · ${u.cost}💎</b><span>${u.desc}</span></button>`).join('')}</div>
    <button class="btn primary" id="nextStage">다음 스테이지</button>`);
  document.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach(button => {
    button.onclick = () => buyUpgrade(button.dataset.upgrade!);
  });
  $('#nextStage').onclick = nextStage;
}
function buyUpgrade(id: string) {
  const upgrade = UPGRADES.find(u => u.id === id);
  if (!upgrade || state.credits < upgrade.cost) return;
  state.credits -= upgrade.cost;
  state.upgrades.push(id);
  if (id === 'lysosome') {
    const i = state.board.findIndex(t => t?.denatured);
    if (i >= 0) state.board[i] = null;
    refill(state); sortBoard(state);
  }
  if (id === 'chaperone') {
    for (const tile of state.board) if (tile) { tile.denatured = false; tile.stress = 0; }
    state.temp = 37; state.ph = 7.3;
  }
  void save();
  showShop(0);
}
function nextStage() {
  closeOverlay();
  if (state.stage >= STAGES.length - 1) {
    showSheet('<h2>Act 1 클리어</h2><p>세포 대사 엔진을 완성했습니다.</p><button class="btn primary" id="newRun">새 런</button>');
    $('#newRun').onclick = () => { closeOverlay(); state = newRun(); undoStack = []; render(); void save(); };
    return;
  }
  startStage(state, state.stage + 1);
  undoStack = [];
  render();
  void save();
}
function checkEnd() {
  const cfg = STAGES[state.stage];
  if (state.score >= cfg.target) {
    const earned = 40 + Math.floor((state.score - cfg.target) / 100) * 5 + state.pool.length;
    state.credits += earned;
    void save();
    showShop(earned);
    return;
  }
  if ((state.pool.length === 0 && validMoves(state).length === 0) || state.temp >= 48 || state.ph < 5.5 || state.ph > 9.0) {
    state.over = true;
    showSheet('<h2>런 종료</h2><p>항상성 붕괴 또는 풀 소진입니다. 도감 발견은 유지됩니다.</p><button class="btn primary" id="newRun">새 런</button>');
    $('#newRun').onclick = () => { closeOverlay(); state = newRun(); undoStack = []; render(); void save(); };
  }
}
$('#undoBtn').onclick = () => {
  if (!undoStack.length || state.undo <= 0) return;
  const previous = undoStack.pop()!;
  const undo = state.undo - 1;
  state = previous; state.undo = undo;
  selected = []; previewInfo = null;
  render(); void save();
};
$('#infoBtn').onclick = () => showEncyclopedia(selected.length ? state.board[selected[0]]?.id ?? 'alpha' : 'alpha');
$('#muteBtn').onclick = () => { audio.muted = !audio.muted; render(); void save(); };
$('#hintBtn').onclick = () => {
  const moves = validMoves(state);
  if (!moves.length) { log('현재 가능한 조합이 없습니다.'); return; }
  setPath([moves[0][0]]);
  log('빛나는 이웃으로 경로를 이어보세요.');
};
$('#overlay').addEventListener('click', event => {
  if ((event.target as HTMLElement).id === 'overlay') closeOverlay();
});
void load().then(() => {
  render();
  log('타일을 눌러 경로를 시작하세요.');
});
