import { describe, expect, it } from 'vitest';
import { BookError, createBook } from '../src/book';
import { cameraFromDrag, initialCamera } from '../src/core/camera';
import { layers } from '../src/core/layers';
import { lighting } from '../src/core/light';
import { currentScene, stepNav, trail } from '../src/core/nav';
import { particles } from '../src/core/particles';
import { decodeRoute, encodeRoute } from '../src/core/route';
import { initialView, plan, type Plan, type View } from '../src/core/timeline';
import { createController, type Scheduler } from '../src/controller';
import { fixtureManifest } from './fixture';

const book = () => createBook(fixtureManifest());
/** Apply every step of a plan, in order: where the plan ends up. */
const settle = (p: Plan): View => p.steps.reduce((v, s) => s.next(v), p.now);

describe('createBook', () => {
  it('fills documented defaults without changing the input', () => {
    const input = fixtureManifest();
    const b = createBook(input);
    expect(b.manifest.camera.pitch).toBe(50);
    expect(b.manifest.motion.flipMs).toBe(720);
    expect(b.manifest.light.direction).toEqual([-0.45, -0.65, 0.61]);
    expect(b.scene('village').pieces[0]?.delayMs).toBe(0);
    expect(input).not.toHaveProperty('camera');
  });

  it('sorts pieces back to front', () => {
    expect(book().scene('village').pieces.map((p) => p.id)).toEqual(['church', 'crier']);
  });

  it('lists every schema problem with its path', () => {
    const m = fixtureManifest();
    delete m.title;
    (m.scenes as Record<string, Record<string, unknown>>).hills!.paper = 7;
    const err = (() => { try { createBook(m); } catch (e) { return e; } })();
    expect(err).toBeInstanceOf(BookError);
    const problems = (err as BookError).problems.join('\n');
    expect(problems).toContain('title');
    expect(problems).toContain('/scenes/hills/paper');
  });

  it('rejects broken references between scenes, spreads and panels', () => {
    const m = fixtureManifest() as { spreads: string[]; panels: Record<string, unknown> };
    m.spreads.push('nowhere');
    m.panels = {};
    expect(() => createBook(m)).toThrowError(/"nowhere" is not a scene[\s\S]*panel "news"/);
  });

  it('indexes reachable scenes for the contents menu', () => {
    expect(book().contents.map((c) => c.route.join('/'))).toEqual(['village', 'village/church', 'village/church/vestry', 'hills']);
  });
});

describe('navigation and routes', () => {
  it('enters, steps out and turns', () => {
    const b = book();
    const inside = stepNav(b, { spread: 0, path: [] }, { type: 'enter', scene: 'church', origin: [30, 40] });
    expect(currentScene(b, inside)).toBe('church');
    expect(trail(b, inside)).toEqual(['village', 'church']);
    expect(stepNav(b, inside, { type: 'popTo', depth: 0 })).toEqual({ spread: 0, path: [] });
    expect(() => stepNav(b, inside, { type: 'turn', to: 1 })).toThrow(/cannot turn/);
  });

  it('round-trips routes and explains bad ones', () => {
    const b = book();
    const r = decodeRoute(b, '#/village/church/vestry');
    expect(r.ok && encodeRoute(b, r.nav)).toBe('/village/church/vestry');
    expect(decodeRoute(b, '')).toEqual({ ok: true, nav: { spread: 0, path: [] } });
    expect(decodeRoute(b, '/hills/church')).toEqual({ ok: false, reason: '"church" cannot be reached from "hills"' });
    expect(decodeRoute(b, '/moon')).toMatchObject({ ok: false });
  });
});

describe('timeline', () => {
  const start = () => initialView({ spread: 0, path: [] }, '#fff');

  it('turns a page: fold, flip, then idle on the new spread', () => {
    const b = book();
    const p = plan(b, start(), { type: 'turn', to: 1 }, b.manifest.motion, 1);
    expect(p.now.phase).toEqual({ kind: 'fold', to: 1 });
    expect(p.steps.map((s) => s.at)).toEqual([380, 1100]);
    expect(settle(p)).toMatchObject({ nav: { spread: 1, path: [] }, phase: { kind: 'idle' } });
  });

  it('dives into a portal and remembers where it was entered', () => {
    const b = book();
    const p = plan(b, start(), { type: 'enter', scene: 'church', origin: [31, 40], veil: '#000', piece: 'church' }, b.manifest.motion, 1);
    expect(p.now).toMatchObject({ phase: { kind: 'open' }, activating: 'church', origin: [31, 40] });
    const end = settle(p);
    expect(end.nav.path).toEqual([{ scene: 'church', origin: [31, 40] }]);
    expect(end.activating).toBeNull();
  });

  it('steps out by zooming back to the entry point', () => {
    const b = book();
    const inside: View = { ...start(), nav: { spread: 0, path: [{ scene: 'church', origin: [31, 40] }] } };
    const p = plan(b, inside, { type: 'popTo', depth: 0, origin: [50, 50], veil: '#000' }, b.manifest.motion, 1);
    const afterRetreat = p.steps[0]!.next(p.now);
    expect(afterRetreat).toMatchObject({ phase: { kind: 'return' }, origin: [31, 40], nav: { path: [] } });
  });

  it('scales durations for reduced motion and refuses to overlap animations', () => {
    const b = book();
    const p = plan(b, start(), { type: 'turn', to: 1 }, b.manifest.motion, 0.01);
    expect(p.steps.map((s) => s.at)).toEqual([4, 11]);
    expect(() => plan(b, p.now, { type: 'turn', to: 1 }, b.manifest.motion, 1)).toThrow(/during "fold"/);
  });

  it('draws four flat half-scenes while the leaf turns', () => {
    const b = book();
    const flipping: View = { ...start(), phase: { kind: 'flip', to: 1 } };
    expect(layers(b, flipping).map((l) => `${l.role}:${l.scene}:${l.side}`)).toEqual([
      'under:village:L', 'under:hills:R', 'leaf-front:village:R', 'leaf-back:hills:L',
    ]);
    expect(layers(b, { ...start(), phase: { kind: 'fold', to: 1 } })).toMatchObject([{ mode: 'live', folding: true }]);
  });
});

describe('camera, light and particles', () => {
  it('drags within limits: up tips the far edge away', () => {
    const cfg = book().manifest.camera;
    expect(cameraFromDrag(cfg, initialCamera(cfg), 0, -40).pitch).toBeCloseTo(58.8);
    expect(cameraFromDrag(cfg, initialCamera(cfg), 10000, 10000)).toEqual({ pitch: cfg.pitchMin, yaw: cfg.yawMax });
  });

  it('leaves the starting view as painted and shades away from it', () => {
    const b = book();
    const ref = initialCamera(b.manifest.camera);
    const same = lighting(b.manifest.light, ref, ref);
    expect(same.pieceFilter).toContain('brightness(1.000)');
    expect(same.pageTint).toBe('rgba(255,255,255,0.000)');
    const turned = lighting(b.manifest.light, { pitch: 50, yaw: 45 }, ref);
    expect(turned.pieceFilter).toMatch(/^drop-shadow\(16\.0px/);
    expect(turned.pageTint.startsWith('rgba(0,0,0,')).toBe(true);
  });

  it('places particles the same way for the same seed', () => {
    const ambient = { kind: 'snow' as const, count: 4 };
    expect(particles(ambient, 7)).toEqual(particles(ambient, 7));
    expect(particles(ambient, 7)).not.toEqual(particles(ambient, 8));
    expect(particles(undefined, 7)).toEqual([]);
  });
});

describe('controller', () => {
  /** A scheduler whose clock only moves when the test says so. */
  function manualClock() {
    let now = 0;
    let jobs: { at: number; run: () => void }[] = [];
    const scheduler: Scheduler = {
      after(ms, run) {
        const job = { at: now + ms, run };
        jobs.push(job);
        return () => { jobs = jobs.filter((j) => j !== job); };
      },
    };
    const advance = (ms: number) => {
      now += ms;
      const due = jobs.filter((j) => j.at <= now).sort((a, b) => a.at - b.at);
      jobs = jobs.filter((j) => j.at > now);
      due.forEach((j) => j.run());
    };
    return { scheduler, advance };
  }

  it('runs a page turn over time and ignores input while busy', () => {
    const clock = manualClock();
    const c = createController({ book: book(), scheduler: clock.scheduler, motionScale: 1, nav: { spread: 0, path: [] } });
    const seen: string[] = [];
    c.subscribe((v) => seen.push(v.phase.kind));
    expect(c.run({ type: 'turn', to: 1 })).toBe(true);
    expect(c.run({ type: 'turn', to: 1 })).toBe(false);
    clock.advance(400);
    clock.advance(800);
    expect(seen).toEqual(['fold', 'flip', 'idle']);
    expect(c.view().nav.spread).toBe(1);
  });

  it('cancels pending steps on dispose', () => {
    const clock = manualClock();
    const c = createController({ book: book(), scheduler: clock.scheduler, motionScale: 1, nav: { spread: 0, path: [] } });
    c.run({ type: 'turn', to: 1 });
    c.dispose();
    clock.advance(5000);
    expect(c.view().phase.kind).toBe('fold');
  });
});
