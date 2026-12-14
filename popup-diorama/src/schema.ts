/**
 * The book manifest: everything a site built on <popup-book> is made of, as data.
 *
 * A manifest names its spreads (the pages you turn), its scenes (what stands on a
 * page), the pieces in each scene (the paper cut-outs that pop up), the hotspots on
 * those pieces (what you can click) and the panels those hotspots can open (text, or
 * any custom element, such as a newspaper).
 *
 * Fields with a `default` are filled in by `createBook()`; every other field is required.
 * Units: px are "book pixels". The book is drawn at its natural size and scaled to fit.
 */
import { Type, type Static } from '@sinclair/typebox';

const Id = (what: string, example: string) =>
  Type.String({
    pattern: '^[a-z0-9][a-z0-9-]{0,63}$',
    description: `Identifier of ${what}: lower case letters, digits and hyphens. It appears in URLs (#/spread/scene), so keep it short and stable.`,
    examples: [example],
  });

const Color = (why: string, example: string) =>
  Type.String({ minLength: 1, description: `A CSS colour. ${why}`, examples: [example] });

// ---------------------------------------------------------------- art

export const SvgArt = Type.Object(
  {
    svg: Type.String({
      minLength: 1,
      description:
        'Inline SVG markup for this artwork, drawn to fill the piece box (use a viewBox the same shape as the piece). ' +
        'Trusted author content: it is inserted as markup, so never put user input here.',
      examples: ['<svg viewBox="0 0 210 290"><rect width="210" height="290" fill="#7b4a2c"/></svg>'],
    }),
  },
  { additionalProperties: false, description: 'Artwork drawn as SVG: crisp at any zoom, and it takes the book\'s lighting.' },
);

export const ImageArt = Type.Object(
  {
    src: Type.String({ minLength: 1, description: 'URL of a PNG, WebP or SVG with a transparent background, cut to the piece\'s outline.', examples: ['art/church.webp'] }),
    alt: Type.String({ description: 'What the picture shows, for people who cannot see it. Use "" only when the piece is purely decoration.', examples: ['St Lawrence\'s Church, with its square tower'] }),
  },
  { additionalProperties: false, description: 'Artwork from an image file, e.g. an illustrator\'s layer exported per piece.' },
);

export const Art = Type.Union([SvgArt, ImageArt], { description: 'The picture on a piece or lying on a page: SVG markup or an image file.' });

// ---------------------------------------------------------------- actions

export const EnterAction = Type.Object(
  {
    type: Type.Literal('enter'),
    scene: Id('the scene to step into', 'church'),
    veil: Type.Optional(Color('The colour the view fades through while diving in. Defaults to the target scene\'s paper.', '#f6d77a')),
  },
  { additionalProperties: false, description: 'Dive into the clicked spot and arrive in another scene, one level deeper (like walking through a door).' },
);
export const ExitAction = Type.Object({ type: Type.Literal('exit') }, { additionalProperties: false, description: 'Step back out one level, zooming out of the portal you came in by.' });
export const HomeAction = Type.Object({ type: Type.Literal('home') }, { additionalProperties: false, description: 'Leave every scene you have entered and go back to the first spread.' });
export const SpreadAction = Type.Object(
  { type: Type.Literal('spread'), spread: Id('a spread (one of `spreads`)', 'around-eyam') },
  { additionalProperties: false, description: 'Turn the pages to a spread (from the top level).' },
);
export const PanelAction = Type.Object(
  { type: Type.Literal('panel'), panel: Id('a panel in `panels`', 'town-crier') },
  { additionalProperties: false, description: 'Open a panel over the book: text, or a custom element with its own look (a newspaper, a booking form).' },
);
export const LinkAction = Type.Object(
  {
    type: Type.Literal('link'),
    href: Type.String({ minLength: 1, description: 'Where to go: a page of the site or another site.', examples: ['/visit', 'https://www.eyammuseum.org.uk'] }),
    newTab: Type.Boolean({ default: false, description: 'Open in a new tab. Use for other sites, so the book stays where it was.' }),
  },
  { additionalProperties: false, description: 'Leave the book for an ordinary page. Hosts can intercept this (the cancelable `popup-action` event) to route with React Router, SvelteKit, etc.' },
);

export const Action = Type.Union([EnterAction, ExitAction, HomeAction, SpreadAction, PanelAction, LinkAction], {
  description: 'What happens when a hotspot is activated.',
});

// ---------------------------------------------------------------- hotspots, pieces

export const Hotspot = Type.Object(
  {
    id: Id('this hotspot, unique within its piece', 'door'),
    label: Type.String({ minLength: 1, description: 'Shown on hover and read by screen readers. Say what happens: "Step inside the church".', examples: ['Step inside the church'] }),
    x: Type.Number({ description: 'Left edge of the clickable area, in px from the piece\'s left edge.', examples: [40] }),
    y: Type.Number({ description: 'Top edge of the clickable area, in px from the piece\'s top edge.', examples: [120] }),
    w: Type.Number({ minimum: 24, description: 'Width in px. Keep clickable areas at least 44 px across at your typical scale.', examples: [60] }),
    h: Type.Number({ minimum: 24, description: 'Height in px.', examples: [80] }),
    action: Action,
  },
  { additionalProperties: false, description: 'A clickable area on a piece. It glows gently so people know they can use it.' },
);

export const Mechanism = Type.Object(
  {
    kind: Type.Union([Type.Literal('slide'), Type.Literal('lever'), Type.Literal('pull')], {
      description:
        '"slide": the tab runs sideways in a slot and moves the whole piece (a bike down a road). ' +
        '"lever": the tab runs sideways in a slot and drives a part of the piece through the CSS variable --pull, from 0 at rest to 1 fully over (an arm that waves). ' +
        '"pull": a pull-and-push tab that comes straight out of the edge of the page towards the reader and pushes back in; like a lever, it drives --pull (a basket swing).',
    }),
    label: Type.String({ minLength: 1, description: 'What the tab does, shown on hover and read by screen readers.', examples: ['Pull to ride the bike down the road'] }),
    tabX: Type.Number({ description: 'Where the tab sticks out of the near edge of the page at rest: px across the spread from its left edge.', examples: [140] }),
    travel: Type.Number({ description: 'How far the tab moves, in px: along its slot for a slide or lever (negative slides it to the left), or out of the page for a pull (must be positive). Real pop-up tabs are short: 40 to 200.', examples: [200] }),
    carry: Type.Optional(Type.Number({ description: 'Slide only: how far the piece moves when the tab is pulled all the way, in px (like a paper linkage that gears the motion up). Defaults to `travel`.', examples: [640] })),
    path: Type.Optional(
      Type.Array(Type.Tuple([Type.Number(), Type.Number()]), {
        minItems: 2,
        description:
          'Slide only, in place of `carry`: the route the piece follows as the tab is pulled, as [right, up] offsets in px from where it stands. ' +
          'Pulling moves it along the route at a steady speed. Up the steps: walk to the bottom step, climb, then walk on. ' +
          'The route may start above [0, 0] to hold a piece up off the page at rest (a zip-line rider hanging from the cable), but it may never go below the page.',
        examples: [[[0, 0], [24, 0], [304, 105], [404, 105]]],
      }),
    ),
  },
  {
    additionalProperties: false,
    description:
      'A pull tab, like a real pop-up book: a paper tab that sticks out of the page in a slot. Drag it, or focus it and use the arrow keys. ' +
      'Hook custom motion in `css`: the piece carries --pull (0 to 1), e.g. `.waver .arm { transform: rotate(calc(var(--pull) * -150deg)) }`.',
  },
);

export const Piece = Type.Object(
  {
    id: Id('this piece, unique within its scene', 'church'),
    x: Type.Number({ description: 'Left edge of the piece, in px from the left edge of the spread (the left page starts at 0, the right page at page.width).', examples: [170] }),
    depth: Type.Number({
      minimum: 0,
      description: 'Where the piece is glued to the page: px from the near (bottom) edge of the page. Bigger is further back. Pieces further back are drawn behind nearer ones.',
      examples: [310],
    }),
    width: Type.Number({ exclusiveMinimum: 0, description: 'Width of the piece in px.', examples: [210] }),
    height: Type.Number({ exclusiveMinimum: 0, description: 'Height of the piece in px when it stands up.', examples: [290] }),
    delayMs: Type.Number({ minimum: 0, default: 0, description: 'How long after the scene opens this piece starts to rise. Stagger back to front (0, 80, 160…) for a satisfying pop.', examples: [150] }),
    art: Art,
    hotspots: Type.Array(Hotspot, { default: [], description: 'Clickable areas on this piece.' }),
    mechanism: Type.Optional(Mechanism),
    className: Type.Optional(Type.String({ description: 'Extra CSS class on the piece, to hook custom effects in `css` (e.g. doors that swing open: the piece gets `is-activating` while its hotspot is used).', examples: ['doors'] })),
  },
  { additionalProperties: false, description: 'One paper cut-out that folds up from the page.' },
);

// ---------------------------------------------------------------- text

export const Block = Type.Union(
  [
    Type.Object({ type: Type.Literal('heading'), text: Type.String({ minLength: 1 }) }, { additionalProperties: false, description: 'A sub-heading.' }),
    Type.Object({ type: Type.Literal('paragraph'), text: Type.String({ minLength: 1 }) }, { additionalProperties: false, description: 'A paragraph of plain text.' }),
    Type.Object({ type: Type.Literal('list'), items: Type.Array(Type.String({ minLength: 1 }), { minItems: 1 }) }, { additionalProperties: false, description: 'A bulleted list.' }),
    Type.Object(
      {
        type: Type.Literal('links'),
        items: Type.Array(
          Type.Object({ label: Type.String({ minLength: 1 }), href: Type.String({ minLength: 1 }) }, { additionalProperties: false }),
          { minItems: 1 },
        ),
      },
      { additionalProperties: false, description: 'A list of links (e.g. sources, opening times, the venue\'s own site).' },
    ),
  ],
  { description: 'A block of text. Text is always plain (no markup), so it is safe to take from a CMS.' },
);

// ---------------------------------------------------------------- scenes

export const Ambient = Type.Object(
  {
    kind: Type.Union([Type.Literal('snow'), Type.Literal('motes')], { description: '"snow" falls; "motes" are glowing specks that drift (fireflies, dust in a sunbeam).' }),
    count: Type.Integer({ minimum: 1, maximum: 200, default: 30, description: 'How many particles.' }),
  },
  { additionalProperties: false, description: 'Particles drifting over the scene.' },
);

export const Scene = Type.Object(
  {
    title: Type.String({ minLength: 1, description: 'Name of the scene, shown under the book and in the breadcrumb.', examples: ['St Lawrence\'s Church'] }),
    summary: Type.String({ minLength: 1, description: 'One sentence under the title.', examples: ['The parish church at the heart of the plague story.'] }),
    hint: Type.Optional(Type.String({ description: 'What to try here, e.g. "Open the church door".' })),
    paper: Color('The colour of the paper for this scene.', '#f1e6cf'),
    flat: Type.Optional(Art),
    pieces: Type.Array(Piece, { description: 'The cut-outs, in any order (they are drawn back to front by depth).' }),
    body: Type.Array(Block, { default: [], description: 'Longer text, opened with "Read more". Leave empty for none.' }),
    ambient: Type.Optional(Ambient),
  },
  { additionalProperties: false, description: 'What stands on an open spread: the paper, flat artwork on the pages and the pop-up pieces.' },
);

// ---------------------------------------------------------------- panels

export const TextPanel = Type.Object(
  {
    kind: Type.Literal('text'),
    title: Type.String({ minLength: 1, description: 'Heading of the panel.' }),
    blocks: Type.Array(Block, { minItems: 1 }),
    skin: Type.Optional(Type.String({ pattern: '^[a-z0-9-]+$', description: 'Class added to the panel, to restyle it in `css`.' })),
  },
  { additionalProperties: false, description: 'A card of text over the book, in the book\'s own style.' },
);

export const ElementPanel = Type.Object(
  {
    kind: Type.Literal('element'),
    title: Type.String({ minLength: 1, description: 'Accessible name of the panel (it is announced as a dialog with this name).' }),
    tag: Type.String({ pattern: '^[a-z][a-z0-9]*-[a-z0-9-]*$', description: 'A custom element to show, e.g. one from another project. Define it before the panel opens.', examples: ['eyam-gazette'] }),
    attributes: Type.Record(Type.String(), Type.String(), { default: {}, description: 'Attributes set on the element.', examples: [{ variant: 'broadsheet' }] }),
    width: Type.Number({ exclusiveMinimum: 0, default: 900, description: 'Largest width of the panel in CSS px.' }),
  },
  { additionalProperties: false, description: 'Any custom element with its own look and feel, shown over the book.' },
);

export const Panel = Type.Union([TextPanel, ElementPanel]);

// ---------------------------------------------------------------- book settings

export const Camera = Type.Object(
  {
    pitch: Type.Number({ default: 50, description: 'Starting tilt in degrees: 0 looks straight at the page, 90 straight down onto it.' }),
    yaw: Type.Number({ default: 0, description: 'Starting turn in degrees; positive swings the book to the right.' }),
    pitchMin: Type.Number({ default: 1 }),
    pitchMax: Type.Number({ default: 75 }),
    yawMin: Type.Number({ default: -45 }),
    yawMax: Type.Number({ default: 45 }),
    freeLook: Type.Boolean({ default: true, description: 'Let visitors drag the book to look around.' }),
    pitchPerPx: Type.Number({ default: 0.22, description: 'Degrees of tilt per px dragged up or down.' }),
    yawPerPx: Type.Number({ default: 0.28, description: 'Degrees of turn per px dragged sideways.' }),
  },
  { additionalProperties: false, default: {}, description: 'Where the viewer stands, and how far they may move.' },
);

export const Light = Type.Object(
  {
    enabled: Type.Boolean({ default: true, description: 'Shade the paper as the book moves. Off draws everything as painted.' }),
    direction: Type.Tuple([Type.Number(), Type.Number(), Type.Number()], {
      default: [-0.45, -0.65, 0.61],
      description: 'Unit vector pointing towards the light, in screen axes: x right, y down, z towards the viewer. The default is up-left, in front.',
    }),
  },
  { additionalProperties: false, default: {}, description: 'One imaginary light that shades pieces and pages and casts their shadows.' },
);

export const Motion = Type.Object(
  {
    riseMs: Type.Number({ minimum: 0, default: 950, description: 'Time for a piece to fold up.' }),
    foldMs: Type.Number({ minimum: 0, default: 380, description: 'Time for pieces to fold flat before the page turns.' }),
    flipMs: Type.Number({ minimum: 0, default: 720, description: 'Time for the page to turn over.' }),
    openMs: Type.Number({ minimum: 0, default: 450, description: 'Pause on a portal before diving in (doors swing open now).' }),
    diveMs: Type.Number({ minimum: 0, default: 700, description: 'Zooming into a portal.' }),
    emergeMs: Type.Number({ minimum: 0, default: 850, description: 'Arriving in the new scene.' }),
    retreatMs: Type.Number({ minimum: 0, default: 650, description: 'Zooming out when stepping back.' }),
    returnMs: Type.Number({ minimum: 0, default: 800, description: 'Settling back into the outer scene.' }),
  },
  { additionalProperties: false, default: {}, description: 'Animation timings. Visitors who ask their device for reduced motion get near-instant changes.' },
);

export const Theme = Type.Object(
  {
    table: Color('Background around the book.', '#1c2130'),
    cover: Color('The book\'s cover boards.', '#5b2f2b'),
    ink: Color('Main text colour on the table. Check it has 4.5:1 contrast with `table`.', '#f3ead7'),
    muted: Color('Secondary text. Also needs 4.5:1 with `table`.', '#aab3c5'),
    accent: Color('Hints, focus rings, hotspot glow.', '#e8b04a'),
    panel: Color('Background of text panels.', '#fbf6ea'),
    panelInk: Color('Text on panels.', '#2a2530'),
    fontDisplay: Type.String({ description: 'CSS font-family for titles. Load the font on the host page.', examples: ['"Fraunces", Georgia, serif'] }),
    fontBody: Type.String({ description: 'CSS font-family for text.', examples: ['"Figtree", system-ui, sans-serif'] }),
  },
  { additionalProperties: false, description: 'The colours and type of the chrome around the book.' },
);

export const PageSize = Type.Object(
  {
    width: Type.Number({ exclusiveMinimum: 0, default: 520, description: 'Width of one page in px (the spread is twice this).' }),
    height: Type.Number({ exclusiveMinimum: 0, default: 560, description: 'Height (depth) of a page in px.' }),
  },
  { additionalProperties: false, default: {} },
);

export const Manifest = Type.Object(
  {
    $schema: Type.Optional(Type.String()),
    title: Type.String({ minLength: 1, description: 'Name of the book, shown at the top and used as the root of the breadcrumb.', examples: ['Eyam: a model village'] }),
    page: PageSize,
    spreads: Type.Array(Id('a scene shown as a spread', 'village'), {
      minItems: 1,
      description: 'Scene ids in page order. These are the pages you turn; other scenes are reached through portals.',
    }),
    scenes: Type.Record(Type.String({ pattern: '^[a-z0-9][a-z0-9-]{0,63}$' }), Scene, { description: 'Every scene, by id.' }),
    panels: Type.Record(Type.String({ pattern: '^[a-z0-9][a-z0-9-]{0,63}$' }), Panel, { default: {}, description: 'Panels that hotspots can open, by id.' }),
    camera: Camera,
    light: Light,
    motion: Motion,
    theme: Theme,
    css: Type.String({ default: '', description: 'Extra CSS for custom effects. It is scoped to the book (shadow DOM).' }),
  },
  { additionalProperties: false, description: 'A whole pop-up book.' },
);

export type ManifestInput = Static<typeof Manifest>;
export type ArtT = Static<typeof Art>;
export type ActionT = Static<typeof Action>;
export type HotspotT = Static<typeof Hotspot>;
export type PieceT = Static<typeof Piece>;
export type MechanismT = Static<typeof Mechanism>;
export type BlockT = Static<typeof Block>;
export type SceneT = Static<typeof Scene>;
export type PanelT = Static<typeof Panel>;
export type CameraT = Static<typeof Camera>;
export type LightT = Static<typeof Light>;
export type MotionT = Static<typeof Motion>;
export type ThemeT = Static<typeof Theme>;
