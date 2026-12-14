/**
 * The book's stylesheet. Sizes, theme colours, timings and the live camera arrive as CSS
 * custom properties set on the host, so this text never changes per book.
 */
export const styles = /* css */ `
:host{display:block;position:relative;background:var(--table);color:var(--ink);font-family:var(--font-body);-webkit-font-smoothing:antialiased;contain:layout paint}
:host([hidden]){display:none}
*,*::before,*::after{box-sizing:border-box}
button{font:inherit;color:inherit}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.sr-only{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}

/* ---------- chrome ---------- */
/* the caption starts below where pull tabs can reach out of the near edge of the page */
.bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 24px;padding:14px clamp(16px,3vw,32px);position:relative;z-index:5}
.crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0;padding:0;list-style:none;font-size:14px;color:var(--muted)}
.crumbs li{display:flex;align-items:center;gap:6px}
.crumbs li+li::before{content:'›';color:var(--muted);opacity:.7}
.crumbs button{background:none;border:0;padding:6px 4px;min-height:32px;color:var(--muted);cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:transparent}
.crumbs button:hover{color:var(--ink);text-decoration-color:currentColor}
.crumbs [aria-current]{color:var(--ink);font-weight:600;padding:6px 4px}
.tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;font-size:13px;color:var(--muted)}
.chip{height:34px;padding:0 14px;border-radius:999px;border:1px solid color-mix(in srgb,var(--ink) 22%,transparent);background:color-mix(in srgb,var(--ink) 7%,transparent);font-size:13px;font-weight:600;cursor:pointer}
.chip:hover{background:color-mix(in srgb,var(--ink) 14%,transparent)}

.caption{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.4fr) minmax(0,1fr);align-items:center;gap:12px;padding:calc(10px + (40px + var(--tilt-room,0px)) * var(--scale)) clamp(16px,3vw,32px) 22px;position:relative;z-index:5}
.caption .mid{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
.caption h2{margin:0;font-family:var(--font-display);font-weight:650;font-size:clamp(20px,2.4vw,26px);line-height:1.15}
.caption p{margin:0;max-width:60ch;line-height:1.45}
.summary{color:color-mix(in srgb,var(--ink) 82%,var(--table));font-size:15px}
.hint{color:var(--accent);font-size:13px;font-weight:600;letter-spacing:.03em}
.meta{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--muted);min-height:20px}
.dots{display:flex;gap:2px}
.dot{all:unset;box-sizing:content-box;width:8px;height:8px;padding:5px;border-radius:50%;background:color-mix(in srgb,var(--muted) 45%,transparent) content-box;cursor:pointer;transition:transform .15s}
.dot:hover:not(:disabled){transform:scale(1.35)}
.dot:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.dot:disabled{cursor:default}
.dot.on{background-color:var(--accent)}
.linkish{background:none;border:0;padding:4px 2px;color:var(--accent);font-weight:600;font-size:13px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.turn{display:inline-flex;align-items:center;gap:10px;height:48px;padding:0 18px;border-radius:999px;border:1px solid color-mix(in srgb,var(--ink) 22%,transparent);background:color-mix(in srgb,var(--ink) 7%,transparent);font-weight:600;font-size:14px;cursor:pointer;white-space:nowrap}
.turn:hover:not(:disabled){background:color-mix(in srgb,var(--ink) 14%,transparent)}
.turn:disabled{opacity:.4;cursor:default}
.turn svg{flex:none}
.end{justify-self:end}
@media (max-width:640px){
  .caption{grid-template-columns:1fr 1fr}
  .caption .mid{grid-column:1 / -1;order:-1}
  .turn span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
}

/* ---------- stage ---------- */
.viewport{position:relative;width:100%;height:var(--viewport-h);overflow:visible}
.stage{position:absolute;left:50%;top:0;width:var(--stage-w);height:var(--stage-h);transform:translateX(-50%) scale(var(--scale));transform-origin:50% 0;touch-action:none;cursor:grab}
.stage.dragging{cursor:grabbing}
.freeze .stage{cursor:default;touch-action:auto}
.zoom{position:absolute;inset:0}
.persp{position:absolute;inset:0;perspective:1500px;perspective-origin:50% 26%}
.book{position:absolute;left:var(--book-left);top:var(--book-top);width:var(--spread-w);height:var(--page-h);transform-style:preserve-3d;transform-origin:50% 50%;transform:rotateY(var(--yaw)) rotateX(var(--pitch));transition:transform .5s cubic-bezier(.3,.7,.3,1)}
.dragging .book,.dragging .pop,.dragging .art{transition:none!important}
.cover{position:absolute;left:-18px;top:-14px;width:calc(var(--spread-w) + 36px);height:calc(var(--page-h) + 28px);background:var(--cover);border-radius:10px;transform:translateZ(-3px);box-shadow:0 40px 70px rgba(0,0,0,.5)}
.edge{position:absolute;left:0;top:var(--page-h);width:var(--spread-w);height:12px;transform-origin:50% 0;transform:rotateX(-90deg);background:repeating-linear-gradient(180deg,#efe4cc 0 2px,#cdbf9e 2px 3px)}
.page{position:absolute;top:0;width:var(--page-w);height:var(--page-h);background:var(--paper);transition:background-color .35s}
.page.l{left:0;border-radius:4px 0 0 4px}
.page.r{left:var(--page-w);border-radius:0 4px 4px 0}
.gutter{position:absolute;left:calc(var(--page-w) - 40px);top:0;width:80px;height:var(--page-h);background:linear-gradient(90deg,transparent,rgba(0,0,0,.18) 50%,transparent);transform:translateZ(.6px);pointer-events:none}
.shade{position:absolute;inset:0;border-radius:4px;transform:translateZ(.5px);pointer-events:none;background-color:var(--page-tint);background-image:linear-gradient(105deg,transparent calc(var(--sheen) - 14%),rgba(255,255,255,var(--sheen-alpha)) var(--sheen),transparent calc(var(--sheen) + 14%));transition:background-color .15s linear}

/* layers: one live 3D scene, or four flat halves while a page turns */
.layers{position:absolute;inset:0;transform-style:preserve-3d}
.layer{position:absolute;top:0;height:var(--page-h)}
.layer .inner{position:absolute;top:0;width:var(--spread-w);height:var(--page-h)}
.layer.live{transform-style:preserve-3d;transform:translateZ(.3px)}
.layer.live .inner,.layer.live .scene{transform-style:preserve-3d}
.layer.flat{overflow:hidden;transform:translateZ(.3px);pointer-events:none}
.scene{position:absolute;inset:0}
.flatart{position:absolute;inset:0;pointer-events:none;transform:translateZ(.4px)}
.flatart > svg,.flatart > img,.art{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.live .flatart{animation:fadeIn .5s both}

/* --sx/--sy: how far a pull tab has moved the piece, right and up its own face */
.pop{position:absolute;transform-origin:50% 100%;transform-style:preserve-3d;transform:rotateX(var(--stand)) translate(var(--sx,0px),var(--sy,0px));animation:rise var(--rise-ms) cubic-bezier(.25,1.45,.45,1) backwards;transition:transform .5s cubic-bezier(.3,.7,.3,1)}
.flat .pop{transform:rotateX(0deg) translate(var(--sx,0px),var(--sy,0px));animation:none}
.folding .pop{animation:fold var(--fold-ms) cubic-bezier(.5,0,.8,.4) forwards;animation-delay:0s!important}
.art{filter:var(--piece-filter);transition:filter .15s linear;user-select:none;-webkit-user-drag:none}
.flat .art{filter:var(--flat-filter)}
@keyframes rise{from{transform:rotateX(0deg) translate(var(--sx,0px),var(--sy,0px))}}
@keyframes fold{to{transform:rotateX(0deg) translate(var(--sx,0px),var(--sy,0px))}}
@keyframes fadeIn{from{opacity:0}}

/* leaf: its front and back are one page, 180deg apart about the spine */
.leaf-front,.leaf-back{backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:inset 0 0 50px rgba(0,0,0,.08);animation-duration:var(--flip-ms);animation-timing-function:cubic-bezier(.45,.05,.35,1);animation-fill-mode:both}
.next.leaf-front{transform-origin:0 50%;animation-name:leafNF}
.next.leaf-back{transform-origin:100% 50%;animation-name:leafNB}
.prev.leaf-front{transform-origin:100% 50%;animation-name:leafPF}
.prev.leaf-back{transform-origin:0 50%;animation-name:leafPB}
@keyframes leafNF{from{transform:translateZ(1px) rotateY(0deg)}50%{filter:brightness(.8)}to{transform:translateZ(1px) rotateY(-180deg)}}
@keyframes leafNB{from{transform:translateZ(1px) rotateY(180deg)}50%{filter:brightness(.8)}to{transform:translateZ(1px) rotateY(0deg)}}
@keyframes leafPF{from{transform:translateZ(1px) rotateY(0deg)}50%{filter:brightness(.8)}to{transform:translateZ(1px) rotateY(180deg)}}
@keyframes leafPB{from{transform:translateZ(1px) rotateY(-180deg)}50%{filter:brightness(.8)}to{transform:translateZ(1px) rotateY(0deg)}}

/* pull tabs: a slot cut in the page's near edge, and a paper tab sticking out of it */
.slot{position:absolute;bottom:14px;height:10px;border-radius:5px;background:rgba(0,0,0,.38);box-shadow:inset 0 2px 3px rgba(0,0,0,.45);transform:translateZ(.45px);pointer-events:none}
.tab{position:absolute;bottom:calc(-30px - var(--out,0px));width:44px;height:calc(60px + var(--out,0px));border-radius:6px 6px 12px 12px;background:#fbf6ea;color:#5a4a3a;border:1px solid rgba(0,0,0,.18);box-shadow:0 3px 5px rgba(0,0,0,.35);transform:translateZ(.5px);display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;cursor:grab;touch-action:none;transition:left .25s ease-out,bottom .25s ease-out,height .25s ease-out;outline:none}
.tab.lever{background:#f2d24e}
.tab.pull{background:#ef9a7a}
.slot.slit{height:6px;bottom:4px}
.tab::after{content:'';position:absolute;inset:-4px;border-radius:10px 10px 16px 16px;animation:glint 2.8s ease-in-out infinite;pointer-events:none}
.tab:hover::after,.tab:focus-visible::after{animation:none;box-shadow:0 0 0 3px var(--accent),0 0 24px color-mix(in srgb,var(--accent) 70%,transparent)}
.tab:hover .tag,.tab:focus-visible .tag{opacity:1}
.tugging,.tugging .tab{cursor:grabbing}
.tugging .tab,.tugging .pop{transition:none!important}
.flat .tab{cursor:default}
.flat .tab::after{animation:none}

/* hotspots */
.hotspot{position:absolute;padding:0;margin:0;border:0;background:transparent;border-radius:12px;cursor:pointer;transform:translateZ(1px)}
.hotspot::after{content:'';position:absolute;inset:-4px;border-radius:14px;transition:box-shadow .25s;animation:glint 2.8s ease-in-out infinite}
@keyframes glint{0%,100%{box-shadow:0 0 0 2px transparent}50%{box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 65%,transparent),0 0 22px color-mix(in srgb,var(--accent) 45%,transparent)}}
.hotspot:hover::after,.hotspot:focus-visible::after{animation:none;box-shadow:0 0 0 3px var(--accent),0 0 30px color-mix(in srgb,var(--accent) 70%,transparent)}
.hotspot:focus-visible{outline:none}
.hotspot:disabled{cursor:default}
.hotspot:disabled::after{animation:none}
.tag{position:absolute;left:50%;bottom:calc(100% + 12px);transform:translateX(-50%);white-space:nowrap;background:var(--table);color:var(--ink);font-size:14px;font-weight:600;line-height:1;padding:9px 14px;border-radius:999px;opacity:0;transition:opacity .2s;pointer-events:none}
.hotspot:hover .tag,.hotspot:focus-visible .tag{opacity:1}

/* portal travel */
.zoom.dive{animation:dive var(--dive-ms) cubic-bezier(.6,0,.9,.5) both}
.zoom.emerge{animation:emerge var(--emerge-ms) cubic-bezier(.2,.8,.3,1) both}
.zoom.retreat{animation:retreat var(--retreat-ms) cubic-bezier(.6,0,.9,.5) both}
.zoom.return{animation:returnIn var(--return-ms) cubic-bezier(.2,.8,.3,1) both}
@keyframes dive{to{transform:scale(3.8);opacity:0;filter:blur(6px)}}
@keyframes emerge{from{transform:scale(.4);opacity:0;filter:blur(6px)}}
@keyframes retreat{to{transform:scale(.45);opacity:0}}
@keyframes returnIn{from{transform:scale(3.2);opacity:0;filter:blur(6px)}}
.veil{position:absolute;inset:0;opacity:0;pointer-events:none;background:var(--veil)}
.veil.in{animation:veilIn var(--dive-ms) ease-in both}
.veil.out{animation:veilOut var(--emerge-ms) ease-out both}
@keyframes veilIn{to{opacity:.92}}
@keyframes veilOut{from{opacity:.92}to{opacity:0}}

/* particles */
.particles{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.p{position:absolute;border-radius:50%}
.p.snow{top:-10px;background:#fff;opacity:.9;animation:fall linear infinite}
.p.motes{background:#c9f5ea;box-shadow:0 0 10px 3px rgba(143,211,199,.6);animation:drift ease-in-out infinite alternate}
@keyframes fall{from{transform:translate(0,-20px)}to{transform:translate(48px,calc(var(--stage-h) + 20px))}}
@keyframes drift{from{transform:translate(0,0);opacity:.15}to{transform:translate(30px,-46px);opacity:1}}

/* panels */
dialog.panel{border:0;padding:0;background:transparent;color:var(--panel-ink);max-width:min(var(--panel-w,720px),calc(100vw - 32px));width:100%;max-height:calc(100vh - 48px);overflow:visible}
dialog.panel::backdrop{background:rgba(10,12,20,.55);backdrop-filter:blur(2px)}
dialog.panel[open]{animation:panelIn .35s cubic-bezier(.2,.8,.3,1) both}
@keyframes panelIn{from{transform:scale(.6);opacity:0}}
.sheet{position:relative;max-height:calc(100vh - 48px);overflow:auto;background:var(--panel);border-radius:12px;padding:clamp(20px,4vw,40px);box-shadow:0 30px 80px rgba(0,0,0,.45);font-family:var(--font-body);line-height:1.55}
.sheet.bare{padding:0;background:transparent;box-shadow:none;overflow:visible}
.sheet h2{font-family:var(--font-display);font-size:clamp(24px,3vw,32px);line-height:1.15;margin:0 48px 16px 0}
.sheet h3{font-family:var(--font-display);font-size:19px;margin:22px 0 6px}
.sheet p{margin:0 0 12px;max-width:65ch}
.sheet ul{margin:0 0 12px;padding-left:22px}
.sheet a{color:inherit;text-underline-offset:3px}
.close{position:absolute;top:12px;right:12px;width:44px;height:44px;border-radius:50%;border:0;background:color-mix(in srgb,var(--panel-ink) 8%,transparent);display:grid;place-items:center;cursor:pointer;z-index:2}
.bare > .close{top:-14px;right:-14px;background:var(--panel);color:var(--panel-ink);box-shadow:0 4px 14px rgba(0,0,0,.3)}
.close:hover{background:color-mix(in srgb,var(--panel-ink) 16%,transparent)}
.contents ol{list-style:none;margin:0;padding:0}
.contents li button{display:block;width:100%;text-align:left;background:none;border:0;border-radius:8px;padding:10px 12px;cursor:pointer;font-size:16px}
.contents li button:hover{background:color-mix(in srgb,var(--panel-ink) 7%,transparent)}
.contents li button[aria-current]{font-weight:700}

.error{margin:24px;padding:20px;border-radius:10px;background:#3a1b1b;color:#ffd9d9;font:14px/1.5 ui-monospace,monospace;white-space:pre-wrap}

@media (prefers-reduced-motion:reduce){
  .hotspot::after{animation:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 50%,transparent)}
  .p{animation:none!important}
}
`;
