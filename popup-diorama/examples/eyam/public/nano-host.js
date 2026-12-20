// <nano-host src=".../nano.json" pod="last-orders" attrs='{"pub":"miners"}'>: a minimal nano host.
// It loads the nano.json's modules, boots one Application from its deployment, and shows the pod's view
// (the module's `views[implementation]` element), handing it { app, runtime, pod } as `target`.
// The page must give an import map for @pritzlaff/nano-core and typebox, so the host and every module share one copy.
// ponytail: one pod's view per element, no sandboxing (modules run in the page); use the nano app for more.
import { Application, AppDeployment, Registry } from '@pritzlaff/nano-core';

const must = (r, what) => { if (!r.ok) throw new Error(`nano-host: ${what}: ${r.fail.reason}`); return r.value; };

class NanoHost extends HTMLElement {
  #app;
  async connectedCallback() {
    try { await this.#boot(); } catch (e) {
      this.textContent = `Could not load the game: ${e.message}`;
      throw e;
    }
  }
  disconnectedCallback() { this.#app?.close(); this.#app = undefined; }

  async #boot() {
    const src = new URL(this.getAttribute('src'), location.href);
    const res = await fetch(src);
    if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
    const { modules = {}, ...deployment } = await res.json();
    const registry = Registry.create(), views = {};
    for (const [name, url] of Object.entries(modules)) {
      const mod = await import(new URL(url, src).href);
      must(registry.add(mod.default), `module ${name}`);
      Object.assign(views, mod.views);
    }
    this.#app = must(await Application.create(must(AppDeployment.assemble(deployment, registry), 'deployment')), 'application');
    const runtime = this.getAttribute('runtime') ?? 'main', pod = this.getAttribute('pod');
    const impl = deployment.pods?.[pod]?.implementation;
    if (!impl) throw new Error(`nano-host: no pod "${pod}" in ${src}`);
    const tag = views[impl];
    if (!tag) throw new Error(`nano-host: no view for ${impl}`);
    const view = document.createElement(tag);
    for (const [k, v] of Object.entries(JSON.parse(this.getAttribute('attrs') ?? '{}'))) view.setAttribute(k, v);
    view.target = { app: this.#app, runtime, pod };
    this.replaceChildren(view);
  }
}
customElements.define('nano-host', NanoHost);
