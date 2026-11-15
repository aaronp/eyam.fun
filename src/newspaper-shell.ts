/**
 * <newspaper-shell>: masthead, dateline, section navigation and page turning for a newspaper site.
 *
 *   <newspaper-shell variant="broadsheet|tabloid|gazette|digital" name="…" date="…" volume="…" price="…">
 *     <span slot="motto">…</span>  <span slot="ear-left">…</span>  <span slot="ear-right">…</span>
 *     <a slot="actions" href="…">Subscribe</a>       (digital: right side of the header)
 *     <div slot="imprint">…</div>                     (foot of every page: publisher, credits, links)
 *     <news-page name="Front page" id="front">…stories…</news-page>
 *     <news-page name="Article" id="article" nav-hidden>…</news-page>   linkable, not in the navigation
 *   </newspaper-shell>
 *
 * One page shows at a time. Pages are addressed as #page-N or #<id>. Each turn dispatches a
 * "news-page-change" event {index, name} on the shell.
 *
 * The variant chooses the masthead structure; the look comes from CSS custom properties set by the
 * edition's stylesheet (public/css/*.css): --paper, --ink, --accent, --rule, --masthead-font,
 * --display-font, --body-font, --ui-font. Stories are light DOM, styled by the same stylesheet.
 * Dates are passed in as text, never read from a clock.
 */
import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { hashFor, navPages, neighbours, pageFromHash, type PageInfo } from './pages.ts';

export type Variant = 'broadsheet' | 'tabloid' | 'gazette' | 'digital';
const VARIANTS: readonly Variant[] = ['broadsheet', 'tabloid', 'gazette', 'digital'];

export class NewspaperShell extends LitElement {
  static override properties = {
    variant: { type: String, reflect: true }, name: { type: String }, date: { type: String }, volume: { type: String }, price: { type: String },
    pages: { state: true }, current: { state: true },
  };
  declare variant: Variant;
  declare name: string;
  declare date: string;
  declare volume: string;
  declare price: string;
  declare pages: readonly PageInfo[];
  declare current: number;

  static override styles = css`
    :host { display: block; box-sizing: border-box; background: var(--paper); color: var(--ink); font-family: var(--body-font); }
    :host(:not([variant='digital'])) { max-width: 1240px; margin: 0 auto; padding: 22px clamp(14px, 3vw, 32px) 40px; }
    a { color: inherit; }
    button { font: inherit; color: inherit; }
    button:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

    /* ---------- broadsheet */
    .bs-ears { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 16px; }
    .bs-ear { font: italic 13px/1.3 var(--display-font); border: 1px solid currentColor; padding: 6px 10px; max-width: 210px; }
    .bs-ear.right { justify-self: end; text-align: right; }
    .bs-name { margin: 0; text-align: center; font: 400 clamp(42px, 8vw, 104px)/1 var(--masthead-font); }
    .bs-motto { text-align: center; font: italic 14px var(--display-font); margin-top: 6px; }
    .bs-dateline { display: flex; justify-content: space-between; gap: 12px; margin-top: 12px; padding: 5px 0; border-top: 3px double var(--rule); border-bottom: 1px solid var(--rule);
      font: 12px var(--display-font); text-transform: uppercase; letter-spacing: .12em; }
    .bs-nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 18px; padding: 6px 0; border-bottom: 3px double var(--rule); margin-bottom: 18px; }
    .bs-nav button { border: 0; background: none; font: 600 13px var(--display-font); text-transform: uppercase; letter-spacing: .1em; cursor: pointer; padding: 4px 2px; }
    @media (max-width: 700px) { .bs-ears { grid-template-columns: 1fr; } .bs-ear { display: none; } .bs-dateline { flex-direction: column; align-items: center; gap: 2px; } }

    /* ---------- tabloid */
    .tb-top { display: flex; flex-wrap: wrap; align-items: stretch; gap: 10px; }
    .tb-flag { flex: 1 1 380px; display: flex; align-items: center; justify-content: center; padding: 10px 18px; background: var(--accent); color: #fff; }
    .tb-name { margin: 0; font: 400 clamp(52px, 10vw, 128px)/.9 var(--masthead-font); letter-spacing: -.01em; text-transform: uppercase; }
    .tb-puff { flex: 0 1 220px; display: flex; flex-direction: column; justify-content: center; padding: 10px 14px; background: var(--highlight); color: var(--ink);
      font: 700 16px/1.15 var(--ui-font); text-transform: uppercase; }
    .tb-strip { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 16px; padding: 6px 2px; font: 700 12px var(--ui-font); text-transform: uppercase; letter-spacing: .06em; }
    .tb-nav { display: flex; flex-wrap: wrap; gap: 2px; margin-bottom: 16px; background: var(--ink); }
    .tb-nav button { border: 0; background: none; color: var(--paper); font: 400 18px/1 var(--masthead-font); text-transform: uppercase; letter-spacing: .03em; padding: 9px 14px; cursor: pointer; }
    .tb-nav button[aria-current='page'] { background: var(--accent); color: #fff; }
    @media (max-width: 640px) { .tb-puff { display: none; } }

    /* ---------- gazette */
    .gz-rule { display: flex; align-items: center; gap: 10px; color: var(--rule); font-size: 14px; }
    .gz-rule::before, .gz-rule::after { content: ''; flex: 1; border-top: 1px solid var(--rule); }
    .gz-name { margin: 6px 0 0; text-align: center; font: 400 clamp(34px, 6.4vw, 78px)/1 var(--masthead-font); letter-spacing: .04em; }
    .gz-motto { text-align: center; font: italic 15px var(--display-font); margin: 4px 0 8px; }
    .gz-dateline { display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; padding: 4px 0; border-top: 2px solid var(--rule); border-bottom: 2px solid var(--rule);
      font: 12px var(--display-font); letter-spacing: .06em; text-transform: uppercase; }
    .gz-dateline span:last-child { text-align: right; }
    .gz-nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 4px; padding: 5px 0 6px; margin-bottom: 14px; border-bottom: 1px solid var(--rule); font: 13px var(--display-font); }
    .gz-nav .lbl { font-style: italic; margin-right: 6px; }
    .gz-nav button { border: 0; background: none; padding: 2px 4px; font: 400 13px var(--masthead-font); letter-spacing: .06em; cursor: pointer; }
    .gz-nav button + button::before { content: '·'; margin-right: 8px; }
    @media (max-width: 640px) { .gz-dateline { grid-template-columns: 1fr; text-align: center; } .gz-dateline span:last-child { text-align: center; } }

    /* ---------- digital */
    .dg-head { position: sticky; top: 0; z-index: 20; background: var(--paper); border-bottom: 1px solid var(--rule); }
    .dg-bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; max-width: 1240px; margin: 0 auto; padding: 10px clamp(14px, 3vw, 32px); }
    .dg-date { font: 13px var(--ui-font); color: var(--muted); }
    .dg-name { margin: 0; text-align: center; font: 700 clamp(26px, 4vw, 40px)/1 var(--masthead-font); letter-spacing: -.01em; }
    .dg-name button { border: 0; background: none; padding: 0; font: inherit; cursor: pointer; }
    .dg-actions { justify-self: end; display: flex; gap: 8px; }
    .dg-nav { display: flex; gap: 4px 22px; justify-content: center; overflow-x: auto; max-width: 1240px; margin: 0 auto; padding: 0 clamp(14px, 3vw, 32px); scrollbar-width: none; }
    .dg-nav button { flex: none; border: 0; background: none; padding: 10px 0 12px; font: 600 14px var(--ui-font); color: var(--muted); cursor: pointer; border-bottom: 3px solid transparent; }
    .dg-nav button[aria-current='page'] { color: var(--ink); border-bottom-color: var(--accent); }
    .dg-body { max-width: 1240px; margin: 0 auto; padding: 24px clamp(14px, 3vw, 32px) 48px; }
    @media (max-width: 640px) { .dg-bar { grid-template-columns: 1fr auto; } .dg-date { display: none; } .dg-name { text-align: left; } }

    /* ---------- shared foot */
    .turn { display: flex; justify-content: space-between; gap: 12px; margin-top: 26px; padding-top: 8px; border-top: 1px solid var(--rule); font: italic 13px var(--display-font); }
    .turn button { border: 0; background: none; cursor: pointer; font-style: italic; padding: 2px 0; }
    .imprint { margin-top: 18px; font: 12px var(--ui-font); color: var(--muted); text-align: center; }
    :host([variant='digital']) .imprint { margin: 0; padding: 28px 16px; border-top: 1px solid var(--rule); }
  `;

  constructor() {
    super();
    this.variant = 'broadsheet';
    this.name = 'The [Town] Courier'; this.date = '[Weekday, Month Day, Year]'; this.volume = 'Vol. [I] · No. [1]'; this.price = '[Price]';
    this.pages = []; this.current = 0;
  }

  override connectedCallback() {
    super.connectedCallback();
    if (!VARIANTS.includes(this.variant)) throw new Error(`<newspaper-shell> variant must be one of ${VARIANTS.join(', ')}, got ${String(this.variant)}`);
    addEventListener('hashchange', this.onHash);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    removeEventListener('hashchange', this.onHash);
  }

  private pageEls(): HTMLElement[] {
    const els = [...this.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.hasAttribute('slot'));
    for (const el of els) {
      if (el.localName !== 'news-page') throw new Error(`<newspaper-shell> pages must be <news-page>, found <${el.localName}>`);
      if (!el.getAttribute('name')) throw new Error('<news-page> needs a name attribute (it labels the section navigation)');
    }
    return els;
  }

  private onSlotChange = () => {
    this.pages = this.pageEls().map((el) => ({ id: el.id, name: el.getAttribute('name') ?? '', navHidden: el.hasAttribute('nav-hidden') }));
    this.show(pageFromHash(location.hash, this.pages), false);
  };

  private onHash = () => { if (this.pages.length) this.show(pageFromHash(location.hash, this.pages), true); };

  private show(i: number, scroll: boolean) {
    const els = this.pageEls();
    if (i < 0 || i >= els.length) throw new Error(`bug: page ${i} out of range (${els.length} pages)`);
    els.forEach((el, n) => { el.hidden = n !== i; });
    const changed = i !== this.current || !this.announced;
    this.current = i;
    if (scroll) this.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (changed) {
      this.announced = true;
      this.dispatchEvent(new CustomEvent('news-page-change', { detail: { index: i, name: this.pages[i]?.name }, bubbles: true, composed: true }));
    }
  }
  private announced = false;

  /** Turn to a page (updates the address so the page can be linked). */
  go(i: number) {
    const hash = hashFor(this.pages, i);
    if (location.hash === hash) this.show(i, true); else location.hash = hash;
  }

  private navButtons(cls: string): TemplateResult {
    return html`<nav class=${cls} aria-label="Sections">${cls === 'gz-nav' ? html`<span class="lbl">Contents:</span>` : nothing}${navPages(this.pages).map((i) => html`<button type="button"
      aria-current=${i === this.current ? 'page' : 'false'} @click=${() => this.go(i)}>${this.pages[i]?.name}</button>`)}</nav>`;
  }

  private turn(): TemplateResult {
    const { prev, next } = neighbours(this.pages, this.current);
    const listed = navPages(this.pages);
    const at = listed.indexOf(this.current);
    return html`<div class="turn">
      ${prev !== null ? html`<button type="button" @click=${() => this.go(prev)}>← ${this.pages[prev]?.name}</button>` : html`<span></span>`}
      <span>${at >= 0 ? `Page ${at + 1} of ${listed.length}` : ''}</span>
      ${next !== null ? html`<button type="button" @click=${() => this.go(next)}>Continued: ${this.pages[next]?.name} →</button>` : html`<span></span>`}</div>`;
  }

  private masthead(): TemplateResult {
    switch (this.variant) {
      case 'broadsheet':
        return html`<header>
          <div class="bs-ears">
            <div class="bs-ear"><slot name="ear-left">[Weather]</slot></div>
            <div><h1 class="bs-name"><slot name="title">${this.name}</slot></h1><div class="bs-motto"><slot name="motto"></slot></div></div>
            <div class="bs-ear right"><slot name="ear-right">[Slogan]</slot></div>
          </div>
          <div class="bs-dateline"><span>${this.volume}</span><span>${this.date}</span><span>${this.price}</span></div>
          ${this.navButtons('bs-nav')}</header>`;
      case 'tabloid':
        return html`<header>
          <div class="tb-top">
            <div class="tb-puff"><slot name="ear-left">[Puff]</slot></div>
            <div class="tb-flag"><h1 class="tb-name"><slot name="title">${this.name}</slot></h1></div>
            <div class="tb-puff"><slot name="ear-right">[Puff]</slot></div>
          </div>
          <div class="tb-strip"><span>${this.date}</span><span><slot name="motto"></slot></span><span>${this.price}</span></div>
          ${this.navButtons('tb-nav')}</header>`;
      case 'gazette':
        return html`<header>
          <div class="gz-rule" aria-hidden="true">❦</div>
          <h1 class="gz-name"><slot name="title">${this.name}</slot></h1>
          <div class="gz-motto"><slot name="motto"></slot></div>
          <div class="gz-dateline"><span>${this.volume}</span><span>${this.date}</span><span>${this.price}</span></div>
          ${this.navButtons('gz-nav')}</header>`;
      case 'digital':
        return html`<header class="dg-head">
          <div class="dg-bar">
            <span class="dg-date">${this.date}</span>
            <h1 class="dg-name"><button type="button" @click=${() => this.go(0)}><slot name="title">${this.name}</slot></button></h1>
            <div class="dg-actions"><slot name="actions"></slot></div>
          </div>
          ${this.navButtons('dg-nav')}</header>`;
      default:
        throw new Error(`bug: unknown variant ${String(this.variant)}`);
    }
  }

  override render() {
    const body = html`<slot @slotchange=${this.onSlotChange}></slot>`;
    if (this.variant === 'digital') {
      return html`${this.masthead()}<main class="dg-body">${body}</main>
        <footer class="imprint"><slot name="imprint"></slot></footer>`;
    }
    return html`${this.masthead()}<main>${body}</main>${this.turn()}<footer class="imprint"><slot name="imprint"></slot></footer>`;
  }
}

customElements.define('newspaper-shell', NewspaperShell);
