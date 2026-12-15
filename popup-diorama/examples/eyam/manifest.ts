/**
 * Eyam, a model village: an example book for <popup-book>.
 *
 * Facts in the text are short paraphrases of the sources linked from each panel.
 * Anything in [SQUARE BRACKETS] is a placeholder for the site's own content.
 */
import * as art from './art';

const signpost = `<svg viewBox="0 0 90 140">
  <rect x="40" y="20" width="10" height="120" fill="#4e2d19"/>
  <polygon points="6,26 70,26 84,40 70,54 6,54" fill="#6b4226"/>
  <text x="40" y="44" text-anchor="middle" font-family="Georgia,serif" font-size="10" fill="#f4e6b8">EYAM</text>
</svg>`;

const sources = {
  churchesTrust: { label: 'St Lawrence, Eyam (National Churches Trust)', href: 'https://www.nationalchurchestrust.org/node/722' },
  britainExpress: { label: 'St Lawrence church, Eyam (Britain Express)', href: 'https://britainexpress.com/counties/derbyshire/churches/eyam.htm' },
  listed: { label: 'Listed buildings in Eyam (Wikipedia)', href: 'https://en.wikipedia.org/wiki/Listed_buildings_in_Eyam' },
  minersArms: { label: 'The Miners Arms, Eyam (wishful-thinking.org.uk)', href: 'https://places.wishful-thinking.org.uk/DBY/Eyam/MinersArms.html' },
  peakOnline: { label: 'The Miners Arms (Peak District Online)', href: 'https://peakdistrictonline.co.uk/?p=6778' },
  institute: { label: 'History of the Mechanics Institute (eyamvillage.org.uk)', href: 'https://www.eyamvillage.org.uk/mechanicsinstitute' },
  instituteWt: { label: 'The Mechanics Institute, Eyam (wishful-thinking.org.uk)', href: 'https://www.places.wishful-thinking.org.uk/DBY/Eyam/MechanicsInstitute.html' },
  wellcome: { label: 'Wool, fleas, plague (Wellcome Collection)', href: 'https://wellcomecollection.org/stories/wool--fleas--plague' },
  well: { label: 'Mompesson\'s Well (Wikipedia)', href: 'https://en.wikipedia.org/wiki/Mompesson%27s_Well' },
  eyamChurch: { label: 'Eyam Parish Church', href: 'https://www.eyamchurch.org/' },
  stocksListing: { label: 'Village Stocks, Grade II (Derbyshire Historic Environment Record)', href: 'https://her.derbyshire.gov.uk/Designation/DDR3298' },
  stocksHer: { label: 'Stocks, Church Street, Eyam (Derbyshire HER)', href: 'https://her.derbyshire.gov.uk/Monument/MDR3931' },
  peakEyam: { label: 'Eyam (Peak District Online)', href: 'https://www.peakdistrictonline.co.uk/eyam' },
  visitorInfo: { label: 'Visitor information (eyamvillage.org.uk)', href: 'https://www.eyamvillage.org.uk/location-visitor-information' },
  marketHall: { label: 'Village Green and Stocks (wishful-thinking.org.uk)', href: 'https://www.places.wishful-thinking.org.uk/DBY/Eyam/TheStocks2.html' },
  villageClub: { label: 'Eyam Village Club (eyamvillage.org.uk)', href: 'https://eyamvillage.org.uk/eyammechanicsclub' },
  hallHer: { label: 'Eyam Hall, Church Street (Derbyshire HER)', href: 'https://her.derbyshire.gov.uk/Monument/MDR3919' },
  countryfile: { label: 'Eyam, Peak District (Countryfile)', href: 'https://countryfile.com/go-outdoors/eyam-peak-district' },
  wikiEyam: { label: 'Eyam (Wikipedia)', href: 'https://en.wikipedia.org/wiki/Eyam' },
  museumSite: { label: 'Eyam Museum', href: 'https://eyam-museum.org.uk/eyam' },
  museumWiki: { label: 'Eyam (Wikiwand)', href: 'https://www.wikiwand.com/en/articles/Eyam' },
  youAreHere: { label: 'You Are Here map, Village Green (Waymarking)', href: 'https://www.waymarking.com/waymarks/wm171F5_You_Are_Here_Village_Green_Eyam_Derbyshire' },
  sportsAssociation: { label: 'Eyam Sports Association (Charity Commission)', href: 'https://register-of-charities.charitycommission.gov.uk/en/constituency-search/-/charity-details/4036906' },
  sportsField: { label: 'Hawkhill Road Sports Field (sports-facilities.co.uk)', href: 'https://sports-facilities.co.uk/sites/view/6020229' },
  pumpTrack: { label: 'Eyam Pump Track (Rough Ride Guide)', href: 'https://www.roughrideguide.co.uk/route-details/767' },
} as const;

// Plain data: createBook() validates it and fills in the defaults (camera, light, motion…).
export const eyam = {
  title: 'Eyam: a model village',
  spreads: ['village', 'st-lawrences', 'church-street', 'the-green', 'museum', 'sports-field', 'playground', 'boundary'],
  theme: {
    table: '#1f2a25',
    cover: '#3f2a1e',
    ink: '#f3ead7',
    muted: '#b9c2b4',
    accent: '#e8b04a',
    panel: '#fbf6ea',
    panelInk: '#2a2530',
    fontDisplay: '"Fraunces", Georgia, serif',
    fontBody: '"Figtree", system-ui, sans-serif',
  },
  // Doors on buildings swing open (squash towards their hinge) while their hotspot is used.
  css: `
    .door-leaf{transform-box:fill-box;transform-origin:0 50%;transition:transform .45s cubic-bezier(.3,.7,.3,1)}
    .doors:hover .door-leaf{transform:scaleX(.85)}
    .doors.is-activating .door-leaf{transform:scaleX(.12)}
    .bike .wheel{transform-box:fill-box;transform-origin:center;transform:rotate(calc(var(--pull) * 1440deg))}
    .pump .art{transform:translateY(calc(sin(var(--pull) * 31.4rad) * -7px))}
    .swings .seat{transform-box:view-box;transform:rotate(calc(sin(var(--pull) * 12.566rad) * 35deg))}
    .swings .seat-a{transform-origin:92px 18px}
    .swings .seat-b{transform-origin:168px 18px}
    .nest .basket{transform-box:view-box;transform-origin:75px 14px;transform:rotate(calc(sin(var(--pull) * 6.283rad) * 30deg))}
    .springy:hover .spring-body{animation:boing .7s ease-out}
    @keyframes boing{0%,100%{transform:translateY(0)}25%{transform:translateY(-8px) rotate(-6deg)}50%{transform:translateY(0) rotate(4deg)}75%{transform:translateY(-4px) rotate(-2deg)}}
    .walker .arm{transform-box:view-box;transform-origin:42px 48px;transform:rotate(calc(var(--pull) * -150deg))}
    .flicker{transform-box:fill-box;transform-origin:50% 100%;animation:flicker .45s ease-in-out infinite alternate}
    @keyframes flicker{to{transform:scaleY(1.14) skewX(3deg)}}
  `,
  scenes: {
    village: {
      title: 'Eyam',
      summary: 'A Peak District village, known for the way it faced the plague in 1665–66.',
      hint: 'Step into the church, the pub or the Institute, visit Eyam Hall, or hear the town crier.',
      paper: '#eef0de',
      flat: { svg: art.villageFlat },
      pieces: [
        { id: 'edge', x: 40, depth: 500, width: 960, height: 200, delayMs: 0, art: { svg: art.edge } },
        { id: 'tree-east', x: 880, depth: 430, width: 110, height: 170, delayMs: 60, art: { svg: art.tree } },
        { id: 'church', x: 120, depth: 380, width: 240, height: 260, delayMs: 100, className: 'doors', art: { svg: art.church },
          hotspots: [{ id: 'door', label: 'Step inside St Lawrence\'s Church', x: 136, y: 196, w: 50, h: 64, action: { type: 'enter', scene: 'church' } }] },
        { id: 'institute', x: 640, depth: 360, width: 200, height: 190, delayMs: 160, className: 'doors', art: { svg: art.institute },
          hotspots: [{ id: 'door', label: 'Go into the Mechanics\' Institute', x: 80, y: 128, w: 40, h: 62, action: { type: 'enter', scene: 'institute' } }] },
        { id: 'tree-west', x: 40, depth: 290, width: 110, height: 170, delayMs: 200, art: { svg: art.tree } },
        { id: 'eyam-hall', x: 380, depth: 450, width: 260, height: 210, delayMs: 130, className: 'doors', art: { svg: art.eyamHall },
          hotspots: [{ id: 'door', label: 'Eyam Hall', x: 104, y: 152, w: 52, h: 58, action: { type: 'panel', panel: 'eyam-hall' } }] },
        { id: 'miners-arms', x: 390, depth: 200, width: 210, height: 170, delayMs: 240, className: 'doors', art: { svg: art.minersArms },
          hotspots: [{ id: 'door', label: 'Call in at the Miners Arms', x: 84, y: 118, w: 42, h: 52, action: { type: 'enter', scene: 'miners-arms' } }] },
        { id: 'cottages', x: 770, depth: 230, width: 230, height: 130, delayMs: 280, art: { svg: art.cottages },
          hotspots: [{ id: 'plaques', label: 'Read about the plague cottages', x: 0, y: 28, w: 230, h: 102, action: { type: 'panel', panel: 'cottages' } }] },
        { id: 'crier', x: 300, depth: 120, width: 80, height: 150, delayMs: 340, art: { svg: art.crier },
          hotspots: [{ id: 'news', label: 'Hear the town crier (the Gazette)', x: 6, y: 16, w: 70, h: 130, action: { type: 'panel', panel: 'gazette' } }] },
        { id: 'noticeboard', x: 680, depth: 110, width: 110, height: 120, delayMs: 380, art: { svg: art.noticeboard },
          hotspots: [{ id: 'news', label: 'Read the noticeboard (the Echo)', x: 0, y: 0, w: 110, h: 80, action: { type: 'panel', panel: 'echo' } }] },
        { id: 'wall', x: 20, depth: 60, width: 1000, height: 50, delayMs: 420, art: { svg: art.wall } },
      ],
      body: [
        { type: 'paragraph', text: 'When plague reached Eyam in 1665, the village chose to isolate itself so that the disease would not spread to its neighbours. By the time the outbreak ended in October 1666 it had claimed 260 lives in fourteen months.' },
        { type: 'paragraph', text: 'Turn the page to walk up to the edge of the village, or step into any building with a glowing door.' },
        { type: 'links', items: [sources.churchesTrust] },
      ],
    },

    'st-lawrences': {
      title: 'St Lawrence\'s churchyard',
      summary: 'The parish church seen from Church Street, over its dry-stone wall.',
      hint: 'Go in through the porch, or look at the churchyard cross.',
      paper: '#eef0de',
      flat: { svg: art.churchyardFlat },
      pieces: [
        { id: 'back', x: 40, depth: 500, width: 960, height: 210, delayMs: 0, art: { svg: art.churchyardBack } },
        { id: 'church', x: 300, depth: 380, width: 460, height: 300, delayMs: 100, className: 'doors', art: { svg: art.churchExterior },
          hotspots: [{ id: 'porch', label: 'Go in through the porch', x: 214, y: 214, w: 62, h: 86, action: { type: 'enter', scene: 'church' } }] },
        { id: 'yew', x: 40, depth: 360, width: 200, height: 230, delayMs: 160, art: { svg: art.yew } },
        { id: 'conifer', x: 560, depth: 330, width: 120, height: 300, delayMs: 200, art: { svg: art.churchConifer } },
        { id: 'cross', x: 800, depth: 300, width: 60, height: 150, delayMs: 240, art: { svg: art.churchyardCross },
          hotspots: [{ id: 'cross', label: 'Look at the churchyard cross', x: 0, y: 0, w: 60, h: 150, action: { type: 'panel', panel: 'cross' } }] },
        { id: 'graves-a', x: 90, depth: 250, width: 200, height: 90, delayMs: 280, art: { svg: art.gravesA } },
        { id: 'graves-b', x: 820, depth: 200, width: 180, height: 90, delayMs: 320, art: { svg: art.gravesB } },
        { id: 'wall', x: 20, depth: 70, width: 1000, height: 70, delayMs: 380, art: { svg: art.churchyardWall } },
      ],
      body: [
        { type: 'paragraph', text: 'A church has stood on this site since the 13th century. It was remodelled in the 15th century and partly rebuilt in 1618.' },
        { type: 'paragraph', text: 'The rector\'s wife, Catherine Mompesson, died on 25 August 1666 and is buried in the churchyard. A memorial service is still held on the last Sunday in August.' },
        { type: 'heading', text: 'Visiting' },
        { type: 'paragraph', text: '[OPENING TIMES AND SERVICES]' },
        { type: 'links', items: [sources.eyamChurch, sources.churchesTrust, sources.britainExpress] },
      ],
    },

    'church-street': {
      title: 'The Mechanics\' Institute',
      summary: 'The village hall on Church Street, with the Village Club (the VeeCee) upstairs.',
      hint: 'Pull the tab to ride the bike, push the yellow lever to wave, or go in through the blue doors.',
      paper: '#ecebe2',
      flat: { svg: art.streetFlat },
      pieces: [
        { id: 'back', x: 40, depth: 500, width: 960, height: 180, delayMs: 0, art: { svg: art.streetBack } },
        { id: 'institute', x: 180, depth: 360, width: 680, height: 360, delayMs: 100, className: 'doors', art: { svg: art.instituteFront },
          hotspots: [
            { id: 'upstairs', label: 'Up to the VeeCee (the Village Club)', x: 286, y: 54, w: 108, h: 116, action: { type: 'enter', scene: 'veecee' } },
            { id: 'door', label: 'Into the hall', x: 296, y: 240, w: 88, h: 106, action: { type: 'enter', scene: 'institute' } },
            { id: 'notices', label: 'What\'s on at the Institute', x: 176, y: 262, w: 70, h: 56, action: { type: 'panel', panel: 'whats-on' } },
            { id: 'chalkboard', label: 'A warm welcome to all', x: 436, y: 244, w: 68, h: 82, action: { type: 'panel', panel: 'village-club' } },
          ] },
        { id: 'walker', x: 790, depth: 340, width: 60, height: 120, delayMs: 200, className: 'walker', art: { svg: art.walker },
          mechanism: { kind: 'lever', label: 'Push the lever to make them wave', tabX: 820, travel: 70 } },
        { id: 'cyclist', x: 60, depth: 190, width: 130, height: 110, delayMs: 260, className: 'bike', art: { svg: art.cyclist },
          mechanism: { kind: 'slide', label: 'Pull the tab to ride the bike down the road', tabX: 70, travel: 200, carry: 720 } },
      ],
      body: [
        { type: 'paragraph', text: 'Mechanics\' Institutes were set up to give working people an education, particularly in technical subjects. Eyam\'s institute and subscription library were founded in 1824, and the present building replaced three cottages in 1860.' },
        { type: 'paragraph', text: 'The Barmote Court, which settles lead-mining matters, still sits here each spring. Eyam Village Club was set up in the building in 1975.' },
        { type: 'links', items: [sources.institute, sources.peakEyam, sources.villageClub] },
      ],
    },

    veecee: {
      title: 'The VeeCee',
      summary: 'Eyam Village Club\'s bar and lounge, upstairs at the Institute.',
      hint: 'Read the club\'s welcome, or head back down the stairs.',
      paper: '#efe3cc',
      pieces: [
        { id: 'wall', x: 70, depth: 470, width: 900, height: 230, delayMs: 0, art: { svg: art.clubWall },
          hotspots: [{ id: 'welcome', label: 'About the Village Club', x: 200, y: 30, w: 80, h: 80, action: { type: 'panel', panel: 'village-club' } }] },
        { id: 'bar', x: 560, depth: 330, width: 380, height: 130, delayMs: 120, art: { svg: art.clubBar },
          hotspots: [{ id: 'play', label: 'Play Last Orders at the VeeCee', x: 90, y: 62, w: 200, h: 50, action: { type: 'link', href: './veecee/' } }] },
        { id: 'snooker', x: 160, depth: 260, width: 320, height: 110, delayMs: 200, art: { svg: art.snookerTable } },
        { id: 'stairs', x: 900, depth: 160, width: 110, height: 200, delayMs: 260, art: { svg: art.stairsDown },
          hotspots: [{ id: 'down', label: 'Back down the stairs', x: 10, y: 10, w: 90, h: 190, action: { type: 'exit' } }] },
        { id: 'table', x: 120, depth: 120, width: 170, height: 90, delayMs: 320, art: { svg: art.clubTable } },
      ],
      body: [
        { type: 'paragraph', text: 'Upstairs at the Mechanics\' Institute, Eyam Village Club has a bar and lounge with snooker and darts, open six evenings a week from 7.30pm.' },
        { type: 'paragraph', text: 'Membership: [MEMBERSHIP DETAILS]' },
        { type: 'links', items: [{ label: 'VeeCee game', href: './veecee/' }, sources.villageClub] },
      ],
    },

    'the-green': {
      title: 'The green and the stocks',
      summary: 'The old market place on Church Street, opposite Eyam Hall.',
      hint: 'Look at the stocks and the boards, or step into the information centre.',
      paper: '#e9eedb',
      flat: { svg: art.greenFlat },
      pieces: [
        { id: 'back', x: 40, depth: 500, width: 960, height: 200, delayMs: 0, art: { svg: art.greenBack } },
        { id: 'chestnut', x: 60, depth: 380, width: 260, height: 300, delayMs: 80, art: { svg: art.chestnut } },
        { id: 'birch', x: 340, depth: 400, width: 100, height: 280, delayMs: 120, art: { svg: art.birch } },
        { id: 'boards', x: 450, depth: 330, width: 150, height: 110, delayMs: 180, art: { svg: art.infoBoards },
          hotspots: [{ id: 'boards', label: 'Read the information boards', x: 0, y: 0, w: 150, h: 70, action: { type: 'panel', panel: 'boards' } }] },
        { id: 'info', x: 600, depth: 330, width: 400, height: 210, delayMs: 220, className: 'doors', art: { svg: art.infoCentre },
          hotspots: [{ id: 'door', label: 'Step into the information centre', x: 170, y: 100, w: 124, h: 110, action: { type: 'panel', panel: 'information' } }] },
        { id: 'stocks', x: 380, depth: 160, width: 180, height: 110, delayMs: 280, art: { svg: art.stocks },
          hotspots: [{ id: 'stocks', label: 'The village stocks', x: 20, y: 0, w: 140, h: 110, action: { type: 'panel', panel: 'stocks' } }] },
        { id: 'post-a', x: 180, depth: 110, width: 40, height: 70, delayMs: 320, art: { svg: art.stonePost } },
        { id: 'post-b', x: 760, depth: 120, width: 40, height: 70, delayMs: 340, art: { svg: art.stonePost } },
      ],
      body: [
        { type: 'paragraph', text: 'The green was once the village market place. Information boards here tell the story of Eyam\'s trades and industries, and the old Market Hall behind the stocks is now an information centre.' },
        { type: 'links', items: [sources.peakEyam, sources.visitorInfo, sources.marketHall] },
      ],
    },

    museum: {
      title: 'Eyam Museum',
      summary: 'The plague story, told by the village, in a gabled stone hall.',
      hint: 'Pull the tabs to take the school group up the steps, or go in through the door.',
      paper: '#ecebe2',
      flat: { svg: art.museumFlat },
      pieces: [
        { id: 'back', x: 40, depth: 500, width: 960, height: 190, delayMs: 0, art: { svg: art.museumBack } },
        { id: 'museum', x: 440, depth: 380, width: 560, height: 300, delayMs: 100, className: 'doors', art: { svg: art.museum },
          hotspots: [{ id: 'door', label: 'Go into the museum', x: 346, y: 196, w: 72, h: 104, action: { type: 'panel', panel: 'museum' } }] },
        { id: 'wall', x: 40, depth: 180, width: 960, height: 130, delayMs: 200, art: { svg: art.museumWall } },
        { id: 'teacher', x: 96, depth: 172, width: 40, height: 90, delayMs: 260, art: { svg: art.teacher },
          mechanism: { kind: 'slide', label: 'Pull to lead the teacher up the steps', tabX: 280, travel: 70, path: [[0, 0], [24, 0], [304, 105], [404, 105]] } },
        { id: 'pupil-a', x: 66, depth: 170, width: 30, height: 64, delayMs: 300, art: { svg: art.pupilA },
          mechanism: { kind: 'slide', label: 'Pull to send the first pupil up the steps', tabX: 160, travel: 70, path: [[0, 0], [59, 0], [339, 105], [389, 105]] } },
        { id: 'pupil-b', x: 40, depth: 168, width: 30, height: 60, delayMs: 340, art: { svg: art.pupilB },
          mechanism: { kind: 'slide', label: 'Pull to send the second pupil up the steps', tabX: 40, travel: 70, path: [[0, 0], [85, 0], [365, 105], [385, 105]] } },
      ],
      body: [
        { type: 'paragraph', text: 'Eyam Museum was founded in 1994 by a group of volunteers. It tells the story of the plague in Eyam in full, looks at plague more widely through history, and covers the village\'s wider local history too.' },
        { type: 'paragraph', text: 'The village car park is on Hawkhill Road, opposite the museum.' },
        { type: 'heading', text: 'Visiting' },
        { type: 'paragraph', text: '[OPENING TIMES AND ADMISSION]' },
        { type: 'links', items: [sources.museumSite, sources.youAreHere, sources.visitorInfo] },
      ],
    },

    'sports-field': {
      title: 'The sports field',
      summary: 'Cricket, football and the pump track, on Hawkhill Road.',
      hint: 'Pull the tab under the bike to ride the pump track, or visit the pavilion.',
      paper: '#e6eed6',
      flat: { svg: art.sportsFlat },
      pieces: [
        { id: 'back', x: 40, depth: 500, width: 960, height: 190, delayMs: 0, art: { svg: art.sportsBack } },
        { id: 'pavilion', x: 80, depth: 400, width: 220, height: 150, delayMs: 100, art: { svg: art.pavilion },
          hotspots: [{ id: 'pavilion', label: 'Visit the pavilion', x: 0, y: 0, w: 220, h: 150, action: { type: 'panel', panel: 'sports' } }] },
        { id: 'stumps-far', x: 258, depth: 340, width: 24, height: 40, delayMs: 160, art: { svg: art.stumps },
          hotspots: [{ id: 'cricket', label: 'Cricket at Eyam', x: -10, y: -4, w: 44, h: 48, action: { type: 'panel', panel: 'cricket' } }] },
        { id: 'sign', x: 880, depth: 410, width: 100, height: 90, delayMs: 200, art: { svg: art.pumpSign },
          hotspots: [{ id: 'sign', label: 'About the pump track', x: 0, y: 0, w: 100, h: 60, action: { type: 'panel', panel: 'pump-track' } }] },
        { id: 'sightscreen', x: 40, depth: 160, width: 120, height: 90, delayMs: 240, art: { svg: art.sightscreen } },
        { id: 'stumps-near', x: 258, depth: 120, width: 24, height: 40, delayMs: 280, art: { svg: art.stumps } },
        { id: 'rider', x: 600, depth: 96, width: 110, height: 95, delayMs: 320, className: 'bike pump', art: { svg: art.bmx },
          mechanism: { kind: 'slide', label: 'Pull the tab to ride the pump track', tabX: 630, travel: 140, carry: 300 } },
        { id: 'rollers', x: 590, depth: 90, width: 420, height: 26, delayMs: 360, art: { svg: art.rollers } },
      ],
      body: [
        { type: 'paragraph', text: 'Eyam Sports Association looks after the village\'s sports facilities: a cricket field and pavilion, a football pitch, a children\'s play area, a multi-use games area and a cycling pump track.' },
        { type: 'paragraph', text: 'The pump track took more than five years of meetings and fundraising, and was professionally designed and built by JB Extreme.' },
        { type: 'links', items: [{ label: 'Pump track game', href: './pump-track/' }, sources.sportsAssociation, sources.sportsField, sources.pumpTrack] },
      ],
    },

    playground: {
      title: 'The playground and MUGA',
      summary: 'Swings, a nest swing, a zip line, spring riders and a fenced games court.',
      hint: 'Work the yellow lever to swing the swings, pull the coral tab out and push it back for the nest swing, or send a rider down the zip line.',
      paper: '#e6eed6',
      flat: { svg: art.playFlat },
      pieces: [
        { id: 'back', x: 40, depth: 500, width: 960, height: 200, delayMs: 0, art: { svg: art.playBack } },
        { id: 'muga', x: 440, depth: 440, width: 560, height: 150, delayMs: 80, art: { svg: art.muga },
          hotspots: [{ id: 'muga', label: 'About the games court', x: 0, y: 60, w: 560, h: 90, action: { type: 'panel', panel: 'muga' } }] },
        { id: 'swings', x: 60, depth: 340, width: 260, height: 170, delayMs: 140, className: 'swings', art: { svg: art.swings },
          mechanism: { kind: 'lever', label: 'Work the lever to swing the swings', tabX: 70, travel: 110 } },
        { id: 'towers', x: 640, depth: 330, width: 300, height: 200, delayMs: 180, art: { svg: art.playTower } },
        { id: 'nest', x: 330, depth: 300, width: 150, height: 160, delayMs: 220, className: 'nest', art: { svg: art.basketSwing },
          mechanism: { kind: 'pull', label: 'Pull out and push in to swing the nest swing', tabX: 340, travel: 50 } },
        { id: 'zip', x: 480, depth: 250, width: 500, height: 140, delayMs: 260, art: { svg: art.zipLine } },
        { id: 'zip-rider', x: 486, depth: 244, width: 40, height: 74, delayMs: 300, art: { svg: art.zipRider },
          mechanism: { kind: 'slide', label: 'Pull to send the rider down the zip line', tabX: 520, travel: 150, path: [[0, 58], [431, 4]] } },
        { id: 'horse', x: 160, depth: 130, width: 60, height: 70, delayMs: 340, className: 'springy', art: { svg: art.springHorse } },
        { id: 'chair', x: 280, depth: 112, width: 70, height: 80, delayMs: 380, className: 'springy', art: { svg: art.springChair } },
        { id: 'bench', x: 40, depth: 80, width: 110, height: 70, delayMs: 420, art: { svg: art.bench } },
      ],
      body: [
        { type: 'paragraph', text: 'The children\'s play area and the multi-use games area (MUGA) are among the village facilities looked after by Eyam Sports Association, with the cricket field, pavilion, football pitch and pump track.' },
        { type: 'paragraph', text: 'Opening and rules: [OPENING TIMES AND RULES]' },
        { type: 'links', items: [sources.sportsAssociation] },
      ],
    },

    boundary: {
      title: 'Beyond the boundary',
      summary: 'The moorland above the village, where the outside world kept its distance.',
      hint: 'Look at Mompesson\'s Well, or follow the signpost home.',
      paper: '#e8ecd4',
      flat: { svg: art.boundaryFlat },
      pieces: [
        { id: 'moor', x: 40, depth: 500, width: 960, height: 200, delayMs: 0, art: { svg: art.moorBack } },
        { id: 'stone', x: 290, depth: 260, width: 90, height: 110, delayMs: 120, art: { svg: art.boundaryStone } },
        { id: 'well', x: 660, depth: 210, width: 160, height: 110, delayMs: 200, art: { svg: art.well },
          hotspots: [{ id: 'well', label: 'Mompesson\'s Well', x: 10, y: 30, w: 140, h: 70, action: { type: 'panel', panel: 'well' } }] },
        { id: 'sheep-a', x: 160, depth: 150, width: 90, height: 60, delayMs: 280, art: { svg: art.sheep } },
        { id: 'sheep-b', x: 840, depth: 110, width: 90, height: 60, delayMs: 320, art: { svg: art.sheep } },
        { id: 'signpost', x: 480, depth: 100, width: 90, height: 140, delayMs: 360, art: { svg: signpost },
          hotspots: [{ id: 'home', label: 'Back down to the village', x: 0, y: 20, w: 90, h: 40, action: { type: 'spread', spread: 'village' } }] },
      ],
    },

    church: {
      title: 'St Lawrence\'s Church',
      summary: 'The parish church at the heart of the plague story.',
      hint: 'Look at the Plague Window, or step back outside.',
      paper: '#efe6d2',
      ambient: { kind: 'motes', count: 14 },
      pieces: [
        { id: 'nave', x: 70, depth: 470, width: 900, height: 230, delayMs: 0, art: { svg: art.nave },
          hotspots: [{ id: 'window', label: 'Look at the Plague Window', x: 372, y: 60, w: 156, h: 150, action: { type: 'panel', panel: 'plague-window' } }] },
        { id: 'door', x: 860, depth: 200, width: 110, height: 200, delayMs: 120, art: { svg: art.churchDoor },
          hotspots: [{ id: 'out', label: 'Step back outside', x: 10, y: 10, w: 90, h: 190, action: { type: 'exit' } }] },
        { id: 'pews', x: 110, depth: 250, width: 820, height: 120, delayMs: 180, art: { svg: art.pews } },
        { id: 'font', x: 120, depth: 120, width: 110, height: 120, delayMs: 260, art: { svg: art.font } },
      ],
      body: [
        { type: 'paragraph', text: 'A church has stood on this site since the 13th century. The building was remodelled in the 15th century and partly rebuilt in 1618.' },
        { type: 'paragraph', text: 'In the churchyard stands an early 9th-century stone cross. The rector\'s wife, Catherine Mompesson, died on 25 August 1666 and is buried here; a memorial service is still held on the last Sunday in August.' },
        { type: 'paragraph', text: 'During the outbreak, services moved outdoors so that people would not gather in a closed space, and burials no longer took place in the churchyard.' },
        { type: 'heading', text: 'Visiting' },
        { type: 'paragraph', text: '[OPENING TIMES AND SERVICES]' },
        { type: 'links', items: [sources.britainExpress, sources.listed, sources.churchesTrust] },
      ],
    },

    'miners-arms': {
      title: 'The Miners Arms',
      summary: 'The village pub, built in 1630, just before the plague arrived.',
      hint: 'Read the date stone over the fire, or head back out.',
      paper: '#eadcc0',
      pieces: [
        { id: 'wall', x: 70, depth: 470, width: 900, height: 230, delayMs: 0, art: { svg: art.pubWall },
          hotspots: [{ id: 'datestone', label: 'Read the date stone', x: 396, y: 76, w: 108, h: 52, action: { type: 'panel', panel: 'date-stone' } }] },
        { id: 'door', x: 20, depth: 330, width: 110, height: 200, delayMs: 100, art: { svg: art.pubDoor },
          hotspots: [{ id: 'out', label: 'Back out to the street', x: 10, y: 10, w: 90, h: 190, action: { type: 'exit' } }] },
        { id: 'bar', x: 560, depth: 250, width: 420, height: 140, delayMs: 180, art: { svg: art.bar },
          hotspots: [{ id: 'play', label: 'Play Last Orders at the Miners Arms', x: 110, y: 66, w: 200, h: 50, action: { type: 'link', href: './miners/' } }] },
        { id: 'settle', x: 140, depth: 200, width: 200, height: 130, delayMs: 260, art: { svg: art.settle } },
      ],
      body: [
        { type: 'paragraph', text: 'The Miners Arms dates from 1630. Until 1764 it was called the King\'s Head.' },
        { type: 'paragraph', text: 'The Barmote Court, which settled disputes over lead mining, used to meet here.' },
        { type: 'heading', text: 'Food, drink and rooms' },
        { type: 'paragraph', text: '[OPENING HOURS, MENU AND BOOKING LINK]' },
        { type: 'links', items: [{ label: 'Miners game', href: './miners/' }, sources.minersArms, sources.peakOnline] },
      ],
    },

    institute: {
      title: 'The hall',
      summary: 'The ground floor of the Mechanics\' Institute, built in 1860 for adult learning.',
      hint: 'Browse the library shelves or the noticeboard, or go back out.',
      paper: '#e9e3d3',
      pieces: [
        { id: 'hall', x: 70, depth: 470, width: 900, height: 230, delayMs: 0, art: { svg: art.hallWall },
          hotspots: [
            { id: 'library', label: 'The old library', x: 40, y: 30, w: 250, h: 190, action: { type: 'panel', panel: 'library' } },
            { id: 'notices', label: 'What\'s on at the Institute', x: 640, y: 50, w: 200, h: 140, action: { type: 'panel', panel: 'whats-on' } },
          ] },
        { id: 'chairs', x: 170, depth: 230, width: 700, height: 90, delayMs: 160, art: { svg: art.chairs } },
        { id: 'door', x: 900, depth: 150, width: 110, height: 200, delayMs: 220, art: { svg: art.hallDoor },
          hotspots: [{ id: 'out', label: 'Back out to the street', x: 10, y: 10, w: 90, h: 190, action: { type: 'exit' } }] },
      ],
      body: [
        { type: 'paragraph', text: 'Mechanics\' Institutes were set up to give working people an education, particularly in technical subjects.' },
        { type: 'paragraph', text: 'Eyam\'s institute and subscription library were founded in 1824. The present building replaced three cottages in 1860, and today it is run as the village hall by Eyam Village Club.' },
        { type: 'links', items: [sources.institute, sources.instituteWt] },
      ],
    },
  },

  panels: {
    gazette: { kind: 'element', title: 'The Eyam Gazette', tag: 'eyam-gazette', attributes: { variant: 'broadsheet' }, width: 980 },
    echo: { kind: 'element', title: 'The Eyam Echo', tag: 'eyam-gazette', attributes: { variant: 'tabloid' }, width: 720 },
    cottages: {
      kind: 'text',
      title: 'The plague cottages',
      blocks: [
        { type: 'paragraph', text: 'The outbreak is traced to a parcel of cloth that arrived from London in 1665. A stained-glass panel in the church shows it being delivered.' },
        { type: 'paragraph', text: 'Some of the village\'s cottages now carry plaques remembering the families who lived in them during the plague.' },
        { type: 'links', items: [sources.wellcome, sources.churchesTrust] },
      ],
    },
    'plague-window': {
      kind: 'text',
      title: 'The Plague Window',
      blocks: [
        { type: 'paragraph', text: 'A modern stained-glass window whose panels tell the story of the plague in Eyam and of its rector, William Mompesson.' },
        { type: 'paragraph', text: 'The central panel shows Mompesson among the villagers, above a picture of the church. Another shows Emmott Sydall and Rowland Torre, a couple who lived on opposite sides of the quarantine line.' },
        { type: 'links', items: [sources.britainExpress] },
      ],
    },
    'date-stone': {
      kind: 'text',
      title: 'The date stone',
      blocks: [
        { type: 'paragraph', text: 'The pub\'s original date stone, over the entrance in Water Lane, has a set of lead-weighing scales carved on it: a reminder of the lead miners the pub was named after.' },
        { type: 'links', items: [sources.minersArms] },
      ],
    },
    library: {
      kind: 'text',
      title: 'The old library',
      blocks: [
        { type: 'paragraph', text: 'A directory of Derbyshire from 1857 records that the institute\'s subscription library then held 766 volumes.' },
        { type: 'links', items: [sources.instituteWt] },
      ],
    },
    'whats-on': {
      kind: 'text',
      title: 'What\'s on at the Institute',
      blocks: [
        { type: 'list', items: ['[EVENT NAME]: [DAY, DATE, TIME]', '[EVENT NAME]: [DAY, DATE, TIME]', '[REGULAR CLUB OR CLASS]: [WHEN]'] },
        { type: 'paragraph', text: 'To book the hall: [CONTACT DETAILS]' },
        { type: 'links', items: [sources.institute] },
      ],
    },
    cross: {
      kind: 'text',
      title: 'The churchyard cross',
      blocks: [
        { type: 'paragraph', text: 'A carved Anglo-Saxon stone cross from the early 9th century stands in the churchyard.' },
        { type: 'links', items: [sources.churchesTrust] },
      ],
    },
    'village-club': {
      kind: 'text',
      title: 'Eyam Village Club',
      blocks: [
        { type: 'paragraph', text: 'Set up in 1975, the club is based at the Mechanics\' Institute. The hall hosts keep fit, crafts, film nights and Village Society meetings, as well as the Village Show in August and the pantomime.' },
        { type: 'paragraph', text: 'The bar and lounge are upstairs.' },
        { type: 'list', items: ['[EVENT NAME]: [DAY, DATE, TIME]', '[EVENT NAME]: [DAY, DATE, TIME]'] },
        { type: 'links', items: [sources.villageClub, sources.institute] },
      ],
    },
    stocks: {
      kind: 'text',
      title: 'The village stocks',
      blocks: [
        { type: 'paragraph', text: 'Two stone uprights with wooden boards between them: late 17th-century stocks, restored in 1951 and now listed at Grade II. They stand opposite Eyam Hall.' },
        { type: 'paragraph', text: 'They were put up so the Barmote Court could punish minor offenders.' },
        { type: 'links', items: [sources.stocksListing, sources.stocksHer, sources.peakEyam] },
      ],
    },
    information: {
      kind: 'text',
      title: 'The information centre',
      blocks: [
        { type: 'paragraph', text: 'The old Market Hall, behind the stocks, now serves as an information centre, with panels on the village\'s history.' },
        { type: 'heading', text: 'Opening times' },
        { type: 'paragraph', text: '[OPENING TIMES]' },
        { type: 'links', items: [sources.visitorInfo, sources.marketHall] },
      ],
    },
    boards: {
      kind: 'text',
      title: 'The information boards',
      blocks: [
        { type: 'paragraph', text: 'Large boards on the green, in the former market place, cover Eyam\'s trades and industries.' },
        { type: 'links', items: [sources.peakEyam] },
      ],
    },
    sports: {
      kind: 'text',
      title: 'The pavilion',
      blocks: [
        { type: 'paragraph', text: 'The pavilion serves the cricket field. The field, the football pitch, the play area, the games area and the pump track are run by Eyam Sports Association, a registered charity.' },
        { type: 'paragraph', text: 'Hiring the field or pavilion: [CONTACT DETAILS]' },
        { type: 'links', items: [sources.sportsAssociation] },
      ],
    },
    cricket: {
      kind: 'text',
      title: 'Cricket at Eyam',
      blocks: [
        { type: 'heading', text: 'Fixtures' },
        { type: 'list', items: ['[OPPONENT]: [DATE], [HOME OR AWAY]', '[OPPONENT]: [DATE], [HOME OR AWAY]'] },
        { type: 'paragraph', text: 'Joining and nets: [HOW TO JOIN]' },
        { type: 'links', items: [sources.sportsField] },
      ],
    },
    'pump-track': {
      kind: 'text',
      title: 'Eyam Pump Track',
      blocks: [
        { type: 'paragraph', text: 'A pump track is a loop of rollers and banked corners that a rider can get round by pumping the bike up and down, without pedalling.' },
        { type: 'paragraph', text: 'Eyam\'s track is run by a not-for-profit group that raises money through grants and biking events to build and maintain it. It took more than five years of meetings and fundraising, and was designed and built by JB Extreme.' },
        { type: 'paragraph', text: 'Track rules and opening: [RULES AND TIMES]' },
        { type: 'links', items: [{ label: 'Pump track game', href: './pump-track/' }, sources.pumpTrack, sources.sportsAssociation] },
      ],
    },
    'eyam-hall': {
      kind: 'text',
      title: 'Eyam Hall',
      blocks: [
        { type: 'paragraph', text: 'A gabled, mullioned gritstone manor house built just after the plague. It is dated 1676, though some of its masonry may be older, and it is listed at Grade II*.' },
        { type: 'paragraph', text: 'It has been the home of the Wright family since it was built. The National Trust ran it for five years until December 2017; the family runs it again now. It stands on Church Street, opposite the green and the stocks.' },
        { type: 'paragraph', text: 'Shops and places to eat share the courtyard beside the hall.' },
        { type: 'heading', text: 'Visiting' },
        { type: 'paragraph', text: '[OPENING TIMES AND TICKETS]' },
        { type: 'links', items: [sources.hallHer, sources.countryfile, sources.wikiEyam] },
      ],
    },
    museum: {
      kind: 'text',
      title: 'Eyam Museum',
      blocks: [
        { type: 'paragraph', text: 'Opened in 1994, the museum tells the story of the Eyam plague and of plague through history, alongside the village\'s own history.' },
        { type: 'heading', text: 'Opening times and admission' },
        { type: 'paragraph', text: '[OPENING TIMES AND ADMISSION]' },
        { type: 'heading', text: 'School visits' },
        { type: 'paragraph', text: '[HOW TO BOOK A SCHOOL VISIT]' },
        { type: 'links', items: [sources.museumSite, sources.museumWiki] },
      ],
    },
    muga: {
      kind: 'text',
      title: 'The games court (MUGA)',
      blocks: [
        { type: 'paragraph', text: 'A fenced, floodlit multi-use games area for football, basketball and other games, run by Eyam Sports Association.' },
        { type: 'paragraph', text: 'Booking and floodlights: [HOW TO BOOK]' },
        { type: 'links', items: [sources.sportsAssociation] },
      ],
    },
    well: {
      kind: 'text',
      title: 'Mompesson\'s Well',
      blocks: [
        { type: 'paragraph', text: 'Named after the rector William Mompesson. During the quarantine he filled the well with vinegar and used it to clean the coins that passed into and out of the village.' },
        { type: 'links', items: [sources.well] },
      ],
    },
  },
};
