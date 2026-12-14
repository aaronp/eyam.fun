interface ImportMetaEnv {
  /** "hash" (default): keep the place in the URL. "none": for hosts that cannot use #/path URLs. */
  readonly VITE_ROUTING?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
