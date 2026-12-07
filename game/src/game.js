// Tideglass — The Keeper's Last Light.
// A complete point-and-click adventure in four painted scenes: the keeper's
// cottage, the lamp room, the storm jetty, and the boathouse chart room.
// Storm tide is at midnight, the mail ship Petrel is feeling her way toward
// the rocks, and the beacon is dark: salt-fogged lens, bone-dry reservoir,
// rusty valve, frayed buoy rope. Wren the keeper (and Miso the cat,
// supervising) has one interlocking chain to solve:
//   brass key -> cabinet -> lens cloth
//   wrench    -> rusty valve -> fill the oil can -> fill the reservoir
//   radio     -> branching talk with Capt. Mara aboard the Petrel
//   boathouse -> tarred twine -> splice the buoy rope -> launch the buoy
//   jetty     -> fire the signal flare over the channel
//   cloth     -> polish the lens          matches -> light the lamp
// Around the chain: a tide clock whose phases track the night, four hidden
// keepsakes, achievements with toasts, a scene map with fast-travel to
// visited rooms, save/load (V/B or the top buttons), and keeper-grade
// ending variants. Mouse: click to walk and interact, click an item then a
// hotspot to use it there; dialogue choices are clickable buttons.
// Keyboard: arrows/A,D walk, Tab cycles hotspots, Enter interacts, L/U/T
// pick Look/Use/Talk, 1-7 pick items (or a dialogue choice while one is
// open), H hint, J journal, G map, V save, B load, M mute, R restart.

import { drawCottage, drawLampRoom, drawJetty, drawBoathouse, drawWren, drawPortrait, drawItemIcon, SCENE_TOP, SCENE_BOTTOM } from './art.js';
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
  flare: { name: 'Signal Flare', desc: 'A red signal flare from the jetty crate. One bright shout, in the language every sailor reads: here is the channel, steer for me.' },
  twine: { name: 'Tarred Twine', desc: 'Tarred twine from the boathouse shelf, stiff and pine-smelling. Grandad spliced every rope on this rock with it; tonight it saves the channel buoy.' },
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
      radioed: false, visitedJetty: false, buoyLaunched: false,
      gotFlare: false, signalled: false,
      visitedBoathouse: false, gotTwine: false, chartRoomRead: false,
    },
    keepsakes: [],        // ids of hidden keepsakes found (4 in all)
    achievements: [],     // ids of achievements unlocked
    toast: null,          // { title, sub, until } achievement banner
    mapOpen: false,
    choice: null,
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

// ------------------------------------------------- tide clock & achievements
// The tide clock's phase tracks the night: puzzle progress (and, slowly,
// real time) carries the hand from flood toward the red midnight mark.
const TIDE_PHASES = [
  { at: 0, name: 'FLOOD', label: 'Flood tide rising' },
  { at: 0.45, name: 'HIGH WATER', label: 'High water near' },
  { at: 0.78, name: 'STORM TIDE', label: 'Storm tide — midnight' },
];
function tideProgress() {
  if (S.flags.lit) return 1;
  const elapsed = S.started && !S.shot ? (performance.now() - S.startAt) / 1000 : 0;
  return Math.min(0.97, 0.3 + stepsDone() * 0.062 + elapsed / 2400);
}
function tidePhase() {
  const u = tideProgress();
  let phase = TIDE_PHASES[0];
  for (const ph of TIDE_PHASES) if (u >= ph.at) phase = ph;
  return { ...phase, u };
}

const ACHIEVEMENTS = [
  { id: 'tools', title: 'Tools of the Trade', sub: 'Wrench and lens cloth in hand', test: (f) => f.gotWrench && f.gotCloth },
  { id: 'radio', title: 'Voice in the Static', sub: 'Agreed the plan with Capt. Mara', test: (f) => f.radioed },
  { id: 'explorer', title: 'Four Rooms, One Storm', sub: 'Visited cottage, lamp room, jetty and boathouse', test: (f) => f.visitedLamp && f.visitedJetty && f.visitedBoathouse },
  { id: 'splice', title: 'Splice the Mainbrace', sub: 'Tarred twine fetched from the boathouse', test: (f) => f.gotTwine },
  { id: 'buoy', title: 'Mark the Channel', sub: 'Channel buoy launched and ringing', test: (f) => f.buoyLaunched },
  { id: 'flare', title: 'Red Over the Channel', sub: 'Signal flare fired — Mara has her fix', test: (f) => f.signalled },
  { id: 'catfriend', title: 'The Cat Approves', sub: 'Petted Miso three times in a crisis', test: () => S.pets >= 3 },
  { id: 'keepsakes2', title: 'Keepsake Hunter', sub: 'Found 2 of 4 hidden keepsakes', test: () => S.keepsakes.length >= 2 },
  { id: 'keepsakes4', title: 'Keeper of Small Things', sub: 'Found all 4 hidden keepsakes', test: () => S.keepsakes.length >= 4 },
  { id: 'beacon', title: 'The Beacon Is Lit', sub: 'The Petrel rides the light home', test: (f) => f.lit },
];
function unlockAchievement(a) {
  S.achievements.push(a.id);
  S.toast = { title: a.title, sub: a.sub, until: performance.now() + 4200 };
  sfx.chime();
}
function checkAchievements() {
  if (!S.started || S.shot) return;
  for (const a of ACHIEVEMENTS) {
    if (!S.achievements.includes(a.id) && a.test(S.flags)) unlockAchievement(a);
  }
}

// ------------------------------------------------------------ save and load
// One save slot in localStorage; the game still makes zero network requests.
const SAVE_KEY = 'tideglass-save-v3';
function saveGame() {
  try {
    const data = {
      scene: S.scene, inventory: S.inventory, flags: S.flags,
      keepsakes: S.keepsakes, achievements: S.achievements,
      moves: S.moves, hints: S.hints, pets: S.pets, ship: S.ship,
      wrenX: S.wren.x, facing: S.wren.facing, verb: S.verb,
      catChats: S.catChats, logReads: S.logReads,
      elapsedMs: S.started ? performance.now() - S.startAt : 0,
      won: S.won,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    S.toast = { title: 'Night Saved', sub: 'Progress kept in this browser — B or Load to return', until: performance.now() + 3200 };
    sfx.page();
    say('Wren', 'Journal marked, place kept. Even a keeper may pause — the storm, regrettably, may not.');
  } catch {
    sfx.denied();
    say('Wren', 'The journal will not take ink tonight (storage unavailable). We play on, unsaved and brave.');
  }
}
function loadGame() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { data = null; }
  if (!data || !data.flags) {
    sfx.denied();
    say('Wren', 'No saved night in the journal yet. Press V (or Save) and I will mark the page.');
    return;
  }
  const shot = S.shot;
  S = freshState();
  S.shot = shot;
  S.started = true;
  S.startAt = performance.now() - (data.elapsedMs || 0);
  S.scene = data.scene;
  S.inventory = data.inventory;
  Object.assign(S.flags, data.flags);
  S.keepsakes = data.keepsakes || [];
  S.achievements = data.achievements || [];
  S.moves = data.moves || 0;
  S.hints = data.hints || 0;
  S.pets = data.pets || 0;
  S.ship = data.ship ?? 0.3;
  S.wren.x = data.wrenX ?? 560;
  S.wren.facing = data.facing ?? 1;
  S.verb = data.verb || 'use';
  S.catChats = data.catChats || 0;
  S.logReads = data.logReads || 0;
  S.won = !!data.won;
  if (S.won) S.winAt = performance.now();
  S.fade = 1;
  sfx.page();
  say('Wren', 'Back to the marked page. Storm still raging, ship still coming, keeper still keeper. Onward.');
}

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

// Branching dialogue: a prompt with 2-3 clickable (or number-key) replies.
// Each option speaks its own lines, then may open a follow-up choice.
function openChoice(prompt, options) {
  S.choice = { prompt, options };
  sfx.page();
}
function pickChoice(i) {
  const ch = S.choice;
  if (!ch || !ch.options[i]) return;
  S.choice = null;
  S.moves++;
  sfx.click();
  ch.options[i].run();
}
function choiceRect(i, n) {
  return { x: 390, y: 386 - 44 - n * 40 + i * 40, w: 500, h: 34 };
}

// The wireless set: Capt. Mara Venn aboard the Petrel, through static.
function radioTalk() {
  const f = S.flags;
  sfx.radio();
  if (!f.radioed) {
    say('Capt. Mara', '—kssh— …any station, any station, this is mail ship Petrel. Our compass is spinning like a top and the rocks are —kssh— close. Over.');
    openChoice('Answer the Petrel — choose what Wren says:', [
      { label: '“Petrel, Petrel — Tideglass calling. Wren here. I read you.”', run: () => {
        f.radioed = true;
        say('Wren', 'Petrel, Petrel — Tideglass calling. Wren here, Mara. I read you through the static.');
        say('Capt. Mara', 'Wren! Thank the tide. Your light is dark, love, and the channel buoys have torn loose. I am steering by guess and wedding oranges.');
        say('Wren', 'Then hear my plan: I splice the spare buoy’s frayed rope with tarred twine from the boathouse, launch her off the jetty, fire a red flare over it so you can fix the channel, then light the great lens. Steer for the flare, then ride the beam.');
        say('Capt. Mara', 'Buoy, flare, beam. Copy that. We will hold her off the rocks as long as the sea lets us. Hurry, keeper. Over.');
      } },
      { label: '“Mara — how close are the rocks? Give it to me straight.”', run: () => {
        f.radioed = true;
        say('Wren', 'Mara — how close are the rocks? Give it to me straight, no sailor’s varnish.');
        say('Capt. Mara', 'Straight, then: close enough to hear them. Compass gone mad, channel buoys torn loose, and your beacon dark as a pocket.');
        say('Wren', 'Then we make a new channel mark. Splice the spare buoy’s rope with boathouse twine, launch her off the jetty, red flare over it, then the great lens. Steer for the flare, Mara.');
        say('Capt. Mara', 'Buoy, flare, beam — aye. Holding her off the teeth till your light walks the water. Over.');
      } },
      { label: '“Hold your course. You will have a light, I swear it.”', run: () => {
        f.radioed = true;
        say('Wren', 'Hold your course, Petrel. You will have a light — keeper’s oath, and Miso as witness.');
        say('Capt. Mara', 'A keeper’s oath and a cat. The two surest things on this coast. But Wren — the channel buoys are gone. A beam alone shows the rocks, not the road between them.');
        say('Wren', 'Then first the spare buoy — her rope is frayed, so boathouse twine, a splice, a launch — and a red flare over it, so you can fix the channel. Then the lens. Watch for red, then gold.');
        say('Capt. Mara', 'Red, then gold. Copy. We are watching, keeper. Over.');
      } },
    ]);
    return;
  }
  say('Capt. Mara', f.signalled
    ? '—kssh— Flare sighted, Wren! We have the channel fixed. Now give us the great light and we will ride it home. Over.'
    : '—kssh— Tideglass, Petrel. Still holding her off the rocks, still watching for red over the channel. Over.');
  openChoice('Reply to the Petrel:', [
    { label: '“Buoy, flare, beam — in that order. Stand by.”', run: () => {
      say('Wren', 'Buoy, flare, beam — in that order, Mara. Stand by and keep her bow to the sea.');
      say('Capt. Mara', 'Standing by. The oranges send their regards and ask you to hurry. Over.');
    } },
    { label: '“How are the wedding oranges holding up?”', run: () => {
      say('Wren', 'Serious question, Captain: how are the wedding oranges holding up?');
      say('Capt. Mara', 'Bruised, brave, and rolling about the hold like cannonballs. Save the ship, Wren, and the first orange is yours. Over.');
    } },
  ]);
}

// ----------------------------------------------------------------- objective
function stepsDone() {
  const f = S.flags;
  return [f.gotWrench, f.gotCloth, f.gotMatches, f.valveOpen, f.oilFull, f.lensClean, f.reservoirFull, f.gotTwine, f.buoyLaunched, f.signalled]
    .filter(Boolean).length;
}
function objective() {
  const f = S.flags;
  if (f.lit) return 'The Petrel is safe. Keeper’s work, done properly.';
  if (f.lensClean && f.reservoirFull && f.signalled) return 'Light the lamp — matches, Wren. Now.';
  if (f.lensClean && f.reservoirFull && !f.signalled) {
    if (!f.gotTwine && !f.buoyLaunched) return 'Lens ready — fetch boathouse twine, splice the buoy rope, launch, flare.';
    if (!f.buoyLaunched) return 'Lens ready — splice & launch the buoy, then the flare.';
    return 'Lens ready — but Mara needs the jetty flare first.';
  }
  if (f.reservoirFull && !f.lensClean) return 'Polish the salt-fog off the lens with the cloth.';
  if (f.lensClean && !f.reservoirFull) return f.oilFull ? 'Pour the oil into the reservoir.' : 'The lens is clean. Now the reservoir needs oil.';
  if (f.radioed && !f.gotTwine && !f.buoyLaunched && f.lensClean) return 'The buoy rope is frayed — tarred twine, in the boathouse off the jetty.';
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
  if (!f.radioed) return say('Wren', 'The wireless set under the harbour window — talk to Mara before I light anything. She knows what the channel needs.');
  if (!f.gotTwine && !f.buoyLaunched) return say('Wren', 'The buoy rope is frayed through — launching her as-is would lose her to the tide. Tarred twine, on the boathouse shelf: gallery door, down to the jetty, green annex door.');
  if (!f.buoyLaunched) return say('Wren', 'Out to the jetty: splice the buoy rope with the tarred twine (click the twine, then the buoy), heave her into the channel. Red flare after, beam last.');
  if (!f.gotFlare) return say('Wren', 'The flare crate on the jetty, by the signal post. One red shout, straight over the buoy.');
  if (!f.signalled) return say('Wren', 'Flare in hand, buoy riding the channel. Fire the flare from the signal post so Mara can fix her course.');
  return say('Wren', 'Clean lens, full reservoir, flare seen, matches in hand. Strike one and give the Petrel her road home.');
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

function launchBuoy() {
  const f = S.flags;
  if (f.buoyLaunched) return say('Wren', 'Riding true and ringing like it means it. The channel is marked; the flare is next.');
  if (!S.inventory.includes('twine')) {
    sfx.denied();
    return say('Wren', 'Look at that rope — frayed to a whisper. Launch her like this and the tide takes her before Mara even sees her. Tarred twine, boathouse shelf, green annex door. Splice first, heroics second.');
  }
  f.buoyLaunched = true;
  S.selected = null;
  S.inventory = S.inventory.filter((id) => id !== 'twine');
  sfx.squeak();
  setTimeout(() => { sfx.glug(); sfx.bell(); }, 500);
  say('Wren', 'Twine round the fray, splice pulled tight, rope round the bollard — heave! …There. Bell ringing, lamp blinking, right over the safe water. Now the flare, so Mara sees it.');
}

function fireFlare() {
  const f = S.flags;
  if (f.signalled) return say('Wren', 'One flare was the signal. A second would just be showing off for the gulls.');
  if (!f.buoyLaunched) { sfx.denied(); return say('Wren', 'Not yet — a flare over open water marks nothing. Splice and launch the channel buoy first, then fire over it.'); }
  f.signalled = true;
  S.selected = null;
  S.inventory = S.inventory.filter((id) => id !== 'flare');
  sfx.flare();
  setTimeout(() => { sfx.horn(); }, 900);
  say('Wren', 'Up you go — red over the channel, bright as a shout. See it, Mara. See it and steer.');
  say('Capt. Mara', '—kssh— FLARE SIGHTED, Tideglass! Channel fixed, bow coming round. Now the great light, Wren, and we ride it home. Over!');
  say('Wren', 'Copy that, Petrel. One beam, coming up. Hold her steady.');
}

function lightTheLamp() {
  const f = S.flags;
  if (!f.lensClean) { sfx.denied(); return say('Wren', 'Not yet — light through salt-fog is just a rumour. Polish the lens first.'); }
  if (!f.reservoirFull) { sfx.denied(); return say('Wren', 'The reservoir is bone dry. A match here would light nothing but my optimism.'); }
  if (!f.signalled) { sfx.denied(); return say('Wren', 'Wait — a beam shows Mara the rocks, not the road between them. Buoy launched, red flare over it, then this. Gallery door, out to the jetty.'); }
  f.lit = true;
  S.won = true;
  S.winAt = performance.now();
  S.selected = null;
  sfx.match();
  setTimeout(() => { sfx.chime(); sfx.horn(); }, 650);
  say('Wren', 'There she goes… come on, old girl. Shine.');
  say('Narrator', 'The great lens wakes. A road of light unrolls across the black water, straight to the Petrel’s bow.');
  say('Petrel', '— two long blasts of the horn, which in sailor means: seen you, thank you, coming home. —');
  say('Capt. Mara', '—kssh— Beam sighted, buoy abeam, channel clear. Tideglass, you beautiful stubborn keeper — the oranges are saved. Over and out.');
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
  { id: 'radio', scene: 'cottage', x: 848, y: 262, w: 158, h: 76, standX: 928, label: 'Wireless Set',
    look: () => say('Wren', S.flags.radioed
      ? 'The wireless, still warm, valves glowing amber. Mara’s voice lives in there now, between the static.'
      : 'Grandad’s wireless set, valves glowing. If the Petrel has anything to say tonight, she will say it through this box.'),
    talk: () => radioTalk(),
    use: () => radioTalk() },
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
        return say('Wren', f.signalled
          ? 'Clean glass, full reservoir, flare seen. Matches selected — click the lens once more and light her.'
          : 'Clean glass, full reservoir — but Mara still needs the buoy and red flare off the jetty first. Gallery door, keeper.');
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
  { id: 'gallery', scene: 'lamp', x: 1032, y: 62, w: 222, h: 276, standX: 1150, label: 'Gallery Door to Jetty',
    look: () => say('Wren', S.flags.lit
      ? 'Our beam, walking the water like it owns it. The rocks look almost apologetic.'
      : 'The gallery door, and beyond it the cliff steps down to the jetty. The whole storm is pressed against the glass, asking to be let in.'),
    talk: () => { sfx.meow(); say('Narrator', 'The gull on the sill regards you. “Squawk,” it says, in the tone of a harbourmaster. It is not wrong.'); },
    use: () => {
      goScene('jetty', 318, 1);
      if (!S.flags.visitedJetty) {
        S.flags.visitedJetty = true;
        say('Wren', 'The jetty. Rain like thrown gravel, the Petrel’s lights swinging out there — and the spare channel buoy, the flare crate and the signal post, all waiting their turn.');
      }
    } },

  // ------------------------------------------------------- the storm jetty
  { id: 'jetty-door', scene: 'jetty', x: 96, y: 196, w: 104, h: 146, standX: 252, label: 'Lighthouse Door',
    look: () => say('Wren', 'Home. Four generations of keepers have slammed this door against exactly this weather.'),
    use: () => goScene('lamp', 1146, -1) },
  { id: 'crate', scene: 'jetty', x: 372, y: 252, w: 128, h: 92, standX: 470, label: 'Flare Crate',
    look: () => say('Wren', S.flags.gotFlare
      ? 'The rest of the flares are damp through. One good red shout was all the crate had left in it.'
      : 'The signal crate, stencilled FLARE — KEEP DRY, which in this weather is optimism in paint. One dry flare left, by the feel of it.'),
    use: () => {
      if (!S.flags.gotFlare) {
        S.flags.gotFlare = true;
        takeItem('flare', 'One signal flare, dry as a sermon. Buoy first, then this over the channel, then the beam. Mara is watching for red.');
      } else say('Wren', 'Damp flares and a label that says KEEP DRY. The crate has done its one brave thing tonight.');
    } },
  { id: 'buoy', scene: 'jetty', x: 536, y: 216, w: 168, h: 128, standX: 622, label: 'Rope & Channel Buoy',
    look: () => say('Wren', S.flags.buoyLaunched
      ? 'There she rides, bell clanging, lamp blinking over the safe water. The channel has a mark again.'
      : 'The spare channel buoy: orange, bell-topped, and heavy as a church. But her rope is frayed to a whisper — she needs a splice of tarred twine before she can ride the channel.'),
    use: () => {
      const f = S.flags;
      if (f.buoyLaunched) return say('Wren', 'Riding true and ringing like it means it. The channel is marked; the flare is next.');
      if (S.inventory.includes('twine')) {
        S.selected = 'twine';
        return say('Wren', 'Twine in hand. Click the buoy once more and splice that rope like Grandad taught me.');
      }
      launchBuoy();
    },
    useItem: { twine: () => launchBuoy() } },
  { id: 'signal', scene: 'jetty', x: 742, y: 128, w: 104, h: 216, standX: 792, label: 'Signal Post',
    look: () => say('Wren', S.flags.signalled
      ? 'The signal post, flare-smoke still curling off it. Red over the channel — Mara has her fix.'
      : 'The old signal post at the jetty’s end: lantern, flag halyard, and the best view of the channel a keeper could ask for.'),
    talk: () => say('Wren', '“Ready when you are.” The post says nothing. Posts are like that; it is why we trust them.'),
    use: () => {
      const f = S.flags;
      if (f.signalled) return say('Wren', 'Signal sent and seen. The rest of the night belongs to the great lens.');
      if (!f.buoyLaunched) { sfx.denied(); return say('Wren', 'A flare here marks nothing until the buoy is riding the channel. Splice her rope with boathouse twine and launch her first — just behind me.'); }
      if (!f.gotFlare) { sfx.denied(); return say('Wren', 'Empty hands, empty sky. The flare crate by the lighthouse path has one dry flare left.'); }
      S.selected = 'flare';
      say('Wren', 'Flare selected. Click the signal post once more and send Mara her red shout.');
    },
    useItem: { flare: () => fireFlare() } },
  { id: 'petrel', scene: 'jetty', x: 884, y: 104, w: 360, h: 168, standX: 900, label: 'The Mail Ship Petrel',
    look: () => say('Wren', S.flags.lit
      ? 'There she goes, riding our light straight past the rocks, horn still warm. Wedding oranges: saved.'
      : S.flags.signalled
        ? 'Her bow is coming round toward the buoy, portholes swinging. She has the channel. Now she needs the beam.'
        : 'The Petrel, pitching hard, bow swinging toward the rocks, portholes lit like a row of held breaths. She is closer than I would like. Much closer.'),
    talk: () => {
      sfx.horn();
      say('Wren', 'PETREL! TIDEGLASS! WATCH FOR RED OVER THE CHANNEL!');
      say('Petrel', '— one short blast, lost in the wind. Whether she heard, the sea is not saying. The wireless would carry better. —');
    },
    use: function () { this.look(); },
    useItem: { flare: () => fireFlare() } },
  { id: 'gulls', scene: 'jetty', x: 250, y: 74, w: 300, h: 110, standX: 360, label: 'Storm Gulls',
    look: () => say('Wren', 'The gulls are riding the gale like it owes them money. Even the storm is somebody’s playground.'),
    talk: () => { sfx.meow(); say('Narrator', '“Squawk,” say the gulls, in chorus, in the tone of harbourmasters everywhere. It is not wrong.'); },
    use: function () { this.look(); } },
  { id: 'boathouse-door', scene: 'jetty', x: 232, y: 246, w: 78, h: 102, standX: 330, label: 'Boathouse Door',
    look: () => say('Wren', 'The boathouse annex: chart room, hanging rowboat, tide clock, and shelves of everything a keeper might need at midnight. Including, I pray, tarred twine.'),
    use: () => {
      goScene('boathouse', 220, 1);
      if (!S.flags.visitedBoathouse) {
        S.flags.visitedBoathouse = true;
        say('Wren', 'The boathouse. Chart table, tide clock, the good rowboat asleep in her slings — and there, on the stores shelf, the tarred twine. Splice the buoy rope and Mara gets her road.');
      }
    } },

  // ------------------------------------------------- the boathouse chart room
  { id: 'boat-door', scene: 'boathouse', x: 52, y: 112, w: 122, h: 236, standX: 216, label: 'Door to Jetty',
    look: () => say('Wren', 'Back out to the jetty, the buoy and the whole shouting storm.'),
    use: () => goScene('jetty', 330, 1) },
  { id: 'boat-window', scene: 'boathouse', x: 210, y: 78, w: 220, h: 182, standX: 320, label: 'Harbour Window',
    look: () => say('Wren', S.flags.lit
      ? 'Through the glass: the Petrel, riding our light straight past the rocks. Wedding oranges: saved.'
      : 'Black water, white teeth of rock, and the Petrel’s portholes swinging closer. The tide clock and I agree: hurry.'),
    use: function () { this.look(); } },
  { id: 'rowboat', scene: 'boathouse', x: 440, y: 108, w: 330, h: 150, standX: 604, label: 'Rowboat “Miso”',
    look: () => say('Wren', 'The Miso, tender to the light, asleep in her slings. Named by the cat, obviously. She has never once got her paws wet in her.'),
    talk: () => say('Wren', '“Not tonight, old girl. Tonight we save the ship from dry land, like sensible people.” She creaks, approving.'),
    use: () => say('Wren', 'Launching the rowboat into a storm tide to row at a mail ship? Even Miso thinks that is showing off. Buoy, flare, beam — from the jetty.') },
  { id: 'tide-clock', scene: 'boathouse', x: 830, y: 58, w: 146, h: 160, standX: 902, label: 'Tide Clock',
    look: () => {
      const ph = tidePhase();
      say('Wren', `The tide clock: ${ph.label.toLowerCase()}, hand creeping for the red midnight mark. Flood, high, ebb, low — and tonight, storm tide, highest of the year. The rocks will be wearing the sea like a hat.`);
    },
    use: function () { this.look(); } },
  { id: 'chart-table', scene: 'boathouse', x: 778, y: 212, w: 248, h: 132, standX: 902, label: 'Chart Table',
    look: () => {
      if (!S.flags.chartRoomRead) {
        S.flags.chartRoomRead = true;
        sfx.page();
        say('Wren', 'The channel chart, Grandad’s red dashed road between the rocks. Buoy mark here, Petrel there, and his pencil in the margin: “twine before tide, Wren.” Noted, Grandad. Noted.');
      } else say('Wren', 'Red dashed road, buoy mark, rocks either side. Buoy, flare, beam — the chart and Mara agree.');
    },
    use: function () { this.look(); } },
  { id: 'twine-shelf', scene: 'boathouse', x: 1036, y: 92, w: 222, h: 204, standX: 1120, label: 'Keeper’s Stores Shelf',
    look: () => say('Wren', S.flags.gotTwine
      ? 'Jars, logbooks, spare wicks and lamp oil tins. The twine shelf stands empty and honourable.'
      : 'Jars of screws, four generations of logbooks, spare wicks — and a fat spool of tarred twine, labelled in Grandad’s hand. Exactly what a frayed buoy rope dreams of.'),
    use: () => {
      if (!S.flags.gotTwine) {
        S.flags.gotTwine = true;
        takeItem('twine', 'Tarred twine. Stiff, pine-smelling, strong enough to splice the buoy rope and half the jetty besides. Out we go.');
      } else say('Wren', 'Nothing else here the night requires. The tea tin is labelled “EMERGENCY”, which feels optimistic.');
    } },
  { id: 'rope-coil', scene: 'boathouse', x: 322, y: 282, w: 120, h: 66, standX: 392, label: 'Barrels & Rope Coil',
    look: () => say('Wren', 'Salt pork barrels (empty since 1962, kept for morale) and a coil of good rope. The buoy wants twine for the splice, though — rope is too proud for the job.'),
    use: () => say('Wren', 'Good rope, wrong job. The fray wants tarred twine worked into it, strand by strand. Shelf, keeper.') },

  // ------------------------------------------------------- hidden keepsakes
  // Small glinting things, one per scene; collecting them is optional,
  // scored, and tracked in the journal. They sit last so their small
  // hotspots win clicks over the larger furniture behind them.
  { id: 'keep-shell', scene: 'cottage', x: 126, y: 98, w: 44, h: 34, standX: 228, label: 'Something Glinting', keepsake: 'shell',
    look: () => collectKeepsake('shell', 'A cowrie shell on the mantel, brought home by Grandad from a wreck he would never talk about. Pocket it, for luck.'),
    use: () => collectKeepsake('shell', 'A cowrie shell on the mantel, brought home by Grandad from a wreck he would never talk about. Pocket it, for luck.') },
  { id: 'keep-prism', scene: 'lamp', x: 966, y: 206, w: 44, h: 40, standX: 1006, label: 'Something Glinting', keepsake: 'prism',
    look: () => collectKeepsake('prism', 'A chipped prism shard by the stool, throwing a tiny rainbow even in this gloom. The lens will not miss it. Probably.'),
    use: () => collectKeepsake('prism', 'A chipped prism shard by the stool, throwing a tiny rainbow even in this gloom. The lens will not miss it. Probably.') },
  { id: 'keep-feather', scene: 'jetty', x: 498, y: 326, w: 48, h: 36, standX: 540, label: 'Something Glinting', keepsake: 'feather',
    look: () => collectKeepsake('feather', 'A white gull feather caught between the pier planks, dry against all odds. The harbourmasters leave tribute.'),
    use: () => collectKeepsake('feather', 'A white gull feather caught between the pier planks, dry against all odds. The harbourmasters leave tribute.') },
  { id: 'keep-compass', scene: 'boathouse', x: 908, y: 238, w: 46, h: 46, standX: 902, label: 'Something Glinting', keepsake: 'compass',
    look: () => collectKeepsake('compass', 'Grandad’s brass pocket compass on the chart table, needle steady as a held breath. Mara’s is spinning; this one never has. Pocket it.'),
    use: () => collectKeepsake('compass', 'Grandad’s brass pocket compass on the chart table, needle steady as a held breath. Mara’s is spinning; this one never has. Pocket it.') },
];

const KEEPSAKE_NAMES = {
  shell: 'Cowrie Shell', prism: 'Prism Shard',
  feather: 'Gull Feather', compass: 'Brass Compass',
};
function collectKeepsake(id, line) {
  if (S.keepsakes.includes(id)) return say('Wren', 'Already pocketed, safe and sound.');
  S.keepsakes.push(id);
  sfx.pickup();
  say('Wren', `${line} Keepsake ${S.keepsakes.length} of 4: ${KEEPSAKE_NAMES[id]}.`);
}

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
  { id: 'hint', label: 'Hint', x: 922, y: 5, w: 50, h: 24 },
  { id: 'journal', label: 'Journal', x: 977, y: 5, w: 68, h: 24 },
  { id: 'map', label: 'Map', x: 1050, y: 5, w: 46, h: 24 },
  { id: 'save', label: 'Save', x: 1101, y: 5, w: 50, h: 24 },
  { id: 'load', label: 'Load', x: 1156, y: 5, w: 50, h: 24 },
  { id: 'sound', label: 'Sound', x: 1211, y: 5, w: 56, h: 24 },
];
const SLOT = 58, SLOT_GAP = 6, SLOTS = 7;
function slotRect(i) { return { x: 1280 - 14 - SLOTS * SLOT - (SLOTS - 1) * SLOT_GAP + i * (SLOT + SLOT_GAP), y: 402, w: SLOT, h: 66 }; }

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
  c.fillText(obj, 545, 22, 540);
  // storm clock
  const elapsed = S.started && !S.shot ? (performance.now() - S.startAt) / 1000 : 0;
  const mins = 11 * 60 + 47 + Math.floor(elapsed / 6);
  const hh = Math.floor(mins / 60) % 12 || 12;
  const mm = String(mins % 60).padStart(2, '0');
  c.textAlign = 'right';
  const tide = tidePhase();
  c.fillStyle = tide.name === 'STORM TIDE' ? '#ff9a7a' : '#c8d6e4';
  c.font = '700 12.5px Georgia, serif';
  c.fillText(`${hh}:${mm} PM · ${tide.name} ▲`, 914, 22);
  for (const b of topButtons) {
    const active = (b.id === 'journal' && S.journalOpen) || (b.id === 'map' && S.mapOpen) || (b.id === 'sound' && !isMuted());
    panel(b.x, b.y, b.w, b.h, 6);
    c.fillStyle = active ? '#37506b' : '#26334a';
    c.fill();
    c.strokeStyle = 'rgba(201,162,77,0.55)';
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = '#e8eef5';
    c.font = '600 11.5px Georgia, serif';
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
    const lines = wrapText(shown, 668, '15.5px Georgia, serif').slice(0, 2);
    c.fillStyle = '#eef2f7';
    c.font = '15.5px Georgia, serif';
    lines.forEach((line, i) => c.fillText(line, 100, 430 + i * 18));
    if (d.chars >= d.current.text.length) {
      c.fillStyle = `rgba(242,212,146,${0.55 + 0.45 * Math.sin(t * 4)})`;
      c.font = '700 13px Georgia, serif';
      c.fillText(d.queue.length ? '▸ more' : '▸', 764, 468);
    }
  } else {
    drawPortrait(c, 'Wren', 16, 396, 72);
    c.textAlign = 'left';
    c.fillStyle = '#8fa5ba';
    c.font = 'italic 15px Georgia, serif';
    c.fillText('Click a hotspot to walk there. Click an item, then a hotspot, to use it.', 100, 422);
    c.fillText('Tab cycles hotspots · Enter interacts · H hint · J journal · G map · V save · B load.', 100, 442);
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
  for (let i = 0; i < SLOTS; i++) {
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
      drawItemIcon(c, id, r.x + r.w / 2, r.y + 27, 0.92, S.flags.oilFull);
      c.fillStyle = '#e8eef5';
      c.font = '600 9.5px Georgia, serif';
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
    ['Radio the Petrel — agree the plan with Mara', f.radioed],
    ['Fetch tarred twine from the boathouse shelf', f.gotTwine || f.buoyLaunched],
    ['Splice the buoy rope and launch her off the jetty', f.buoyLaunched],
    ['Fire the signal flare over the channel', f.signalled],
    ['Light the lamp before midnight tide', f.lit],
  ];
  panel(390, 40, 500, 342, 14);
  c.fillStyle = 'rgba(233,223,198,0.97)';
  c.fill();
  c.strokeStyle = '#8a6544';
  c.lineWidth = 2.4;
  c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#37506b';
  c.font = '700 20px Georgia, serif';
  c.fillText('Keeper’s Journal — Tonight', 640, 68);
  c.font = 'italic 13px Georgia, serif';
  c.fillStyle = '#6b5a40';
  c.fillText('Storm tide at midnight. The Petrel is coming home. Mind the light.', 640, 88);
  c.textAlign = 'left';
  rows.forEach(([label, done], i) => {
    const y = 108 + i * 18.5;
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
  const keepNames = S.keepsakes.map((id) => KEEPSAKE_NAMES[id]).join(' · ') || 'none yet — look for glints';
  c.fillText(`Keepsakes ${S.keepsakes.length}/4: ${keepNames}`, 640, 348, 470);
  c.fillText(`Achievements ${S.achievements.length}/${ACHIEVEMENTS.length} · Tide: ${tidePhase().label} · J to close. Miso has read this. Twice.`, 640, 366, 470);
}

// Scene map with fast-travel: visited rooms are clickable nodes.
const MAP_NODES = [
  { scene: 'cottage', label: 'Keeper’s Cottage', x: 500, y: 186, visited: () => true, arriveX: 560 },
  { scene: 'lamp', label: 'Lamp Room', x: 640, y: 130, visited: () => S.flags.visitedLamp, arriveX: 680 },
  { scene: 'jetty', label: 'Storm Jetty', x: 786, y: 186, visited: () => S.flags.visitedJetty, arriveX: 620 },
  { scene: 'boathouse', label: 'Boathouse Chart Room', x: 786, y: 284, visited: () => S.flags.visitedBoathouse, arriveX: 604 },
];
function drawMap() {
  if (!S.mapOpen) return;
  panel(370, 44, 540, 330, 14);
  c.fillStyle = 'rgba(233,223,198,0.97)';
  c.fill();
  c.strokeStyle = '#8a6544';
  c.lineWidth = 2.4;
  c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#37506b';
  c.font = '700 20px Georgia, serif';
  c.fillText('Tideglass Rock — Keeper’s Map', 640, 76);
  c.font = 'italic 13px Georgia, serif';
  c.fillStyle = '#6b5a40';
  c.fillText(`Click a visited room to hurry there. Tide: ${tidePhase().label.toLowerCase()}.`, 640, 97);
  // paths between the rooms
  c.strokeStyle = 'rgba(138,101,68,0.75)';
  c.lineWidth = 3;
  c.setLineDash([7, 6]);
  c.beginPath();
  c.moveTo(500, 186); c.lineTo(640, 130); c.lineTo(786, 186); c.lineTo(786, 284);
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle = 'rgba(55,80,107,0.5)';
  c.lineWidth = 2.4;
  c.beginPath();
  for (let row = 0; row < 3; row++) {
    const wy = 330 + row * 11;
    c.moveTo(410, wy);
    for (let px = 410; px <= 870; px += 12) c.lineTo(px, wy + Math.sin(px * 0.05 + row * 2) * 3);
  }
  c.stroke();
  c.fillStyle = '#37506b';
  c.font = 'italic 12px Georgia, serif';
  c.fillText('~ the channel: buoy, flare, beam ~', 560, 364);
  for (const n of MAP_NODES) {
    const here = S.scene === n.scene;
    const seen = n.visited();
    const hot = seen && Math.hypot(S.mouse.x - n.x, S.mouse.y - n.y) < 44;
    c.beginPath(); c.arc(n.x, n.y, here ? 30 : 26, 0, Math.PI * 2);
    c.fillStyle = here ? '#b03a30' : seen ? (hot ? '#e79a26' : '#37506b') : '#9a8a6a';
    c.fill();
    c.strokeStyle = '#e9dfc6';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#f4ecdc';
    c.font = '700 15px Georgia, serif';
    c.fillText(seen ? '◆' : '?', n.x, n.y + 5);
    c.fillStyle = '#33404f';
    c.font = '700 13.5px Georgia, serif';
    c.fillText(seen ? n.label : 'Unvisited', n.x, n.y + 48, 170);
    if (here) {
      c.fillStyle = '#b03a30';
      c.font = 'italic 12px Georgia, serif';
      c.fillText('you are here', n.x, n.y + 64);
    }
  }
  c.fillStyle = '#6b5a40';
  c.font = 'italic 12.5px Georgia, serif';
  c.fillText('G / Esc closes the map.', 560, 316);
}

function drawToast() {
  const toast = S.toast;
  if (!toast) return;
  if (!S.shot && performance.now() > toast.until) { S.toast = null; return; }
  panel(16, 44, 336, 60, 11);
  c.fillStyle = 'rgba(20,28,44,0.94)';
  c.fill();
  c.strokeStyle = '#ffd98a';
  c.lineWidth = 1.8;
  c.stroke();
  c.textAlign = 'left';
  c.fillStyle = '#ffd98a';
  c.font = '700 11px Georgia, serif';
  c.fillText('★ ACHIEVEMENT', 32, 61);
  c.fillStyle = '#f4ecdc';
  c.font = '700 15.5px Georgia, serif';
  c.fillText(toast.title, 32, 79, 306);
  c.fillStyle = '#9fb4c8';
  c.font = 'italic 11.5px Georgia, serif';
  c.fillText(toast.sub, 32, 95, 306);
}

// Glints over uncollected keepsakes in the current scene.
function drawKeepsakeGlints(t) {
  for (const h of sceneHotspots()) {
    if (!h.keepsake || S.keepsakes.includes(h.keepsake)) continue;
    const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
    const a = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.4 + cx * 0.02));
    c.save();
    c.globalAlpha = a;
    c.strokeStyle = '#ffe9b0';
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    const r = 8 + Math.sin(t * 2.4 + cx * 0.02) * 2.4;
    c.beginPath();
    c.moveTo(cx - r, cy); c.lineTo(cx + r, cy);
    c.moveTo(cx, cy - r); c.lineTo(cx, cy + r);
    c.stroke();
    c.fillStyle = '#fff3cf';
    c.beginPath(); c.arc(cx, cy, 2.6, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

function drawChoices(t) {
  const ch = S.choice;
  if (!ch) return;
  const n = ch.options.length;
  const top = 386 - 44 - n * 40;
  panel(374, top - 34, 532, n * 40 + 44, 14);
  c.fillStyle = 'rgba(18,25,40,0.94)';
  c.fill();
  c.strokeStyle = '#c9a24d';
  c.lineWidth = 2;
  c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#f2d492';
  c.font = '700 14px Georgia, serif';
  c.fillText(ch.prompt, 640, top - 12);
  ch.options.forEach((opt, i) => {
    const r = choiceRect(i, n);
    const hot = inRect(S.mouse, r);
    panel(r.x, r.y, r.w, r.h, 9);
    c.fillStyle = hot ? '#b03a30' : '#26334a';
    c.fill();
    c.strokeStyle = hot ? '#ffd98a' : 'rgba(201,162,77,0.55)';
    c.lineWidth = hot ? 2.2 : 1.2;
    c.stroke();
    c.fillStyle = '#f4ecdc';
    c.font = '600 13.5px Georgia, serif';
    c.fillText(`${i + 1}. ${opt.label}`, 640, r.y + 22, r.w - 24);
  });
  void t;
}

function rating() {
  const secs = S.shot ? 214 : Math.max(1, (S.winAt - S.startAt) / 1000);
  const score = 1000 - Math.floor(secs) - S.hints * 60 - Math.max(0, S.moves - 20) * 8 + S.pets * 15 + S.keepsakes.length * 25;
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
  c.fillText(`${stars}  Keeper grade ${r.grade} · ${r.score} pts · ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · ${S.moves} moves · ${S.hints} hints · ${S.pets} cat pets · ${S.keepsakes.length}/4 keepsakes`, 640, 97, 540);
  const ending = r.grade === 'S'
    ? 'Ending: Keeper of the First Order — Grandad’s logbook gets a new best page.'
    : r.grade === 'A'
      ? 'Ending: The Steady Hand — Mara toasts you with the first wedding orange.'
      : r.grade === 'B'
        ? 'Ending: By the Skin of the Tide — cocoa earned, knees forgiven.'
        : 'Ending: Alive and Lit — the sea keeps the score, and tonight you won.';
  c.fillStyle = '#9fb4c8';
  c.font = 'italic 13px Georgia, serif';
  c.fillText(`${ending} Press R to keep the night again${Math.sin(t * 3) > 0 ? '…' : '.'}`, 640, 119, 540);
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
  const lines = wrapText('Storm tide at midnight. The mail ship Petrel is feeling her way toward the rocks, and the beacon is dark. Four rooms, one frayed rope, four hidden keepsakes. You are Wren, keeper of the light. Miso the cat supervises.', 540, '15.5px Georgia, serif');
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
  say('Wren', '11:47. Storm tide at midnight, the Petrel due with the mail — and my beacon dark as a pocket. Right, Miso. Tools, oil, cloth, wireless, jetty, fire. In that order.');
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
      else if (b.id === 'journal') { S.journalOpen = !S.journalOpen; S.mapOpen = false; sfx.page(); }
      else if (b.id === 'map') { S.mapOpen = !S.mapOpen; S.journalOpen = false; sfx.page(); }
      else if (b.id === 'save') saveGame();
      else if (b.id === 'load') loadGame();
      else { toggleMute(); sfx.click(); }
      return;
    }
  }
  if (S.choice) {
    const n = S.choice.options.length;
    for (let i = 0; i < n; i++) if (inRect(p, choiceRect(i, n))) { pickChoice(i); return; }
    if (p.y > SCENE_TOP && p.y < SCENE_BOTTOM) { advanceDialogue(); return; }
  }
  if (S.mapOpen && p.y > SCENE_TOP && p.y < SCENE_BOTTOM) {
    for (const n of MAP_NODES) {
      if (n.visited() && Math.hypot(p.x - n.x, p.y - n.y) < 46) {
        S.mapOpen = false;
        if (n.scene !== S.scene) {
          goScene(n.scene, n.arriveX, 1);
          S.moves++;
          say('Wren', `Hurry, keeper — ${n.label.toLowerCase()}, by the short way. The storm does not wait, and neither do I.`);
        }
        return;
      }
    }
    S.mapOpen = false;
    return;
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
  else if (k === 'j') { S.journalOpen = !S.journalOpen; S.mapOpen = false; sfx.page(); }
  else if (k === 'g') { S.mapOpen = !S.mapOpen; S.journalOpen = false; sfx.page(); }
  else if (k === 'v') saveGame();
  else if (k === 'b') loadGame();
  else if (k === 'm') toggleMute();
  else if (k === 'escape') { S.selected = null; S.journalOpen = false; S.mapOpen = false; }
  else if (k === 'r') restart();
  else if (/^[1-7]$/.test(k)) {
    if (S.choice) pickChoice(Number(k) - 1);
    else {
      const id = S.inventory[Number(k) - 1];
      if (id) { S.selected = S.selected === id ? null : id; sfx.click(); }
    }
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
    // The boathouse chart room, densest scene: hanging rowboat, tide clock,
    // chart table, stores shelf; twine just taken, full inventory, an
    // achievement toast, Mara's plan in the dialogue, objective up top.
    Object.assign(f, { chartRead: true, gotWrench: true, cabinetOpen: true, gotCloth: true, gotMatches: true, valveOpen: true, oilFull: true, lensClean: true, reservoirFull: true, radioed: true, visitedLamp: true, visitedJetty: true, visitedBoathouse: true, gotTwine: true, chartRoomRead: true, gotFlare: true });
    S.inventory = ['key', 'oilcan', 'wrench', 'cloth', 'matches', 'flare', 'twine'];
    S.scene = 'boathouse';
    S.wren.x = 700; S.wren.facing = 1;
    S.selected = null;
    S.ship = 0.66;
    S.moves = 19;
    S.keepsakes = ['shell', 'compass'];
    S.achievements = ['tools', 'radio', 'explorer', 'keepsakes2'];
    S.toast = { title: 'Splice the Mainbrace', sub: 'Tarred twine fetched from the boathouse', until: Infinity };
    S.frozenT = 12.4;
    say('Wren', 'Tarred twine, channel chart, tide clock creeping to storm tide. Splice the buoy rope, launch her, fire red over the channel — then the great lens. Hold on, Mara.');
    S.hover = HOTSPOTS.find((h) => h.id === 'chart-table');
    S.mouse = { x: 902, y: 252, inside: true };
  } else if (name === 'lamp') {
    Object.assign(f, { chartRead: true, gotWrench: true, cabinetOpen: true, gotCloth: true, gotMatches: true, valveOpen: true, oilFull: true, lensClean: true, radioed: true, visitedLamp: true, visitedJetty: true, visitedBoathouse: true, gotTwine: true, buoyLaunched: true, gotFlare: true, signalled: true });
    S.inventory = ['key', 'oilcan', 'wrench', 'cloth', 'matches'];
    S.scene = 'lamp';
    S.wren.x = 738; S.wren.facing = 1;
    S.selected = 'oilcan';
    S.ship = 0.68;
    S.moves = 17;
    S.keepsakes = ['shell', 'prism'];
    S.achievements = ['tools', 'radio', 'explorer', 'splice', 'buoy', 'flare'];
    say('Wren', 'Lens polished to a mirror, flare seen over the channel. One reservoir of oil between the Petrel and the rocks — pour steady, keeper.');
    S.hover = HOTSPOTS.find((h) => h.id === 'reservoir');
    S.mouse = { x: 878, y: 238, inside: true };
  } else if (name === 'cat') {
    // Cottage: branching wireless talk with the Petrel, Miso supervising.
    Object.assign(f, { chartRead: true, gotWrench: true, cabinetOpen: true, gotCloth: true });
    S.inventory = ['key', 'oilcan', 'wrench', 'cloth'];
    S.scene = 'cottage';
    S.wren.x = 928; S.wren.facing = -1;
    S.verb = 'talk';
    S.ship = 0.44;
    S.moves = 7;
    S.keepsakes = ['shell'];
    radioTalk();
    S.hover = HOTSPOTS.find((h) => h.id === 'radio');
    S.mouse = { x: 640, y: 279, inside: true };
  } else if (name === 'win') {
    Object.assign(f, { chartRead: true, gotWrench: true, cabinetOpen: true, gotCloth: true, gotMatches: true, valveOpen: true, lensClean: true, reservoirFull: true, lit: true, radioed: true, visitedLamp: true, visitedJetty: true, visitedBoathouse: true, gotTwine: true, buoyLaunched: true, gotFlare: true, signalled: true });
    S.inventory = ['key', 'oilcan', 'wrench', 'cloth', 'matches'];
    S.scene = 'lamp';
    S.wren.x = 520; S.wren.facing = 1;
    S.ship = 0.8;
    S.moves = 25;
    S.hints = 0;
    S.pets = 3;
    S.keepsakes = ['shell', 'prism', 'feather', 'compass'];
    S.achievements = ACHIEVEMENTS.map((a) => a.id);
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
    if (Math.abs(dx) <= Math.max(4, 430 * dt)) {
      // arrive exactly: never overshoot and oscillate around the stand point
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
  w.feetY = S.scene === 'cottage' ? 362 : S.scene === 'jetty' ? 370 : S.scene === 'boathouse' ? 368 : 366;
  checkAchievements();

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
  else if (S.scene === 'jetty') drawJetty(c, t, S);
  else if (S.scene === 'boathouse') drawBoathouse(c, t, S);
  else drawLampRoom(c, t, S);
  drawKeepsakeGlints(t);
  drawHotspotMarkers(t);
  drawWren(c, w.x, w.feetY, w.facing, w.phase, w.walking, t);
  if (S.fade > 0) {
    c.fillStyle = `rgba(10,14,24,${S.fade * 0.85})`;
    c.fillRect(0, SCENE_TOP, W, SCENE_BOTTOM - SCENE_TOP);
  }
  drawTopBar(t);
  drawBottomBar(t);
  drawJournal();
  drawMap();
  drawToast();
  drawChoices(t);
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
