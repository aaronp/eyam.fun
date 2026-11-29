/** Dev-only entry for /studio.html: the bootstrap wizard over the local content folder. */
import './studio/studio.css';
import { takeToken } from './session.ts';
import { createSource } from './sources.ts';
import { loadDisk, readDraft, type Draft } from './studio/draft.ts';
import { startWizard } from './studio/wizard.ts';

const KEY = 'eyam-studio';
const root = document.querySelector<HTMLElement>('#studio')!;

let token: string | null = null;
try {
  const s = takeToken(location.hash, sessionStorage);
  token = s.token;
  if (s.hash !== location.hash) history.replaceState(null, '', location.pathname + location.search + s.hash);
} catch { /* no storage: signed out */ }

try {
  const disk = await loadDisk(createSource('local:/content'));
  const save = (d: Draft) => { try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch { /* full: kept in memory only */ } };
  const reset = () => { sessionStorage.removeItem(KEY); location.reload(); };
  startWizard({ root, disk, token, save, reset, draft: readDraft(sessionStorage.getItem(KEY), disk) });
} catch (e) {
  console.error(e);
  root.textContent = `The Studio could not start: ${e instanceof Error ? e.message : String(e)}`;
}
