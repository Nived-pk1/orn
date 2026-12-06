/**
 * Step 9.1, item 206 (informal; REPORTED): the pure pointer path against the interaction budget (16 ms a frame). A Shift-click is one
 * `stepPointer` down/up pair; a marquee is a down, 40 moves and an up, with `marqueeFamilies` run on every move over a scene of the
 * render budget (400 nodes / 800 edges) and the stress size (2,000 / 4,000). Hit-testing and React re-render are DOM work and are
 * measured in the browser (stress-browser.measure.ts).   npx tsx tests/measure/pointer-path.measure.ts
 */
import { marqueeFamilies, worldRect } from '@/features/navigator/multi-select';
import { INITIAL_POINTER_STATE, stepPointer, type PointerState } from '@/render/viewport/pointer-machine';
import { syntheticScene } from '@/test-support/viewport-kit';

const q = (a: number[], p: number): number => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] as number;
function time(label: string, fn: () => void, n = 2000): void {
  for (let i = 0; i < 50; i += 1) fn();
  const t: number[] = [];
  for (let i = 0; i < n; i += 1) { const s = performance.now(); fn(); t.push(performance.now() - s); }
  console.log(`${label}: median ${q(t, 0.5).toFixed(3)} ms, p99 ${q(t, 0.99).toFixed(3)} ms, max ${Math.max(...t).toFixed(3)} ms (n=${n})`);
}
time('Shift-click: stepPointer down + up', () => {
  let s: PointerState = INITIAL_POINTER_STATE;
  s = stepPointer(s, { type: 'down', id: 1, kind: 'mouse', x: 10, y: 10, button: 0, hit: { kind: 'hub', id: 'n1' } as never, shift: true }).state;
  stepPointer(s, { type: 'up', id: 1, x: 10, y: 10 });
});
for (const [nodes, edges] of [[400, 800], [2000, 4000]] as const) {
  const scene = syntheticScene(nodes, edges, 7, Math.round(Math.sqrt(nodes) * 400));
  time(`marquee: one marqueeFamilies over ${nodes} nodes`, () => void marqueeFamilies(scene, worldRect({ x: 40, y: 40 }, { x: 1100, y: 700 }, { left: 0, top: 0 }, { x: 0, y: 0, scale: 0.5 })));
  time(`marquee: down, 40 moves (stepPointer + marqueeFamilies each), up, ${nodes} nodes`, () => {
    let s: PointerState = INITIAL_POINTER_STATE;
    s = stepPointer(s, { type: 'down', id: 1, kind: 'mouse', x: 40, y: 40, button: 0, hit: null, shift: true }).state;
    for (let i = 1; i <= 40; i += 1) {
      s = stepPointer(s, { type: 'move', id: 1, x: 40 + i * 26, y: 40 + i * 16 }).state;
      marqueeFamilies(scene, worldRect({ x: 40, y: 40 }, { x: 40 + i * 26, y: 40 + i * 16 }, { left: 0, top: 0 }, { x: 0, y: 0, scale: 0.5 }));
    }
    stepPointer(s, { type: 'up', id: 1, x: 1080, y: 680 });
  }, 300);
}
