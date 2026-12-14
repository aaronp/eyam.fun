/**
 * <eyam-gazette variant="broadsheet|tabloid">: a stand-in for your own newspaper
 * component. It shows the contract a panel element needs to meet: it is a custom element,
 * it styles itself (shadow DOM), and it reads its options from attributes. Replace it with
 * the newspaper from your other project, registered under any tag the manifest names.
 */
const shared = `:host{display:block;color:#1f1b16;border-radius:6px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.45)}
*{box-sizing:border-box} p{margin:0 0 .8em} h1,h2,h3{margin:0}
.note{font:12px/1.4 system-ui,sans-serif;padding:10px 16px;background:rgba(0,0,0,.06);color:#4a4540}`;

const broadsheet = `
<style>${shared}
:host{background:#f3eddf}
.paper{background:#f3eddf;padding:28px 34px 22px;font-family:"Playfair Display",Georgia,serif}
.mast{text-align:center;border-bottom:3px double #1f1b16;padding-bottom:10px}
.mast h1{font-family:"UnifrakturMaguntia","Old English Text MT",serif;font-weight:400;font-size:clamp(34px,6vw,62px);line-height:1}
.dateline{display:flex;justify-content:space-between;font:600 11px/1 Georgia,serif;letter-spacing:.12em;text-transform:uppercase;border-bottom:1px solid #1f1b16;padding:8px 0}
.cols{display:grid;grid-template-columns:2fr 1fr;gap:28px;margin-top:18px}
.lead h2{font-size:clamp(26px,3.6vw,40px);line-height:1.05;font-weight:900}
.stand{font-style:italic;font-size:17px;margin:10px 0 14px;color:#3a332c}
.body{column-count:2;column-gap:22px;column-rule:1px solid #cfc5b0;font-family:Georgia,serif;font-size:14.5px;line-height:1.55;text-align:justify;hyphens:auto}
.body p:first-child::first-letter{float:left;font-size:3.2em;line-height:.8;padding:4px 6px 0 0;font-weight:700}
aside{border-left:1px solid #1f1b16;padding-left:22px;font-family:Georgia,serif;font-size:14px;line-height:1.5}
aside h3{font-size:18px;border-bottom:1px solid #1f1b16;padding-bottom:4px;margin:0 0 8px}
aside section+section{margin-top:18px}
@media (max-width:700px){.cols{grid-template-columns:1fr}.body{column-count:1}aside{border:0;padding:0}}
</style>
<div class="paper">
  <header class="mast"><h1>The Eyam Gazette</h1></header>
  <div class="dateline"><span>[ISSUE DATE]</span><span>Derbyshire</span><span>[PRICE]</span></div>
  <div class="cols">
    <article class="lead">
      <h2>Village Closes Its Boundary</h2>
      <p class="stand">Led by its rector, Eyam isolates itself so the plague will not spread to its neighbours.</p>
      <div class="body">
        <p>When plague reached Eyam in 1665, the villagers resolved that no one would enter or leave until it had passed.</p>
        <p>To keep people apart, the rector, William Mompesson, moved church services out of doors, and burials no longer took place in the churchyard.</p>
        <p>Coins passing in and out of the village were cleaned in vinegar at the well that now bears Mompesson's name.</p>
        <p>The outbreak ended in October 1666. Over fourteen months it had claimed 260 lives.</p>
      </div>
    </article>
    <aside>
      <section><h3>At the Institute</h3><p>[EVENT NAME]: [DATE, TIME]</p><p>[EVENT NAME]: [DATE, TIME]</p></section>
      <section><h3>From the Miners Arms</h3><p>Built in 1630, the pub was the King's Head until 1764.</p></section>
    </aside>
  </div>
</div>
<p class="note">Demo panel: this stands in for your own newspaper component. Any custom element can be a panel.</p>`;

const tabloid = `
<style>${shared}
:host{background:#fff}
.paper{background:#fff;font-family:"Figtree",Arial,sans-serif}
.mast{background:#d4161c;color:#fff;display:flex;align-items:baseline;justify-content:space-between;padding:10px 22px}
.mast h1{font-family:"Anton",Impact,sans-serif;font-weight:400;font-size:clamp(40px,7vw,64px);letter-spacing:.02em;line-height:1}
.mast span{font-weight:800;font-size:13px;text-transform:uppercase}
.splash{padding:18px 22px 8px}
.splash h2{font-family:"Anton",Impact,sans-serif;font-weight:400;font-size:clamp(40px,8vw,74px);line-height:.95;text-transform:uppercase}
.kicker{display:inline-block;background:#111;color:#ffe100;font-weight:800;font-size:13px;padding:4px 8px;margin-bottom:10px;text-transform:uppercase;letter-spacing:.04em}
.sub{font-weight:800;font-size:20px;margin:12px 0 10px}
.body{font-size:16px;line-height:1.45}
.body strong{background:#ffe100}
.inside{background:#ffe100;padding:12px 22px;font-weight:800;text-transform:uppercase;font-size:14px}
</style>
<div class="paper">
  <header class="mast"><h1>Eyam Echo</h1><span>[ISSUE DATE]</span></header>
  <div class="splash">
    <span class="kicker">1666 exclusive</span>
    <h2>Village seals itself off!</h2>
    <p class="sub">Brave Eyam stays put to stop the plague spreading</p>
    <div class="body">
      <p>Nobody in, nobody out: that was the deal when plague hit Eyam. Church moved <strong>out into the open air</strong>, and coins were dunked in vinegar at the well.</p>
      <p>By October 1666 it was over, after 260 lives in fourteen months.</p>
    </div>
  </div>
  <div class="inside">Inside: [YOUR STORY] · [YOUR EVENT] · [YOUR ADVERT]</div>
</div>
<p class="note">Demo panel: a second look from the same element, chosen by its variant attribute.</p>`;

export class EyamGazette extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['variant'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    this.#render();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#render();
  }

  #render(): void {
    const v = this.getAttribute('variant');
    if (v !== 'broadsheet' && v !== 'tabloid') throw new Error(`<eyam-gazette>: variant="${v}" must be "broadsheet" or "tabloid"`);
    this.shadowRoot!.innerHTML = v === 'broadsheet' ? broadsheet : tabloid;
  }
}

if (!customElements.get('eyam-gazette')) customElements.define('eyam-gazette', EyamGazette);
