import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/index';
import type { PopupBookElement } from '../src/dom/element';
import { fixtureManifest } from './fixture';

/** Mount a fresh book; each test gets its own element and clean URL. */
function mount(attrs: Record<string, string> = {}): PopupBookElement {
  const el = document.createElement('popup-book');
  Object.entries({ motion: 'reduce', ...attrs }).forEach(([k, v]) => el.setAttribute(k, v));
  document.body.append(el);
  el.manifest = fixtureManifest();
  return el;
}
const q = <T extends Element = HTMLElement>(el: PopupBookElement, sel: string) => {
  const found = el.shadowRoot!.querySelector<T>(sel);
  if (!found) throw new Error(`no ${sel}`);
  return found;
};

describe('<popup-book>', () => {
  beforeEach(() => { vi.useFakeTimers(); history.replaceState(null, '', '/'); });
  afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); });

  it('renders the first spread with its words and clickable hotspots', () => {
    const el = mount();
    expect(q(el, 'h2').textContent).toBe('Village');
    expect(q(el, '.summary').textContent).toBe('The green.');
    expect(el.shadowRoot!.querySelectorAll('.live .hotspot')).toHaveLength(2);
    expect(q(el, '.hotspot').getAttribute('aria-label')).toBe('Enter the church');
  });

  it('turns pages, then reports where it arrived', () => {
    const el = mount();
    const arrived: string[] = [];
    el.addEventListener('popup-navigate', (e) => arrived.push((e as CustomEvent).detail.route));
    expect(el.turn(1)).toBe(true);
    expect(el.shadowRoot!.querySelectorAll('.layer.flat')).toHaveLength(0); // folding first
    vi.advanceTimersByTime(5);
    expect(el.shadowRoot!.querySelectorAll('.layer.flat')).toHaveLength(4); // leaf turning
    vi.advanceTimersByTime(20);
    expect(q(el, 'h2').textContent).toBe('Hills');
    expect(arrived).toEqual(['/hills']);
    expect(el.turn(1)).toBe(false); // last spread
  });

  it('walks through a portal and back out, keeping the URL in step', () => {
    const el = mount({ routing: 'hash' });
    q<HTMLButtonElement>(el, '[data-hotspot="door"]').click();
    vi.advanceTimersByTime(50);
    expect(q(el, 'h2').textContent).toBe('Church');
    expect(location.hash).toBe('#/village/church');
    expect(q(el, '[aria-current="location"]').textContent).toBe('Church');
    expect(el.stepOut()).toBe(true);
    vi.advanceTimersByTime(50);
    expect(location.hash).toBe('#/village');
  });

  it('opens at the route in the URL', () => {
    history.replaceState(null, '', '#/village/church/vestry');
    const el = mount({ routing: 'hash' });
    expect(q(el, 'h2').textContent).toBe('Vestry');
    expect(el.shadowRoot!.querySelectorAll('.p.motes')).toHaveLength(5);
  });

  it('lets the host cancel an action', () => {
    const el = mount();
    el.addEventListener('popup-action', (e) => e.preventDefault());
    q<HTMLButtonElement>(el, '[data-hotspot="door"]').click();
    vi.advanceTimersByTime(50);
    expect(q(el, 'h2').textContent).toBe('Village');
  });

  it('shows every manifest problem instead of a broken book', () => {
    const el = document.createElement('popup-book');
    document.body.append(el);
    const errors: string[] = [];
    el.addEventListener('popup-error', (e) => errors.push((e as CustomEvent).detail.message));
    expect(() => { el.manifest = { title: 'x' }; }).toThrow(/Invalid pop-up book/);
    expect(q(el, '.error').textContent).toContain('/spreads');
    expect(errors).toHaveLength(1);
  });

  it('refuses unknown attribute values', () => {
    const el = document.createElement('popup-book');
    el.setAttribute('motion', 'slow');
    document.body.append(el);
    expect(() => { el.manifest = fixtureManifest(); }).toThrow(/motion="slow"/);
  });
});

describe('<popup-book> pull tabs', () => {
  afterEach(() => { document.body.replaceChildren(); });

  it('moves a slide with the keyboard and reports it', () => {
    const m = fixtureManifest() as { scenes: { village: { pieces: Record<string, unknown>[] } } };
    m.scenes.village.pieces[1]!.mechanism = { kind: 'slide', label: 'Walk the crier', tabX: 600, travel: 100, carry: 200 };
    const el = document.createElement('popup-book');
    el.setAttribute('motion', 'reduce');
    document.body.append(el);
    el.manifest = m;
    const seen: number[] = [];
    el.addEventListener('popup-mechanism', (e) => seen.push((e as CustomEvent).detail.pull));
    const tab = el.shadowRoot!.querySelector<HTMLElement>('.live .tab')!;
    expect(tab.getAttribute('role')).toBe('slider');
    tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true }));
    expect(seen).toEqual([1]);
    expect(tab.style.left).toBe('700px');
    expect(el.shadowRoot!.querySelector<HTMLElement>('.live [data-piece="crier"]')!.style.getPropertyValue('--sx')).toBe('200px');
    expect(el.shadowRoot!.querySelector('h2')!.textContent).toBe('Village'); // the key did not turn the page
  });
});
