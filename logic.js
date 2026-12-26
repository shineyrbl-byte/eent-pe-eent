// Falling blocks: seven shapes, shuffled bags, wall kicks, hold, ghost, lock delay.
export const W = 10, H = 22, HIDDEN = 2, LOCK = 0.5, RESETS = 15;
export const SHAPES = { I: [[0, 1], [1, 1], [2, 1], [3, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]] };
export const NAMES = Object.keys(SHAPES);
const size = (n) => (n === 'I' ? 4 : 3);
export const cells = (n, r) => { let c = SHAPES[n]; if (n === 'O') return c; for (let i = 0; i < (r & 3); i++) c = c.map(([x, y]) => [size(n) - 1 - y, x]); return c; };
// Standard kick tables, y pointing down.
const JLSTZ = { '01': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '12': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '23': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '30': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]] };
const IK = { '01': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]], '12': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]], '23': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]], '30': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]] };
const kicks = (n, a, b) => { const t = n === 'I' ? IK : JLSTZ; return t[`${a}${b}`] ?? t[`${b}${a}`].map(([x, y]) => [-x, -y]); };
const bag = (g) => { const b = [...NAMES]; for (let i = 6; i > 0; i--) { const j = Math.floor(g.rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const seconds = (level) => (0.8 - (Math.min(level, 20) - 1) * 0.007) ** (Math.min(level, 20) - 1); // per row
export const fits = (g, p) => cells(p.n, p.r).every(([x, y]) => { const a = p.x + x, b = p.y + y; return a >= 0 && a < W && b < H && (b < 0 || !g.grid[b][a]); });
export function newGame(rand = Math.random) { const g = { rand, grid: Array.from({ length: H }, () => Array(W).fill(null)), queue: [], held: null, canHold: true, score: 0, lines: 0, level: 1, combo: -1, over: false, fall: 0, lock: 0, resets: 0, event: null, p: null }; spawn(g); return g; }
function spawn(g, n) {
  while (g.queue.length < 6) g.queue.push(...bag(g)); g.p = { n: n ?? g.queue.shift(), r: 0, x: 3, y: 0 }; g.fall = g.lock = g.resets = 0;
  if (!fits(g, g.p)) { g.over = true; g.event = { type: 'over' }; }
}
const nudge = (g, p) => { if (!fits(g, p)) return false; g.p = p; if (g.resets < RESETS && g.lock > 0) { g.lock = 0; g.resets++; } return true; };
export const move = (g, dx) => !g.over && nudge(g, { ...g.p, x: g.p.x + dx });
export function rotate(g, dir = 1) { if (g.over) return false; if (g.p.n === 'O') return true; const r = (g.p.r + dir + 4) & 3; return kicks(g.p.n, g.p.r, r).some(([x, y]) => nudge(g, { ...g.p, r, x: g.p.x + x, y: g.p.y + y })); }
export function down(g, points = 1) { if (g.over || !fits(g, { ...g.p, y: g.p.y + 1 })) return false; g.p = { ...g.p, y: g.p.y + 1 }; g.score += points; g.fall = 0; g.lock = 0; return true; }
export const ghost = (g) => { let p = g.p; while (fits(g, { ...p, y: p.y + 1 })) p = { ...p, y: p.y + 1 }; return p; };
export function drop(g) { if (g.over) return; const y = ghost(g).y; g.score += (y - g.p.y) * 2; g.p = { ...g.p, y }; place(g); }
export function hold(g) { if (g.over || !g.canHold) return false; const n = g.held; g.held = g.p.n; spawn(g, n ?? undefined); g.canHold = false; return true; }
function place(g) {
  const at = cells(g.p.n, g.p.r).map(([x, y]) => [g.p.x + x, g.p.y + y]); for (const [x, y] of at) if (y >= 0) g.grid[y][x] = g.p.n;
  if (at.every(([, y]) => y < HIDDEN)) { g.over = true; g.event = { type: 'over' }; return; }
  const full = g.grid.flatMap((row, y) => (row.every(Boolean) ? [y] : [])), rows = full.map((y) => g.grid[y]); g.grid = g.grid.filter((_, y) => !full.includes(y)); while (g.grid.length < H) g.grid.unshift(Array(W).fill(null));
  g.combo = full.length ? g.combo + 1 : -1; const n = full.length; let up = false;
  if (n) { g.score += [0, 100, 300, 500, 800][n] * g.level + Math.max(0, g.combo) * 50 * g.level; g.lines += n; const l = 1 + Math.floor(g.lines / 10); up = l > g.level; g.level = l; }
  g.canHold = true; g.event = { type: n ? 'clear' : 'place', n, full, rows, up }; spawn(g);
}
export function tick(g, dt) {
  if (g.over) return; if (!fits(g, { ...g.p, y: g.p.y + 1 })) { g.lock += dt; if (g.lock >= LOCK) place(g); return; }
  g.fall += dt; const s = seconds(g.level); while (g.fall >= s && fits(g, { ...g.p, y: g.p.y + 1 })) { g.fall -= s; g.p = { ...g.p, y: g.p.y + 1 }; }
}
