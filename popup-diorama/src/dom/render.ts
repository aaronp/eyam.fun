import { TAB_WIDTH, type Book } from '../book';
import { mechanismPose } from '../core/mechanism';
import type { Layer } from '../core/layers';
import type { Particle } from '../core/particles';
import type { ArtT, BlockT, HotspotT, PieceT } from '../schema';

type Attrs = Record<string, string | number | boolean | null | undefined>;
type Child = Node | string | null | undefined | false;

/** Create an element. Text children become text nodes (never markup). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function icon(path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', path);
  svg.append(p);
  return svg;
}

export const ICONS = {
  prev: 'M15 18l-6-6 6-6',
  next: 'M9 18l6-6-6-6',
  out: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
  close: 'M18 6 6 18M6 6l12 12',
} as const;

/** Artwork as an element filling its box. SVG markup is trusted author content. */
export function renderArt(art: ArtT, where: string): Element {
  if ('svg' in art) {
    const t = document.createElement('template');
    t.innerHTML = art.svg.trim();
    const el = t.content.firstElementChild;
    if (!el || el.tagName.toLowerCase() !== 'svg' || t.content.childElementCount !== 1) {
      throw new Error(`${where}: art.svg must be exactly one <svg> element`);
    }
    el.classList.add('art');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('focusable', 'false');
    return el;
  }
  const img = h('img', { class: 'art', src: art.src, alt: art.alt, draggable: 'false', decoding: 'async' });
  if (art.alt === '') img.setAttribute('aria-hidden', 'true');
  return img;
}

export interface HotspotRef {
  readonly scene: string;
  readonly piece: string;
  readonly hotspot: string;
}

function renderHotspot(ref: HotspotRef, hs: HotspotT): HTMLButtonElement {
  return h(
    'button',
    {
      type: 'button',
      class: 'hotspot',
      'aria-label': hs.label,
      'data-scene': ref.scene,
      'data-piece': ref.piece,
      'data-hotspot': hs.id,
      style: `left:${hs.x}px;top:${hs.y}px;width:${hs.w}px;height:${hs.h}px`,
    },
    h('span', { class: 'tag', 'aria-hidden': 'true' }, hs.label),
  );
}

/** Pulls of the pull tabs, by `scene/piece`. A tab that has never been touched is at rest (0). */
export type Pulls = ReadonlyMap<string, number>;
export const pullKey = (scene: string, piece: string) => `${scene}/${piece}`;

function renderPiece(scene: string, piece: PieceT, live: boolean, pulls: Pulls): HTMLElement {
  const pose = piece.mechanism ? mechanismPose(piece.mechanism, pulls.get(pullKey(scene, piece.id)) ?? 0) : null;
  const el = h('div', {
    class: ['pop', piece.className].filter(Boolean).join(' '),
    'data-piece': piece.id,
    style: `left:${piece.x}px;bottom:${piece.depth}px;width:${piece.width}px;height:${piece.height}px;animation-delay:${piece.delayMs}ms` +
      (pose ? `;--pull:${pose.pull};--sx:${pose.shiftX}px;--sy:${-pose.shiftY}px` : ''),
  });
  el.append(renderArt(piece.art, `scenes.${scene}.${piece.id}`));
  if (live) piece.hotspots.forEach((hs) => el.append(renderHotspot({ scene, piece: piece.id, hotspot: hs.id }, hs)));
  return el;
}

/** One layer: a copy of a scene, live (3D, clickable) or flat (folded, for page turns). */
export function renderLayer(book: Book, layer: Layer, pulls: Pulls): HTMLElement {
  const scene = book.scene(layer.scene);
  const half = layer.side !== 'both';
  const left = layer.side === 'R' ? book.pageWidth : 0;
  const el = h('div', {
    class: ['layer', layer.mode, layer.role === 'live' || layer.role === 'under' ? null : layer.role, layer.dir].filter(Boolean).join(' '),
    'data-layer': layer.key,
    style: `left:${left}px;width:${half ? book.pageWidth : book.spreadWidth}px;${layer.mode === 'flat' ? `background-color:${scene.paper}` : ''}`,
  });
  const inner = h('div', { class: 'inner', style: `left:${-left}px` });
  const sceneEl = h('div', { class: layer.folding ? 'scene folding' : 'scene', 'data-scene': scene.id });
  if (scene.flat) sceneEl.append(h('div', { class: 'flatart' }, renderArt(scene.flat, `scenes.${scene.id}.flat`)));
  const live = layer.mode === 'live';
  scene.pieces.forEach((p) => sceneEl.append(renderPiece(scene.id, p, live, pulls)));
  scene.pieces.forEach((p) => { if (p.mechanism) sceneEl.append(...renderTab(scene.id, p, live, pulls)); });
  inner.append(sceneEl);
  el.append(inner);
  return el;
}

export function renderParticles(list: readonly Particle[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  list.forEach((p) =>
    frag.append(h('span', {
      class: `p ${p.kind}`,
      style: `left:${p.x.toFixed(2)}%;${p.kind === 'motes' ? `top:${p.y.toFixed(2)}%;` : ''}width:${p.size.toFixed(1)}px;height:${p.size.toFixed(1)}px;animation-duration:${p.duration.toFixed(2)}s;animation-delay:${p.delay.toFixed(2)}s`,
    })),
  );
  return frag;
}

/** Plain-text blocks as semantic HTML. */
export function renderBlocks(blocks: readonly BlockT[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const b of blocks) {
    switch (b.type) {
      case 'heading': frag.append(h('h3', {}, b.text)); break;
      case 'paragraph': frag.append(h('p', {}, b.text)); break;
      case 'list': frag.append(h('ul', {}, ...b.items.map((i) => h('li', {}, i)))); break;
      case 'links': frag.append(h('ul', {}, ...b.items.map((i) => h('li', {}, h('a', { href: i.href, rel: /^https?:/.test(i.href) ? 'noopener' : null, target: /^https?:/.test(i.href) ? '_blank' : null }, i.label))))); break;
    }
  }
  return frag;
}

const GRIP = 'M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3';
const GRIP_OUT = 'M12 6v12M9 9l3-3 3 3M9 15l3 3 3-3';

/** A pull tab and the slot it runs in, cut into the near edge of the page. */
function renderTab(scene: string, piece: PieceT, live: boolean, pulls: Pulls): HTMLElement[] {
  const m = piece.mechanism;
  if (!m) throw new Error(`bug: ${scene}.${piece.id} has no mechanism`);
  const pose = mechanismPose(m, pulls.get(pullKey(scene, piece.id)) ?? 0);
  const slot = m.kind === 'pull'
    ? h('div', { class: 'slot slit', style: `left:${m.tabX - 4}px;width:${TAB_WIDTH + 8}px` })
    : h('div', { class: 'slot', style: `left:${Math.min(m.tabX, m.tabX + m.travel)}px;width:${Math.abs(m.travel) + TAB_WIDTH}px` });
  const place = `left:${pose.tabLeft}px;--out:${pose.tabOut}px`;
  const pct = Math.round(pose.pull * 100);
  const tab = h(
    'div',
    live
      ? { class: `tab ${m.kind}`, role: 'slider', tabindex: 0, 'aria-label': m.label, 'aria-orientation': m.kind === 'pull' ? 'vertical' : 'horizontal', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-valuetext': `${pct}% ${m.kind === 'pull' ? 'out' : 'pulled'}`, 'data-scene': scene, 'data-piece': piece.id, style: place }
      : { class: `tab ${m.kind}`, 'aria-hidden': 'true', style: place },
    icon(m.kind === 'pull' ? GRIP_OUT : GRIP),
    live ? h('span', { class: 'tag', 'aria-hidden': 'true' }, m.label) : null,
  );
  return [slot, tab];
}
