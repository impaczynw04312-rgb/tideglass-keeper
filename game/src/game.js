// Tideglass — The Keeper's Last Light.
// A complete point-and-click adventure in two painted rooms. Storm tide is at
// midnight, the mail ship Petrel is feeling her way toward the rocks, and the
// beacon is dark: salt-fogged lens, bone-dry reservoir, rusty valve. Wren the
// keeper (and Miso the cat, supervising) has one puzzle chain to solve:
//   brass key -> cabinet -> lens cloth
//   wrench    -> rusty valve -> fill the oil can -> fill the reservoir
//   cloth     -> polish the lens          matches -> light the lamp
// Mouse: click to walk and interact, click an item then a hotspot to use it
// there. Keyboard: arrows/A,D walk, Tab cycles hotspots, Enter interacts,
// L/U/T pick Look/Use/Talk, 1-5 pick items, H hint, J journal, M mute.

import { drawCottage, drawLampRoom, drawWren, drawPortrait, drawItemIcon, SCENE_TOP, SCENE_BOTTOM } from './art.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';

const W = 1280, H = 480;
const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const SCALE = 2; // backing store supersampling; logical size stays 1280x480
canvas.width = W * SCALE;
canvas.height = H * SCALE;
const c = canvas.getContext('2d');

function fitCanvas() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * s)}px`;
  canvas.style.height = `${Math.floor(H * s)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// --------------------------------------------------------------------- state
const ITEMS = {
  key: { name: 'Brass Key', desc: 'Heavy, warm from my pocket. Grandfather cut it himself; it opens the keeper’s stores.' },
  oilcan: { name: 'Oil Can', desc: 'The good can, with the long spout. Currently: ' },
  wrench: { name: 'Wrench', desc: 'Adjustable, oiled, beloved. The answer to most of life’s rusty questions.' },
  cloth: { name: 'Lens Cloth', desc: 'Chamois-soft, kept folded in the stores. Nothing else may touch the glass.' },
  matches: { name: 'Matches', desc: 'Storm matches, the fat kind that light in a gale and judge you while doing it.' },
};

function freshState() {
  return {
    scene: 'cottage',
    started: false,
    won: false,
    winAt: 0,
    startAt: 0,
    moves: 0,
    hints: 0,
    pets: 0,
    verb: 'use',
    inventory: ['key', 'oilcan'],
    selected: null,
    flags: {
      chartRead: false, gotWrench: false, cabinetOpen: false, gotCloth: false,
      gotMatches: false, valveOpen: false, oilFull: false, lensClean: false,
      reservoirFull: false, lit: false, visitedLamp: false,
    },
    wren: { x: 560, feetY: 362, facing: 1, walking: false, phase: 0, targetX: null, pending: null },
    mouse: { x: 640, y: 240, inside: false },
    hover: null,
    focusIdx: -1,
    dialogue: { queue: [], current: null, chars: 0 },
    journalOpen: false,
    fade: 0,
    catChats: 0,
    logReads: 0,
    denials: 0,
    ship: 0.3,
    shot: null,
    frozenT: null,
  };
}
let S = freshState();

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

// ------------------------------------------------------------------ dialogue
function say(who, text) {
  S.dialogue.queue.push({ who, text });
  if (!S.dialogue.current) nextLine();
  statusEl.textContent = `${who}: ${text}`;
}
function nextLine() {
  S.dialogue.current = S.dialogue.queue.shift() || null;
  S.dialogue.chars = 0;
}
function advanceDialogue() {
  const d = S.dialogue;
  if (!d.current) return false;
  if (d.chars < d.current.text.length) { d.chars = d.current.text.length; return true; }
  nextLine();
  return true;
}

// ----------------------------------------------------------------- objective
function stepsDone() {
  const f = S.flags;
  return [f.gotWrench, f.gotCloth, f.gotMatches, f.valveOpen, f.oilFull, f.lensClean, f.reservoirFull]
    .filter(Boolean).length;
}
function objective() {
  const f = S.flags;
  if (f.lit) return 'The Petrel is safe. Keeper’s work, done properly.';
  if (f.lensClean && f.reservoirFull) return 'Light the lamp — matches, Wren. Now.';
  if (f.reservoirFull && !f.lensClean) return 'Polish the salt-fog off the lens with the cloth.';
  if (f.lensClean && !f.reservoirFull) return f.oilFull ? 'Pour the oil into the reservoir.' : 'The lens is clean. Now the reservoir needs oil.';
  if (f.oilFull) return 'Carry the full can up to the lamp room.';
  if (f.valveOpen) return 'Fill the oil can at the drum.';
  if (f.gotWrench && f.gotCloth) return 'Free the rusty valve with the wrench.';
  if (!f.gotCloth && !f.gotWrench) return 'The beacon is dark. Gather your tools, keeper.';
  if (!f.gotCloth) return 'Open the keeper’s stores — the brass key should fit.';
  if (!f.gotWrench) return 'Find something to turn that rusty valve.';
  return 'Relight the beacon before the Petrel reaches the rocks.';
}
function hint() {
  const f = S.flags;
  S.hints++;
  sfx.page();
  if (f.lit) return say('Wren', 'Hint? The ship is safe, the cat is smug, and I am owed cocoa. That is the whole hint.');
  if (!f.gotWrench) return say('Wren', 'The workbench. My wrench lives there, next to the tea tin and my better decisions.');
  if (!f.cabinetOpen) return say('Wren', 'Click the brass key in my pocket, then click the cabinet. Key, lock. A classic pairing.');
  if (!f.gotCloth) return say('Wren', 'The stores are open — take the lens cloth off the shelf.');
  if (!f.valveOpen) return say('Wren', 'Wrench on the red valve wheel, three turns widdershins. The chart said so. Probably.');
  if (!f.oilFull) return say('Wren', 'Oil can, meet drum. Click the can, then the drum — or just click the drum, I am not proud.');
  if (!f.gotMatches) return say('Wren', 'Upstairs, on the stool by the reservoir: the storm matches. I put them there. Past Wren is a genius.');
  if (!f.lensClean) return say('Wren', 'Cloth on glass, small circles, no shortcuts. Grandfather is watching from the mantel photo.');
  if (!f.reservoirFull) return say('Wren', 'Full can into the reservoir. Mind the gauge — full to the brim, not a drop on the deck.');
  return say('Wren', 'Clean lens, full reservoir, matches in hand. Strike one and give the Petrel her road home.');
}

// ------------------------------------------------------------------ hotspots
function deny(itemId, spot) {
  const lines = [
    `The ${ITEMS[itemId].name.toLowerCase()} and the ${spot.label.toLowerCase()} regard each other. Nothing happens.`,
    'No. Even Miso would not try that, and Miso once tried to eat a barometer.',
    'Keeper’s rule nine: if it needs forcing, it needs a different tool.',
    'I have a whole storm to beat; let us not spend it on that combination.',
  ];
  sfx.denied();
  say('Wren', lines[S.denials++ % lines.length]);
}

function takeItem(id, line) {
  if (!S.inventory.includes(id)) S.inventory.push(id);
  sfx.pickup();
  if (line) say('Wren', line);
}

function goScene(scene, x, facing) {
  S.scene = scene;
  S.wren.x = x;
  S.wren.facing = facing;
  S.wren.targetX = null;
  S.wren.pending = null;
  S.focusIdx = -1;
  S.fade = 1;
  sfx.creak();
}

function lightTheLamp() {
  const f = S.flags;
  if (!f.lensClean) { sfx.denied(); return say('Wren', 'Not yet — light through salt-fog is just a rumour. Polish the lens first.'); }
  if (!f.reservoirFull) { sfx.denied(); return say('Wren', 'The reservoir is bone dry. A match here would light nothing but my optimism.'); }
  f.lit = true;
  S.won = true;
  S.winAt = performance.now();
  S.selected = null;
  sfx.match();
  setTimeout(() => { sfx.chime(); sfx.horn(); }, 650);
  say('Wren', 'There she goes… come on, old girl. Shine.');
  say('Narrator', 'The great lens wakes. A road of light unrolls across the black water, straight to the Petrel’s bow.');
  say('Petrel', '— two long blasts of the horn, which in sailor means: seen you, thank you, coming home. —');
  say('Wren', 'Any time, old friend. Miso! Cocoa. And you may have the good chair. You have earned it by supervising.');
}

const HOTSPOTS = [
  // ------------------------------------------------------------- the cottage
  { id: 'fireplace', scene: 'cottage', x: 36, y: 128, w: 148, h: 208, standX: 228, label: 'Fireplace',
    look: () => say('Wren', 'Grandfather’s clock says 11:47. Storm tide at midnight, and the Petrel due with the mail and somebody’s wedding oranges.'),
    talk: () => say('Wren', '“Mind the light, Wren.” Yes, Grandad. Minding it. Loudly, in a storm, as tradition demands.'),
    use: () => say('Wren', 'Warm hands, clear head. Right. Back to work before I start agreeing with the furniture.') },
  { id: 'cat', scene: 'cottage', x: 196, y: 232, w: 104, h: 104, standX: 332, label: 'Miso the Cat',
    look: () => say('Wren', 'Miso. Twelve years old, orange, and legally in charge of this lighthouse. I merely operate it.'),
    talk: () => {
      const lines = [
        'Mrrp. (Translation: the beacon is dark, genius. The wrench is on the bench.)',
        'Mrow. (Translation: cabinet. Brass key. Lens cloth. Keep up.)',
        'Prrt. (Translation: when this is over, the good chair is mine and cocoa is owed.)',
        'Mrrp-mrrp. (Translation: I believe in you. Do not tell anyone I said that.)',
      ];
      sfx.meow();
      say('Miso', lines[S.catChats++ % lines.length]);
    },
    use: () => { S.pets++; sfx.meow(); say('Miso', S.pets === 1 ? 'Purrrr. (Translation: acceptable. Now the light, keeper.)' : 'Purrrr-purrrr. (Translation: again? In a crisis? …Fine. Once more.)'); } },
  { id: 'chart', scene: 'cottage', x: 310, y: 78, w: 130, h: 124, standX: 392, label: 'Tide Chart',
    look: () => {
      if (!S.flags.chartRead) {
        S.flags.chartRead = true;
        sfx.page();
        say('Wren', 'Storm tide, midnight, highest of the year. And Grandad’s pencil in the margin: “valve sticks — three turns widdershins, mind the drip.”');
      } else say('Wren', 'Midnight. Highest tide of the year. The rocks will be wearing the sea like a hat.');
    },
    use: function () { this.look(); } },
  { id: 'bench', scene: 'cottage', x: 456, y: 182, w: 216, h: 152, standX: 564, label: 'Workbench',
    look: () => say('Wren', 'Gears, tea, three kinds of string and one heroic wrench. The whole keeper’s arsenal.'),
    use: () => {
      if (!S.flags.gotWrench) {
        S.flags.gotWrench = true;
        takeItem('wrench', 'Wrench. Hello, old friend. There is a rusty valve with your name on it.');
      } else say('Wren', 'Nothing else here but tea, and tea — tragically — does not burn in a lamp. I checked. Twice.');
    } },
  { id: 'cabinet', scene: 'cottage', x: 690, y: 90, w: 130, h: 246, standX: 668, label: 'Keeper’s Stores',
    look: () => say('Wren', S.flags.cabinetOpen
      ? 'Logbooks, lamp chimneys, spare wicks — and the lens cloth, folded like a flag.'
      : 'The keeper’s stores, behind glass. I can see the lens cloth in there, being smug and unreachable.'),
    use: () => {
      const f = S.flags;
      if (!f.cabinetOpen) {
        sfx.denied();
        S.selected = 'key';
        say('Wren', 'Locked. Brass keyhole, brass key in my pocket… I have selected it for you, past-me. Click the cabinet again.');
      } else if (!f.gotCloth) {
        f.gotCloth = true;
        takeItem('cloth', 'The lens cloth. Soft as a rumour. Nothing else touches the great glass — keeper’s rule one.');
      } else say('Wren', 'Wicks, chimneys, and a tin labelled “DO NOT SHAKE”. I have never shaken it. I think about it weekly.');
    },
    useItem: {
      key: () => {
        if (S.flags.cabinetOpen) return say('Wren', 'Already open. The key can retire with honours.');
        S.flags.cabinetOpen = true;
        S.selected = null;
        sfx.unlock();
        say('Wren', 'Click. Grandad cut a good key. Now — the lens cloth, off the shelf.');
      },
    } },
  { id: 'window', scene: 'cottage', x: 840, y: 72, w: 178, h: 192, standX: 928, label: 'Harbour Window',
    look: () => say('Wren', S.flags.lit
      ? 'There she is — the Petrel, riding our light straight past the rocks. Wedding oranges: saved.'
      : 'Black water, white teeth of rock, and out there the Petrel’s portholes, feeling for a light that is not lit. Hurry, Wren.'),
    use: function () { this.look(); } },
  { id: 'drum', scene: 'cottage', x: 1028, y: 168, w: 126, h: 168, standX: 1002, label: 'Oil Drum & Valve',
    look: () => say('Wren', S.flags.valveOpen
      ? 'Valve open, oil ready. The drum smells of 1897 and good decisions.'
      : 'A century of lamp oil and one rusty red valve wheel. It has not turned since the last big storm. It will turn tonight.'),
    use: () => {
      const f = S.flags;
      if (!f.valveOpen) {
        if (S.inventory.includes('wrench')) {
          S.selected = 'wrench';
          say('Wren', 'Rusted solid. Wrench selected — click the valve again and put your back into it.');
        } else { sfx.denied(); say('Wren', 'Rusted solid. Bare hands will not do it; I need my wrench from the bench.'); }
      } else if (!f.oilFull) fillCan();
      else say('Wren', 'The can is full and the valve is behaving. Upstairs, keeper.');
    },
    useItem: {
      wrench: () => {
        if (S.flags.valveOpen) return say('Wren', 'Already free. Three turns widdershins, just like the chart said. Mostly.');
        S.flags.valveOpen = true;
        S.selected = null;
        sfx.squeak();
        setTimeout(() => sfx.glug(), 420);
        say('Wren', 'Screee— there! Three turns widdershins and she gives. Now fill the can, quickly, before she changes her mind.');
      },
      oilcan: () => {
        if (!S.flags.valveOpen) { sfx.denied(); return say('Wren', 'Can first, valve second? No — valve first. Wrench, then oil. Order matters; ask any keeper.'); }
        fillCan();
      },
    } },
  { id: 'door-up', scene: 'cottage', x: 1168, y: 108, w: 92, h: 230, standX: 1140, label: 'Door to Lamp Room',
    look: () => say('Wren', 'Ninety-one steps, worn in the middle by four generations of keepers. My knees know every one.'),
    use: () => {
      goScene('lamp', 176, 1);
      if (!S.flags.visitedLamp) {
        S.flags.visitedLamp = true;
        say('Wren', 'The lamp room. There she is — the great lens, salt-fogged and waiting. And the reservoir gauge, pointing at “bone dry” like it is proud of it.');
      }
    } },

  // ------------------------------------------------------------ the lamp room
  { id: 'door-down', scene: 'lamp', x: 30, y: 102, w: 96, h: 236, standX: 168, label: 'Stairs to Cottage',
    look: () => say('Wren', 'Down to the fire, the cat and the cocoa. Later. Light first.'),
    use: () => goScene('cottage', 1108, -1) },
  { id: 'logbook', scene: 'lamp', x: 144, y: 232, w: 196, h: 104, standX: 242, label: 'Keeper’s Logbook',
    look: () => {
      const entries = [
        '“14 Nov. Storm. Lit her at dusk, she sang all night. Miso supervised from the good chair.” — Grandad’s hand. Some things never change.',
        '“Rule one: cloth on glass, nothing else. Rule two: reservoir full before dark. Rule three: feed the cat before the cat files a complaint.”',
        '“If you are reading this in a hurry, Wren: clean glass, full oil, then the match. In that order, and she will do the rest.” …Thanks, Grandad.',
      ];
      sfx.page();
      say('Logbook', entries[S.logReads++ % entries.length]);
    },
    use: function () { this.look(); } },
  { id: 'telescope', scene: 'lamp', x: 356, y: 168, w: 104, h: 160, standX: 470, label: 'Telescope',
    look: () => say('Wren', S.flags.lit
      ? 'Through the glass: the Petrel’s captain, waving. I wave back. Professional courtesy between people who beat the sea.'
      : 'Through the glass: the Petrel, pitching hard, her bow swinging toward the rocks. She is closer than I would like. Much closer.'),
    use: function () { this.look(); } },
  { id: 'lens', scene: 'lamp', x: 552, y: 78, w: 256, h: 258, standX: 680, label: 'The Great Lens',
    look: () => {
      const f = S.flags;
      if (f.lit) return say('Wren', 'Look at her. A cathedral that learned to shine. Grandad, she still sings.');
      if (f.lensClean) return say('Wren', 'Polished to a mirror. Every prism clear. She is ready to throw light clear to the horizon.');
      say('Wren', 'Salt-fog on every prism — the storm has been breathing on her all evening. She needs the cloth, small circles, no shortcuts.');
    },
    talk: () => say('Wren', '“Soon, old girl.” Keepers talk to the lens. It is in the handbook. Probably.'),
    use: () => {
      const f = S.flags;
      if (f.lit) return say('Wren', 'She is lit and she is glorious. Hands off the glass, keeper.');
      if (!f.lensClean && S.inventory.includes('cloth')) {
        S.selected = 'cloth';
        return say('Wren', 'Cloth selected. Click the lens again — small circles, the way Grandad taught me.');
      }
      if (!f.lensClean) { sfx.denied(); return say('Wren', 'Bare hands on the great glass? Rule one says no. The lens cloth is in the stores downstairs.'); }
      if (f.reservoirFull && S.inventory.includes('matches')) {
        S.selected = 'matches';
        return say('Wren', 'Clean glass, full reservoir. Matches selected — click the lens once more and light her.');
      }
      say('Wren', f.reservoirFull ? 'Ready but for a flame. The storm matches are on the stool.' : 'Clean and waiting. Now she wants oil in the reservoir.');
    },
    useItem: {
      cloth: () => {
        if (S.flags.lensClean) return say('Wren', 'Already mirror-bright. One more polish and I will see next Tuesday in her.');
        S.flags.lensClean = true;
        S.selected = null;
        sfx.wipe();
        say('Wren', 'Small circles… there. Every prism clear, the whole storm reflected in her. Now oil, then fire.');
      },
      matches: () => { S.selected = null; lightTheLamp(); },
      oilcan: () => { sfx.denied(); say('Wren', 'Oil goes in the reservoir, not on the glass. Even I know that, and I once seasoned soup with lamp oil. Once.'); },
    } },
  { id: 'reservoir', scene: 'lamp', x: 826, y: 182, w: 112, h: 154, standX: 800, label: 'Oil Reservoir',
    look: () => say('Wren', S.flags.reservoirFull
      ? 'Gauge at full, brass warm, not a drop spilled. Grandad would nod once. High praise.'
      : 'The gauge needle sits on empty like it pays rent there. She needs a full can of oil.'),
    use: () => {
      const f = S.flags;
      if (f.reservoirFull) return say('Wren', 'Full to the brim. Any more and we are decorating the deck.');
      if (f.oilFull) {
        S.selected = 'oilcan';
        return say('Wren', 'Full can selected. Click the reservoir again and pour, steady now.');
      }
      sfx.denied();
      say('Wren', 'Nothing to pour. The oil drum is downstairs, behind a valve with commitment issues.');
    },
    useItem: {
      oilcan: () => {
        const f = S.flags;
        if (f.reservoirFull) return say('Wren', 'Full already. The gauge and I agree on this.');
        if (!f.oilFull) { sfx.denied(); return say('Wren', 'The can is empty. Downstairs: wrench, valve, drum. In that order.'); }
        f.reservoirFull = true;
        f.oilFull = false;
        S.selected = null;
        sfx.pour();
        setTimeout(() => sfx.glug(), 700);
        say('Wren', 'Steady… steady… there. Full to the brim. Now, if the glass is clean — a match, and the night is ours.');
      },
    } },
  { id: 'stool', scene: 'lamp', x: 952, y: 246, w: 112, h: 92, standX: 1006, label: 'Stool & Matches',
    look: () => say('Wren', S.flags.gotMatches
      ? 'A coil of rope, a tin of wicks, and my good intentions.'
      : 'Storm matches, kept exactly where a keeper in a hurry would want them. Past Wren, you genius.'),
    use: () => {
      if (!S.flags.gotMatches) {
        S.flags.gotMatches = true;
        takeItem('matches', 'Storm matches. Fat, stubborn, and exactly what a dark beacon fears most.');
      } else say('Wren', 'Rope and wicks. Useful tomorrow; tonight I need fire, and fire is in my pocket.');
    } },
  { id: 'gallery', scene: 'lamp', x: 1032, y: 62, w: 222, h: 276, standX: 1150, label: 'Gallery Window',
    look: () => say('Wren', S.flags.lit
      ? 'Our beam, walking the water like it owns it. The rocks look almost apologetic.'
      : 'The whole storm, pressed against the glass. Somewhere out there, a ship is listening for light.'),
    talk: () => { sfx.meow(); say('Narrator', 'The gull on the sill regards you. “Squawk,” it says, in the tone of a harbourmaster. It is not wrong.'); },
    use: function () { this.look(); } },
];

function fillCan() {
  const f = S.flags;
  if (f.oilFull) return say('Wren', 'Already full — I can hear it sloshing like a tiny, helpful sea.');
  f.oilFull = true;
  S.selected = null;
  sfx.pour();
  say('Wren', 'Glug, glug, glug. A full can of lamp oil, heavy as a promise. Upstairs now — ninety-one steps, no spilling.');
}

function sceneHotspots() { return HOTSPOTS.filter((h) => h.scene === S.scene); }
function hotspotAt(x, y) {
  const list = sceneHotspots();
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

function interact(h) {
  S.moves++;
  const item = S.selected;
  if (item) {
    if (h.useItem && h.useItem[item]) { h.useItem[item](); return; }
    if (S.verb === 'look') return lookAt(h);
    deny(item, h);
    return;
  }
  if (S.verb === 'look') return lookAt(h);
  if (S.verb === 'talk' && h.talk) { h.talk(); return; }
  if (S.verb === 'talk') return say('Wren', `“Hello, ${h.label.toLowerCase()}.” It declines to comment. Fair enough.`);
  h.use();
}
function lookAt(h) { sfx.click(); h.look(); }

function walkTo(x, pending) {
  const w = S.wren;
  w.targetX = Math.max(56, Math.min(1224, x));
  w.pending = pending || null;
  if (Math.abs(w.targetX - w.x) < 6) {
    w.targetX = null;
    if (w.pending) { const p = w.pending; w.pending = null; p(); }
  }
}
function goInteract(h) {
  S.wren.facing = h.standX >= S.wren.x ? 1 : -1;
  walkTo(h.standX, () => interact(h));
}

// ----------------------------------------------------------------------- HUD
const VERBS = [
  { id: 'look', label: 'Look', key: 'L' },
  { id: 'use', label: 'Use', key: 'U' },
  { id: 'talk', label: 'Talk', key: 'T' },
];
const verbRects = VERBS.map((v, i) => ({ ...v, x: 104 + i * 86, y: 452, w: 78, h: 22 }));
const topButtons = [
  { id: 'hint', label: 'Hint', x: 1012, y: 5, w: 62, h: 24 },
  { id: 'journal', label: 'Journal', x: 1080, y: 5, w: 76, h: 24 },
  { id: 'sound', label: 'Sound', x: 1162, y: 5, w: 62, h: 24 },
];
const SLOT = 72, SLOT_GAP = 8;
function slotRect(i) { return { x: 1280 - 16 - 5 * SLOT - 4 * SLOT_GAP + i * (SLOT + SLOT_GAP), y: 402, w: SLOT, h: 66 }; }

function itemName(id) {
  if (id === 'oilcan') return S.flags.oilFull ? 'Full Oil Can' : 'Empty Oil Can';
  return ITEMS[id].name;
}

function wrapText(text, maxWidth, font) {
  c.font = font;
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (c.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function panel(x, y, w, h, r = 10) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawTopBar(t) {
  c.fillStyle = '#1b2436';
  c.fillRect(0, 0, W, SCENE_TOP);
  c.fillStyle = '#c9a24d';
  c.fillRect(0, SCENE_TOP - 2, W, 2);
  c.textAlign = 'left';
  c.fillStyle = '#f2d492';
  c.font = '700 17px Georgia, serif';
  c.fillText('TIDEGLASS', 16, 22);
  c.fillStyle = '#9fb4c8';
  c.font = 'italic 12.5px Georgia, serif';
  c.fillText('The Keeper’s Last Light', 118, 22);
  // objective, centre stage
  c.textAlign = 'center';
  c.fillStyle = '#e8eef5';
  c.font = '600 14.5px Georgia, serif';
  const obj = `◆ ${objective()}`;
  c.fillText(obj, 640, 22, 640);
  // storm clock
  const elapsed = S.started && !S.shot ? (performance.now() - S.startAt) / 1000 : 0;
  const mins = 11 * 60 + 47 + Math.floor(elapsed / 6);
  const hh = Math.floor(mins / 60) % 12 || 12;
  const mm = String(mins % 60).padStart(2, '0');
  c.textAlign = 'right';
  c.fillStyle = mins >= 720 ? '#ff9a7a' : '#c8d6e4';
  c.font = '700 13px Georgia, serif';
  c.fillText(`${hh}:${mm} PM · tide midnight`, 1000, 22);
  for (const b of topButtons) {
    const active = (b.id === 'journal' && S.journalOpen) || (b.id === 'sound' && !isMuted());
    panel(b.x, b.y, b.w, b.h, 6);
    c.fillStyle = active ? '#37506b' : '#26334a';
    c.fill();
    c.strokeStyle = 'rgba(201,162,77,0.55)';
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = '#e8eef5';
    c.font = '600 12.5px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(b.id === 'sound' && isMuted() ? 'Muted' : b.label, b.x + b.w / 2, b.y + 16.5);
  }
  void t;
}

function drawBottomBar(t) {
  c.fillStyle = '#141c2c';
  c.fillRect(0, SCENE_BOTTOM, W, H - SCENE_BOTTOM);
  c.fillStyle = '#c9a24d';
  c.fillRect(0, SCENE_BOTTOM, W, 2);
  // dialogue: portrait, name, typewriter line
  const d = S.dialogue;
  if (d.current) {
    drawPortrait(c, d.current.who, 16, 396, 72);
    c.textAlign = 'left';
    c.fillStyle = '#f2d492';
    c.font = '700 14px Georgia, serif';
    c.fillText(d.current.who.toUpperCase(), 100, 410);
    const shown = d.current.text.slice(0, Math.floor(d.chars));
    const lines = wrapText(shown, 648, '15.5px Georgia, serif').slice(0, 2);
    c.fillStyle = '#eef2f7';
    c.font = '15.5px Georgia, serif';
    lines.forEach((line, i) => c.fillText(line, 100, 430 + i * 18));
    if (d.chars >= d.current.text.length) {
      c.fillStyle = `rgba(242,212,146,${0.55 + 0.45 * Math.sin(t * 4)})`;
      c.font = '700 13px Georgia, serif';
      c.fillText(d.queue.length ? '▸ more' : '▸', 700, 468);
    }
  } else {
    drawPortrait(c, 'Wren', 16, 396, 72);
    c.textAlign = 'left';
    c.fillStyle = '#8fa5ba';
    c.font = 'italic 15px Georgia, serif';
    c.fillText('Click a hotspot to walk there. Click an item, then a hotspot, to use it.', 100, 422);
    c.fillText('Tab cycles hotspots · Enter interacts · H for a hint · J for the journal.', 100, 442);
  }
  // verb chips
  for (const v of verbRects) {
    panel(v.x, v.y, v.w, v.h, 6);
    c.fillStyle = S.verb === v.id ? '#b03a30' : '#26334a';
    c.fill();
    c.strokeStyle = 'rgba(201,162,77,0.5)';
    c.lineWidth = 1.1;
    c.stroke();
    c.fillStyle = '#f4ecdc';
    c.font = '700 12.5px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(`${v.label} (${v.key})`, v.x + v.w / 2, v.y + 15);
  }
  // inventory strip
  c.textAlign = 'left';
  c.fillStyle = '#9fb4c8';
  c.font = '700 10.5px Georgia, serif';
  const firstSlot = slotRect(0);
  c.fillText(S.selected ? `USING: ${itemName(S.selected).toUpperCase()} — CLICK A HOTSPOT` : 'INVENTORY — CLICK TO USE, RIGHT-CLICK TO EXAMINE', firstSlot.x, 397);
  for (let i = 0; i < 5; i++) {
    const r = slotRect(i);
    panel(r.x, r.y, r.w, r.h, 9);
    const gradSlot = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    gradSlot.addColorStop(0, '#2b3a55');
    gradSlot.addColorStop(1, '#1d2940');
    c.fillStyle = gradSlot;
    c.fill();
    const id = S.inventory[i];
    c.strokeStyle = id && S.selected === id ? '#ffd98a' : 'rgba(201,162,77,0.45)';
    c.lineWidth = id && S.selected === id ? 2.6 : 1.2;
    c.stroke();
    if (id) {
      drawItemIcon(c, id, r.x + r.w / 2, r.y + 27, 1.0, S.flags.oilFull);
      c.fillStyle = '#e8eef5';
      c.font = '600 10.5px Georgia, serif';
      c.textAlign = 'center';
      c.fillText(itemName(id), r.x + r.w / 2, r.y + 58, r.w - 6);
      c.fillStyle = 'rgba(159,180,200,0.9)';
      c.font = '700 9px Georgia, serif';
      c.fillText(String(i + 1), r.x + 9, r.y + 13);
    } else {
      c.fillStyle = 'rgba(159,180,200,0.35)';
      c.font = 'italic 11px Georgia, serif';
      c.textAlign = 'center';
      c.fillText('empty', r.x + r.w / 2, r.y + 40);
    }
  }
}

function drawHotspotMarkers(t) {
  for (const h of sceneHotspots()) {
    const cx = h.x + h.w / 2, cy = h.y + 12;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + cx * 0.01);
    c.save();
    c.translate(cx, cy);
    c.rotate(Math.PI / 4);
    c.fillStyle = `rgba(255,217,138,${0.35 + pulse * 0.45})`;
    const s = 4.6 + pulse * 1.6;
    c.fillRect(-s / 2, -s / 2, s, s);
    c.restore();
  }
  const h = S.hover || (S.focusIdx >= 0 ? sceneHotspots()[S.focusIdx] : null);
  if (!h) return;
  c.save();
  c.strokeStyle = 'rgba(255,217,138,0.95)';
  c.lineWidth = 2.2;
  c.setLineDash([7, 5]);
  c.lineDashOffset = -t * 26;
  panel(h.x + 3, h.y + 3, h.w - 6, h.h - 6, 12);
  c.stroke();
  c.restore();
  const verbWord = S.selected ? `Use ${itemName(S.selected)} on` : S.verb === 'look' ? 'Look at' : S.verb === 'talk' ? 'Talk to' : 'Use';
  const label = `${verbWord} ${h.label}`;
  c.font = '700 14px Georgia, serif';
  const tw = c.measureText(label).width + 22;
  const lx = Math.max(8, Math.min(W - tw - 8, S.mouse.x - tw / 2));
  const ly = Math.max(SCENE_TOP + 6, Math.min(SCENE_BOTTOM - 36, S.mouse.y - 44));
  panel(lx, ly, tw, 27, 8);
  c.fillStyle = 'rgba(20,28,44,0.94)';
  c.fill();
  c.strokeStyle = '#c9a24d';
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = '#f4ecdc';
  c.textAlign = 'center';
  c.fillText(label, lx + tw / 2, ly + 18.5);
}

function drawJournal() {
  if (!S.journalOpen) return;
  const f = S.flags;
  const rows = [
    ['Take the wrench from the workbench', f.gotWrench],
    ['Unlock the keeper’s stores (brass key)', f.cabinetOpen],
    ['Take the lens cloth', f.gotCloth],
    ['Free the rusty valve (wrench)', f.valveOpen],
    ['Fill the oil can at the drum', f.oilFull || f.reservoirFull || f.lit],
    ['Fetch the storm matches (lamp room stool)', f.gotMatches],
    ['Polish the great lens (cloth)', f.lensClean],
    ['Fill the reservoir (full oil can)', f.reservoirFull || f.lit],
    ['Light the lamp before midnight tide', f.lit],
  ];
  panel(390, 62, 500, 300, 14);
  c.fillStyle = 'rgba(233,223,198,0.97)';
  c.fill();
  c.strokeStyle = '#8a6544';
  c.lineWidth = 2.4;
  c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#37506b';
  c.font = '700 20px Georgia, serif';
  c.fillText('Keeper’s Journal — Tonight', 640, 94);
  c.font = 'italic 13px Georgia, serif';
  c.fillStyle = '#6b5a40';
  c.fillText('Storm tide at midnight. The Petrel is coming home. Mind the light.', 640, 116);
  c.textAlign = 'left';
  rows.forEach(([label, done], i) => {
    const y = 146 + i * 23;
    c.font = '700 15px Georgia, serif';
    c.fillStyle = done ? '#2e7d4f' : '#9a8a6a';
    c.fillText(done ? '✓' : '○', 428, y);
    c.font = done ? '15px Georgia, serif' : '600 15px Georgia, serif';
    c.fillStyle = done ? '#7a6a4f' : '#33404f';
    c.fillText(label, 454, y);
    if (done) {
      c.strokeStyle = 'rgba(122,106,79,0.6)';
      c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(452, y - 4.5); c.lineTo(452 + c.measureText(label).width + 4, y - 4.5); c.stroke();
    }
  });
  c.textAlign = 'center';
  c.fillStyle = '#6b5a40';
  c.font = 'italic 12.5px Georgia, serif';
  c.fillText('Press J or click Journal to close. Miso has already read this. Twice.', 640, 348);
}

function rating() {
  const secs = S.shot ? 214 : Math.max(1, (S.winAt - S.startAt) / 1000);
  const score = 1000 - Math.floor(secs) - S.hints * 60 - Math.max(0, S.moves - 14) * 8 + S.pets * 15;
  const grade = score >= 760 ? 'S' : score >= 600 ? 'A' : score >= 420 ? 'B' : 'C';
  const stars = grade === 'S' || grade === 'A' ? 3 : grade === 'B' ? 2 : 1;
  return { secs: Math.floor(secs), score: Math.max(50, score), grade, stars };
}

function drawWinBanner(t) {
  if (!S.won) return;
  const r = rating();
  panel(360, 42, 560, 88, 14);
  c.fillStyle = 'rgba(20,28,44,0.92)';
  c.fill();
  c.strokeStyle = '#ffd98a';
  c.lineWidth = 2.2;
  c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#ffd98a';
  c.font = '700 25px Georgia, serif';
  c.fillText('★ THE BEACON IS LIT ★', 640, 72);
  c.fillStyle = '#e8eef5';
  c.font = '600 15px Georgia, serif';
  const stars = '★★★'.slice(0, r.stars) + '☆☆☆'.slice(0, 3 - r.stars);
  c.fillText(`${stars}  Keeper grade ${r.grade} · ${r.score} pts · ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · ${S.moves} moves · ${S.hints} hints · ${S.pets} cat pets`, 640, 97);
  c.fillStyle = '#9fb4c8';
  c.font = 'italic 13px Georgia, serif';
  c.fillText(`The Petrel rides the light home. Press R to keep the night again${Math.sin(t * 3) > 0 ? '…' : '.'}`, 640, 119);
}

function drawTitleCard(t) {
  if (S.started || S.shot) return;
  panel(330, 78, 620, 238, 18);
  c.fillStyle = 'rgba(18,25,40,0.9)';
  c.fill();
  c.strokeStyle = '#c9a24d';
  c.lineWidth = 2.2;
  c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#f2d492';
  c.font = '700 46px Georgia, serif';
  c.fillText('TIDEGLASS', 640, 138);
  c.fillStyle = '#c8d6e4';
  c.font = 'italic 18px Georgia, serif';
  c.fillText('The Keeper’s Last Light', 640, 166);
  c.fillStyle = '#e8eef5';
  c.font = '15.5px Georgia, serif';
  const lines = wrapText('Storm tide at midnight. The mail ship Petrel is feeling her way toward the rocks, and the beacon is dark. You are Wren, keeper of the light. Miso the cat supervises.', 540, '15.5px Georgia, serif');
  lines.forEach((line, i) => c.fillText(line, 640, 198 + i * 21));
  c.fillStyle = `rgba(255,217,138,${0.65 + 0.35 * Math.sin(t * 3.2)})`;
  c.font = '700 17px Georgia, serif';
  c.fillText('Click to begin the night', 640, 292);
}

// --------------------------------------------------------------------- input
function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}
function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

function startGame() {
  if (S.started) return;
  S.started = true;
  S.startAt = performance.now();
  ensureAudio();
  say('Wren', '11:47. Storm tide at midnight, the Petrel due with the mail — and my beacon dark as a pocket. Right, Miso. Tools, oil, cloth, fire. In that order.');
  say('Miso', 'Mrrp. (Translation: I shall supervise from the good chair. Begin.)');
}

canvas.addEventListener('mousemove', (e) => {
  const p = toLogical(e);
  S.mouse = { ...p, inside: true };
  const h = p.y > SCENE_TOP && p.y < SCENE_BOTTOM ? hotspotAt(p.x, p.y) : null;
  if (h !== S.hover) { S.hover = h; if (h) sfx.hover(); }
  canvas.style.cursor = h || p.y < SCENE_TOP || p.y > SCENE_BOTTOM ? 'pointer' : 'default';
});
canvas.addEventListener('mouseleave', () => { S.mouse.inside = false; S.hover = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousedown', (e) => {
  ensureAudio();
  const p = toLogical(e);
  if (!S.started && !S.shot) { startGame(); return; }
  // top buttons
  for (const b of topButtons) {
    if (inRect(p, b)) {
      if (b.id === 'hint') hint();
      else if (b.id === 'journal') { S.journalOpen = !S.journalOpen; sfx.page(); }
      else { toggleMute(); sfx.click(); }
      return;
    }
  }
  if (S.journalOpen && p.y > SCENE_TOP && p.y < SCENE_BOTTOM) { S.journalOpen = false; return; }
  // inventory
  for (let i = 0; i < S.inventory.length; i++) {
    if (inRect(p, slotRect(i))) {
      const id = S.inventory[i];
      if (e.button === 2 || S.verb === 'look') {
        sfx.click();
        say('Wren', id === 'oilcan' ? ITEMS.oilcan.desc + (S.flags.oilFull ? 'full, and sloshing happily.' : 'empty. Embarrassingly empty.') : ITEMS[id].desc);
      } else {
        S.selected = S.selected === id ? null : id;
        sfx.click();
      }
      return;
    }
  }
  // verb chips
  for (const v of verbRects) {
    if (inRect(p, v)) { S.verb = v.id; sfx.click(); return; }
  }
  // dialogue advance
  if (p.y > SCENE_BOTTOM) { advanceDialogue(); return; }
  if (p.y <= SCENE_TOP) return;
  // scene
  const h = hotspotAt(p.x, p.y);
  if (h) { goInteract(h); return; }
  S.selected = S.selected; // clicking the floor keeps the item in hand
  walkTo(p.x, null);
});

const keys = new Set();
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['tab', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  ensureAudio();
  if (!S.started && !S.shot) { startGame(); return; }
  keys.add(k);
  if (k === 'tab') {
    const list = sceneHotspots();
    S.focusIdx = (S.focusIdx + (e.shiftKey ? list.length - 1 : 1)) % list.length;
    const h = list[S.focusIdx];
    S.mouse = { x: h.x + h.w / 2, y: h.y + h.h / 2, inside: true };
    sfx.hover();
  } else if (k === 'enter' || k === ' ') {
    if (S.dialogue.current && S.dialogue.chars < S.dialogue.current.text.length) advanceDialogue();
    else if (S.focusIdx >= 0) goInteract(sceneHotspots()[S.focusIdx]);
    else advanceDialogue();
  } else if (k === 'l') S.verb = 'look';
  else if (k === 'u') S.verb = 'use';
  else if (k === 't') S.verb = 'talk';
  else if (k === 'h') hint();
  else if (k === 'j') { S.journalOpen = !S.journalOpen; sfx.page(); }
  else if (k === 'm') toggleMute();
  else if (k === 'escape') { S.selected = null; S.journalOpen = false; }
  else if (k === 'r') restart();
  else if (/^[1-5]$/.test(k)) {
    const id = S.inventory[Number(k) - 1];
    if (id) { S.selected = S.selected === id ? null : id; sfx.click(); }
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function restart() {
  const shot = S.shot;
  S = freshState();
  S.shot = shot;
  sfx.page();
  startGame();
}

// ------------------------------------------------------------- shot staging
function stageShot(name) {
  S.shot = name;
  S.started = true;
  S.startAt = performance.now() - 214000;
  S.frozenT = 12.4;
  const f = S.flags;
  if (name === 'cover') {
    Object.assign(f, { chartRead: true, gotWrench: true, cabinetOpen: true, gotCloth: true, valveOpen: true });
    S.inventory = ['key', 'oilcan', 'wrench', 'cloth'];
    S.scene = 'cottage';
    S.wren.x = 945; S.wren.facing = 1;
    S.selected = 'oilcan';
    S.ship = 0.52;
    S.moves = 9;
    say('Wren', 'Valve free, cloth in hand, can at the ready. Fill her up, Wren — the Petrel will not wait for the tide.');
    S.hover = HOTSPOTS.find((h) => h.id === 'drum');
    S.mouse = { x: 1092, y: 228, inside: true };
  } else if (name === 'lamp') {
    Object.assign(f, { chartRead: true, gotWrench: true, cabinetOpen: true, gotCloth: true, gotMatches: true, valveOpen: true, oilFull: true, lensClean: true, visitedLamp: true });
    S.inventory = ['key', 'oilcan', 'cloth', 'matches'];
    S.scene = 'lamp';
    S.wren.x = 738; S.wren.facing = 1;
    S.selected = 'oilcan';
    S.ship = 0.68;
    S.moves = 15;
    say('Wren', 'Lens polished to a mirror. One reservoir of oil between the Petrel and the rocks — pour steady, keeper.');
    S.hover = HOTSPOTS.find((h) => h.id === 'reservoir');
    S.mouse = { x: 878, y: 238, inside: true };
  } else if (name === 'cat') {
    S.inventory = ['key', 'oilcan'];
    S.scene = 'cottage';
    S.wren.x = 386; S.wren.facing = -1;
    S.verb = 'talk';
    S.ship = 0.34;
    S.moves = 2;
    say('Miso', 'Mrrp. (Translation: the beacon is dark, genius. Wrench on the bench, cloth in the stores. Begin.)');
    S.hover = HOTSPOTS.find((h) => h.id === 'cat');
    S.mouse = { x: 242, y: 282, inside: true };
  } else if (name === 'win') {
    Object.assign(f, { chartRead: true, gotWrench: true, cabinetOpen: true, gotCloth: true, gotMatches: true, valveOpen: true, lensClean: true, reservoirFull: true, lit: true, visitedLamp: true });
    S.inventory = ['key', 'oilcan', 'wrench', 'matches'];
    S.scene = 'lamp';
    S.wren.x = 520; S.wren.facing = 1;
    S.ship = 0.8;
    S.moves = 17;
    S.hints = 0;
    S.pets = 2;
    S.won = true;
    S.winAt = S.startAt + 214000;
    say('Narrator', 'The great lens wakes. A road of light unrolls across the black water, straight to the Petrel’s bow.');
    S.hover = null;
    S.frozenT = 11.42; // beam level, sweeping straight out to sea
    S.mouse = { x: 680, y: 196, inside: true };
  }
  if (S.dialogue.current) S.dialogue.chars = S.dialogue.current.text.length;
}
if (shotName) stageShot(shotName);

// ------------------------------------------------------------------ main loop
let last = performance.now();
let frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = S.frozenT !== null ? S.frozenT : now / 1000;

  // ship creeps toward the rocks as the chain progresses (and time passes)
  if (!S.flags.lit && !S.shot) {
    const elapsed = S.started ? (now - S.startAt) / 1000 : 0;
    S.ship = Math.min(0.9, 0.28 + stepsDone() * 0.075 + elapsed / 900);
  }

  // walking
  const w = S.wren;
  let vx = 0;
  if (keys.has('arrowleft') || keys.has('a')) vx -= 1;
  if (keys.has('arrowright') || keys.has('d')) vx += 1;
  if (vx !== 0) { w.targetX = null; w.pending = null; }
  if (w.targetX !== null) {
    const dx = w.targetX - w.x;
    if (Math.abs(dx) < 4) {
      w.x = w.targetX;
      w.targetX = null;
      if (w.pending) { const p = w.pending; w.pending = null; p(); }
    } else vx = Math.sign(dx);
  }
  w.walking = vx !== 0;
  if (w.walking) {
    const prevPhase = w.phase;
    w.x = Math.max(56, Math.min(1224, w.x + vx * 430 * dt));
    w.facing = vx;
    w.phase += dt * 11;
    if (Math.floor(prevPhase / Math.PI) !== Math.floor(w.phase / Math.PI)) sfx.step();
  }
  w.feetY = S.scene === 'cottage' ? 362 : 366;

  // typewriter
  const d = S.dialogue;
  if (d.current && d.chars < d.current.text.length) {
    const before = Math.floor(d.chars);
    d.chars = Math.min(d.current.text.length, d.chars + dt * 62);
    if (Math.floor(d.chars) !== before && Math.floor(d.chars) % 3 === 0) sfx.talk();
  }
  if (S.fade > 0) S.fade = Math.max(0, S.fade - dt * 2.4);

  // draw
  c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  if (S.scene === 'cottage') drawCottage(c, t, S);
  else drawLampRoom(c, t, S);
  drawHotspotMarkers(t);
  drawWren(c, w.x, w.feetY, w.facing, w.phase, w.walking, t);
  if (S.fade > 0) {
    c.fillStyle = `rgba(10,14,24,${S.fade * 0.85})`;
    c.fillRect(0, SCENE_TOP, W, SCENE_BOTTOM - SCENE_TOP);
  }
  drawTopBar(t);
  drawBottomBar(t);
  drawJournal();
  drawWinBanner(t);
  drawTitleCard(t);

  frames++;
  if (S.shot && frames >= 4) window.__shotReady = true;
}
requestAnimationFrame(frame);

// Hooks for the maker's screenshot and playthrough checks.
window.__tideglass = {
  get state() { return S; },
  objective,
  rating,
};
