import { Value } from '@sinclair/typebox/value';
import { withDefaults as applyDefaults } from './defaults';
import { Manifest, type ManifestInput, type SceneT, type PanelT, type ActionT, type PieceT } from './schema';

/** Thrown when a manifest is not a valid book. `problems` lists every one found, not just the first. */
export class BookError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super('Invalid pop-up book manifest:\n  - ' + problems.join('\n  - '));
    this.name = 'BookError';
    this.problems = problems;
  }
}

/** A scene with its id and its pieces sorted back to front (the order they must be drawn in). */
export interface BookScene extends Omit<SceneT, 'pieces'> {
  readonly id: string;
  readonly pieces: readonly PieceT[];
}

/** A validated, fully defaulted and indexed book. Only `createBook` makes these. */
export interface Book {
  readonly manifest: ManifestInput;
  readonly title: string;
  readonly spreads: readonly string[];
  readonly spreadWidth: number;
  readonly pageWidth: number;
  readonly pageHeight: number;
  scene(id: string): BookScene;
  panel(id: string): PanelT;
  hasScene(id: string): boolean;
  /** Scenes reachable from each spread through `enter` hotspots, depth first, for the contents menu. */
  readonly contents: readonly ContentsEntry[];
}

export interface ContentsEntry {
  readonly spread: string;
  /** Route segments from the spread to this scene, spread first: ['village', 'church']. */
  readonly route: readonly string[];
  readonly title: string;
  readonly depth: number;
}

function actionsOf(scene: SceneT): { piece: string; hotspot: string; action: ActionT }[] {
  return scene.pieces.flatMap((p) => p.hotspots.map((h) => ({ piece: p.id, hotspot: h.id, action: h.action })));
}

/** Width of a pull tab, in book px (see the stylesheet). */
export const TAB_WIDTH = 44;

function crossCheck(m: ManifestInput): string[] {
  const problems: string[] = [];
  const sceneIds = new Set(Object.keys(m.scenes));
  const spreads = new Set(m.spreads);
  m.spreads.forEach((s) => { if (!sceneIds.has(s)) problems.push(`spreads: "${s}" is not a scene`); });
  if (spreads.size !== m.spreads.length) problems.push('spreads: a scene is listed twice');

  for (const [sid, scene] of Object.entries(m.scenes)) {
    const pieceIds = new Set<string>();
    for (const piece of scene.pieces) {
      if (pieceIds.has(piece.id)) problems.push(`scenes.${sid}: piece "${piece.id}" appears twice`);
      pieceIds.add(piece.id);
      if (piece.x < 0 || piece.x + piece.width > m.page.width * 2) problems.push(`scenes.${sid}.${piece.id}: sticks out past the side of the spread (x ${piece.x}, width ${piece.width}, spread ${m.page.width * 2})`);
      if (piece.depth > m.page.height) problems.push(`scenes.${sid}.${piece.id}: depth ${piece.depth} is beyond the far edge of the page (${m.page.height})`);
      const mech = piece.mechanism;
      if (mech) {
        const spread = m.page.width * 2;
        const along = mech.kind === 'pull' ? 0 : mech.travel;
        const lo = Math.min(mech.tabX, mech.tabX + along), hi = Math.max(mech.tabX, mech.tabX + along) + TAB_WIDTH;
        if (mech.kind === 'pull' && mech.travel < 0) problems.push(`scenes.${sid}.${piece.id}: a pull tab's travel is how far it comes out of the page, so it must be positive`);
        if (mech.travel === 0) problems.push(`scenes.${sid}.${piece.id}: mechanism travel is 0, so the tab cannot move`);
        if (lo < 0 || hi > spread) problems.push(`scenes.${sid}.${piece.id}: the tab's slot (${lo} to ${hi}) runs off the spread (0 to ${spread})`);
        if (mech.kind !== 'slide' && (mech.carry !== undefined || mech.path !== undefined)) problems.push(`scenes.${sid}.${piece.id}: "carry" and "path" only apply to a slide; a ${mech.kind} moves nothing by itself`);
        if (mech.carry !== undefined && mech.path !== undefined) problems.push(`scenes.${sid}.${piece.id}: give a slide "carry" or "path", not both`);
        const below = mech.path?.find((pt) => pt[1] < 0);
        if (below) problems.push(`scenes.${sid}.${piece.id}: the path goes ${-below[1]} px below the page at [${below[0]}, ${below[1]}]; start it higher (a path may begin above [0, 0])`);
        const xs = mech.kind !== 'slide' ? [0] : mech.path ? mech.path.map((pt) => pt[0]) : [0, mech.carry ?? mech.travel];
        const minX = Math.min(0, ...xs), maxX = Math.max(0, ...xs);
        if (piece.x + minX < 0 || piece.x + piece.width + maxX > spread) problems.push(`scenes.${sid}.${piece.id}: sliding by ${minX} to ${maxX} px takes the piece off the spread`);
      }
      const hotspotIds = new Set<string>();
      for (const h of piece.hotspots) {
        if (hotspotIds.has(h.id)) problems.push(`scenes.${sid}.${piece.id}: hotspot "${h.id}" appears twice`);
        hotspotIds.add(h.id);
      }
    }
    for (const { piece, hotspot, action } of actionsOf(scene)) {
      const where = `scenes.${sid}.${piece}.${hotspot}`;
      if (action.type === 'enter' && !sceneIds.has(action.scene)) problems.push(`${where}: enters "${action.scene}", which is not a scene`);
      if (action.type === 'enter' && spreads.has(action.scene)) problems.push(`${where}: enters "${action.scene}", which is a spread; use { type: "spread" } to turn to it`);
      if (action.type === 'spread' && !spreads.has(action.spread)) problems.push(`${where}: turns to "${action.spread}", which is not in spreads`);
      if (action.type === 'panel' && !(action.panel in m.panels)) problems.push(`${where}: opens panel "${action.panel}", which is not in panels`);
    }
  }
  return problems;
}

function buildContents(m: ManifestInput): ContentsEntry[] {
  const out: ContentsEntry[] = [];
  const walk = (spread: string, route: string[], seen: Set<string>) => {
    const id = route[route.length - 1];
    if (id === undefined) throw new Error('bug: empty route while building contents');
    const scene = m.scenes[id];
    if (!scene) throw new Error('bug: contents reached unknown scene ' + id);
    out.push({ spread, route, title: scene.title, depth: route.length - 1 });
    for (const { action } of actionsOf(scene)) {
      if (action.type === 'enter' && !seen.has(action.scene)) {
        walk(spread, [...route, action.scene], new Set([...seen, action.scene]));
      }
    }
  };
  m.spreads.forEach((s) => walk(s, [s], new Set([s])));
  return out;
}

/**
 * Validate a manifest and return a ready-to-use Book. Throws BookError listing every
 * problem: schema errors (with their paths) and broken references between scenes, panels
 * and spreads. Defaults documented in the schema are applied to a copy; the input is not changed.
 */
export function createBook(input: unknown): Book {
  const withDefaults = applyDefaults(Manifest, structuredClone(input));
  const schemaProblems = [...Value.Errors(Manifest, withDefaults)].map((e) => `${e.path || '(root)'}: ${e.message}`);
  if (schemaProblems.length) throw new BookError(schemaProblems);
  const m = withDefaults as ManifestInput;
  const refProblems = crossCheck(m);
  if (refProblems.length) throw new BookError(refProblems);

  const scenes = new Map<string, BookScene>(
    Object.entries(m.scenes).map(([id, s]) => [id, Object.freeze({ ...s, id, pieces: [...s.pieces].sort((a, b) => b.depth - a.depth) })]),
  );
  const contents = buildContents(m);

  return Object.freeze({
    manifest: m,
    title: m.title,
    spreads: Object.freeze([...m.spreads]),
    pageWidth: m.page.width,
    pageHeight: m.page.height,
    spreadWidth: m.page.width * 2,
    contents: Object.freeze(contents),
    hasScene: (id: string) => scenes.has(id),
    scene(id: string): BookScene {
      const s = scenes.get(id);
      if (!s) throw new Error(`bug: unknown scene "${id}"`);
      return s;
    },
    panel(id: string): PanelT {
      const p = m.panels[id];
      if (!p) throw new Error(`bug: unknown panel "${id}"`);
      return p;
    },
  });
}
