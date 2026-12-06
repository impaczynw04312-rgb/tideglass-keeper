// Tideglass art: both rooms are painted fresh every frame on canvas — layered
// gradients, seeded brush strokes and animated weather, fire and sea. No image
// files; the whole look is code, deterministic per frame so nothing flickers.

export const SCENE_TOP = 34;
export const SCENE_BOTTOM = 386;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

function glow(c, x, y, r, color, alpha) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save();
  c.globalAlpha = alpha;
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

// Short translucent strokes over a rect: the "painted" grain of walls and wood.
function brush(c, x, y, w, h, seed, colors, n = 46, len = 26) {
  const r = rng(seed);
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    c.strokeStyle = colors[Math.floor(r() * colors.length)];
    c.globalAlpha = 0.05 + r() * 0.1;
    c.lineWidth = 2 + r() * 5;
    const sx = x + r() * w, sy = y + r() * h, a = (r() - 0.5) * 0.7;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + Math.cos(a) * len * (0.5 + r()), sy + Math.sin(a) * len * 0.4);
    c.stroke();
  }
  c.restore();
  c.globalAlpha = 1;
}

function ellipse(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
}

function poly(c, pts, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}

// ---------------------------------------------------------------- the sea view
// Drawn inside a window rect: storm sky, moon, waves, rocks and the mail ship
// Petrel, which creeps closer to the rocks as the night (and the puzzle) goes on.
function seaView(c, x, y, w, h, t, ship, lit, seed) {
  c.save();
  rr(c, x, y, w, h, 14); c.clip();
  c.fillStyle = grad(c, x, y, x, y + h, [[0, '#1d2b4a'], [0.45, '#2c4266'], [0.62, '#3a5a7d'], [1, '#16283f']]);
  c.fillRect(x, y, w, h);
  // moon behind scudding cloud
  glow(c, x + w * 0.78, y + h * 0.2, 46, 'rgba(220,232,255,0.85)', 0.5);
  ellipse(c, x + w * 0.78, y + h * 0.2, 15, 15, '#e8eef7');
  ellipse(c, x + w * 0.74, y + h * 0.17, 12, 12, 'rgba(190,205,228,0.55)');
  const r = rng(seed);
  c.fillStyle = 'rgba(16,24,42,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = x + ((r() * w + t * (6 + i * 2)) % (w + 90)) - 45;
    const cy = y + 8 + r() * h * 0.3;
    ellipse(c, cx, cy, 34 + r() * 30, 9 + r() * 6, 'rgba(16,24,42,0.75)');
    ellipse(c, cx + 22, cy + 4, 26, 7, 'rgba(22,32,54,0.7)');
  }
  // distant headland
  poly(c, [[x, y + h * 0.58], [x + w * 0.3, y + h * 0.5], [x + w * 0.44, y + h * 0.62], [x, y + h * 0.66]], '#22344f');
  // sea
  c.fillStyle = grad(c, x, y + h * 0.6, x, y + h, [[0, '#2e5878'], [1, '#122740']]);
  c.fillRect(x, y + h * 0.6, w, h * 0.4);
  c.strokeStyle = 'rgba(205,228,245,0.5)';
  c.lineCap = 'round';
  for (let row = 0; row < 5; row++) {
    const wy = y + h * (0.65 + row * 0.075);
    c.lineWidth = 1.4 + row * 0.5;
    c.beginPath();
    for (let px = 0; px <= w; px += 8) {
      const yy = wy + Math.sin(px * 0.045 + t * (1.6 + row * 0.3) + row * 2.1) * (2 + row);
      if (px === 0) c.moveTo(x + px, yy); else c.lineTo(x + px, yy);
    }
    c.globalAlpha = 0.25 + row * 0.13;
    c.stroke();
  }
  c.globalAlpha = 1;
  // the Petrel: hull, funnel, lit portholes, pitching on the swell
  const sx = x + w * (0.18 + ship * 0.52);
  const sy = y + h * 0.63 + Math.sin(t * 1.3) * 3;
  const tilt = Math.sin(t * 1.3 + 0.6) * 0.045;
  c.save();
  c.translate(sx, sy); c.rotate(tilt);
  poly(c, [[-34, 0], [36, 0], [27, 11], [-24, 11]], '#101c2c');
  c.fillStyle = '#e8e2d2'; c.fillRect(-16, -13, 30, 13);
  c.fillStyle = '#b5452f'; c.fillRect(2, -27, 9, 15);
  c.fillStyle = '#2b2b33'; c.fillRect(2, -27, 9, 4);
  c.strokeStyle = '#0d1624'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(-26, 0); c.lineTo(-26, -30); c.moveTo(26, 0); c.lineTo(26, -24); c.stroke();
  for (let i = 0; i < 5; i++) {
    glow(c, -24 + i * 12, 5, 7, 'rgba(255,196,92,0.9)', 0.75);
    ellipse(c, -24 + i * 12, 5, 2.2, 2.2, '#ffd98a');
  }
  glow(c, -26, -31, 9, 'rgba(255,120,90,0.9)', 0.8);
  ellipse(c, -26, -31, 2.4, 2.4, '#ff9a7a');
  c.restore();
  // rocks the ship must not meet, foam bursting over them
  poly(c, [[x + w * 0.8, y + h], [x + w * 0.86, y + h * 0.78], [x + w * 0.93, y + h * 0.86], [x + w, y + h * 0.8], [x + w, y + h]], '#0e1a2a');
  poly(c, [[x + w * 0.62, y + h], [x + w * 0.68, y + h * 0.88], [x + w * 0.76, y + h]], '#122336');
  const foam = 0.5 + 0.5 * Math.sin(t * 2.2);
  c.fillStyle = `rgba(230,242,250,${0.35 + foam * 0.4})`;
  ellipse(c, x + w * 0.87, y + h * 0.9, 20 + foam * 8, 4.5, c.fillStyle);
  ellipse(c, x + w * 0.69, y + h * 0.94, 15 + foam * 6, 3.6, c.fillStyle);
  if (lit) {
    // the beam finds her: a safe lane of light on the water
    const bx = x + w * 0.06, by = y + h * 0.1;
    const g = c.createLinearGradient(bx, by, sx, sy);
    g.addColorStop(0, 'rgba(255,224,150,0.5)');
    g.addColorStop(1, 'rgba(255,224,150,0.05)');
    c.fillStyle = g;
    poly(c, [[bx, by - 5], [sx - 8, sy - 16], [sx + 30, sy + 12], [bx, by + 7]], g);
  }
  // rain slanting across the glass
  c.strokeStyle = 'rgba(190,215,240,0.4)';
  c.lineWidth = 1.1;
  const rr2 = rng(seed + 7);
  c.beginPath();
  for (let i = 0; i < 42; i++) {
    const rx = x + ((rr2() * w + t * 130) % w);
    const ry = y + ((rr2() * h + t * 260) % h);
    c.moveTo(rx, ry); c.lineTo(rx - 3.5, ry + 9);
  }
  c.stroke();
  c.restore();
}

function windowFrame(c, x, y, w, h) {
  c.strokeStyle = '#4a3220'; c.lineWidth = 9;
  rr(c, x, y, w, h, 14); c.stroke();
  c.strokeStyle = '#5d4128'; c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x + w / 2, y + 2); c.lineTo(x + w / 2, y + h - 2);
  c.moveTo(x + 2, y + h * 0.42); c.lineTo(x + w - 2, y + h * 0.42);
  c.stroke();
  c.fillStyle = 'rgba(200,225,250,0.07)';
  poly(c, [[x + 8, y + h - 8], [x + w * 0.42, y + 8], [x + w * 0.62, y + 8], [x + w * 0.3, y + h - 8]], 'rgba(200,225,250,0.07)');
}

// ------------------------------------------------------------------ characters
export function drawWren(c, x, feetY, facing, walkPhase, walking, t, scale = 1) {
  const bob = walking ? Math.abs(Math.sin(walkPhase)) * 3.2 : Math.sin(t * 1.7) * 0.8;
  const y = feetY - bob;
  c.save();
  c.translate(x, y);
  c.scale(facing * scale, scale);
  ellipse(c, 0, bob + 2, 26, 5.5, 'rgba(20,12,6,0.35)');
  const swing = walking ? Math.sin(walkPhase) * 13 : 0;
  // legs and boots
  c.strokeStyle = '#33404f'; c.lineWidth = 9; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-4, -34); c.lineTo(-4 + swing, -4); c.stroke();
  c.beginPath(); c.moveTo(5, -34); c.lineTo(5 - swing, -4); c.stroke();
  c.fillStyle = '#5a3a22';
  rr(c, -11 + swing, -7, 15, 7, 3); c.fill();
  rr(c, -2 - swing, -7, 15, 7, 3); c.fill();
  // yellow raincoat, flaring to the knees
  const coat = grad(c, 0, -96, 0, -26, [[0, '#f2b63c'], [0.6, '#e79a26'], [1, '#cf7d1c']]);
  poly(c, [[-13, -94], [13, -94], [21, -28], [-21, -28]], coat);
  c.fillStyle = 'rgba(255,230,160,0.35)';
  poly(c, [[-13, -94], [-3, -94], [-7, -28], [-21, -28]], 'rgba(255,230,160,0.35)');
  c.strokeStyle = 'rgba(146,84,16,0.65)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(1, -92); c.lineTo(2, -30); c.stroke();
  c.fillStyle = '#7a4a14';
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(5, -78 + i * 16, 2.1, 0, Math.PI * 2); c.fill(); }
  rr(c, -19, -44, 13, 10, 2); c.fillStyle = 'rgba(146,84,16,0.5)'; c.fill();
  // far arm, then near arm holding the storm lantern
  const armSwing = walking ? Math.sin(walkPhase) * 7 : Math.sin(t * 1.7) * 1.6;
  c.strokeStyle = '#d98d20'; c.lineWidth = 8.5;
  c.beginPath(); c.moveTo(-11, -86); c.lineTo(-19 - armSwing * 0.5, -52); c.stroke();
  c.strokeStyle = '#f0aa2e';
  c.beginPath(); c.moveTo(12, -86); c.lineTo(24, -56 + armSwing * 0.3); c.stroke();
  ellipse(c, 24, -54 + armSwing * 0.3, 4.4, 4.4, '#f2c49b');
  const lx = 27, ly = -44 + armSwing * 0.3 + Math.sin(t * 2.3) * 1.2;
  glow(c, lx, ly, 44, 'rgba(255,190,90,0.95)', 0.55);
  c.strokeStyle = '#3a2c1c'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(24, -54 + armSwing * 0.3); c.lineTo(lx, ly - 9); c.stroke();
  rr(c, lx - 7, ly - 9, 14, 19, 3); c.fillStyle = '#3f4a3a'; c.fill();
  rr(c, lx - 4.5, ly - 6, 9, 12, 2); c.fillStyle = '#ffd98a'; c.fill();
  ellipse(c, lx, ly, 2.6, 4, '#fff3cf');
  // red scarf, fluttering
  const flut = Math.sin(t * 3.1) * 3;
  poly(c, [[-12, -98], [12, -98], [10, -88], [-10, -88]], '#b03a30');
  poly(c, [[-11, -92], [-26 - flut, -80 + flut], [-20, -70], [-9, -84]], '#9c3229');
  // head: bobble hat, hair bun, determined face
  ellipse(c, 1, -108, 13.5, 14.5, '#f2c49b');
  ellipse(c, -11, -116, 6.5, 6.5, '#5a3a26');
  c.fillStyle = '#2e6f6a';
  c.beginPath(); c.arc(1, -114, 14.5, Math.PI * 0.95, Math.PI * 2.05); c.fill();
  rr(c, -14, -118, 30, 7, 3.5); c.fillStyle = '#25605b'; c.fill();
  ellipse(c, 2, -130, 5.5, 5.5, '#e8e2d2');
  c.fillStyle = '#5a3a26';
  c.beginPath(); c.arc(-6, -104, 6, Math.PI * 0.6, Math.PI * 1.5); c.fill();
  const blink = (t % 3.7) > 3.55;
  c.fillStyle = '#26303c';
  if (blink) { c.fillRect(4, -108, 5, 1.6); } else { ellipse(c, 6.5, -107.5, 1.9, 2.4, '#26303c'); }
  ellipse(c, 10, -101, 3.4, 2.2, 'rgba(232,130,110,0.55)');
  c.strokeStyle = '#8a5a3a'; c.lineWidth = 1.7;
  c.beginPath(); c.arc(7, -100, 3.6, 0.15, Math.PI * 0.75); c.stroke();
  c.restore();
}

function drawCat(c, x, y, t) {
  // Miso, an orange cat of strong opinions, loafed on the armchair.
  c.save(); c.translate(x, y);
  const breathe = Math.sin(t * 1.9) * 1.1;
  const tail = Math.sin(t * 1.4) * 7;
  c.strokeStyle = '#d97e2e'; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(24, -4); c.quadraticCurveTo(42, -2, 40 + tail, -20); c.stroke();
  c.strokeStyle = '#b45f1d'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(38 + tail * 0.7, -14); c.lineTo(41 + tail, -19); c.stroke();
  ellipse(c, 0, -12 + breathe * 0.3, 30, 17 + breathe * 0.4, '#e08a35');
  ellipse(c, -4, -6, 24, 11, '#eda653');
  c.strokeStyle = 'rgba(160,84,24,0.7)'; c.lineWidth = 3.4;
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.arc(-2 + i * 11, -20, 7, Math.PI * 1.15, Math.PI * 1.75); c.stroke();
  }
  ellipse(c, -26, -24 + breathe * 0.3, 14, 12.5, '#e8933c');
  poly(c, [[-38, -32], [-34, -45], [-27, -35]], '#e8933c');
  poly(c, [[-24, -35], [-17, -46], [-13, -33]], '#e8933c');
  poly(c, [[-35, -34], [-33, -41], [-29, -35]], '#f2b8a0');
  poly(c, [[-21, -36], [-17.5, -42], [-15, -34]], '#f2b8a0');
  const blink = (t % 4.3) > 4.12;
  c.fillStyle = '#2c2118';
  if (blink) { c.fillRect(-34, -25, 6, 1.6); c.fillRect(-21, -25, 6, 1.6); }
  else { ellipse(c, -31, -24.5, 2, 2.8, '#2c2118'); ellipse(c, -18, -24.5, 2, 2.8, '#2c2118'); }
  poly(c, [[-27, -19], [-23, -19], [-25, -16]], '#c96a6a');
  c.strokeStyle = 'rgba(250,240,225,0.8)'; c.lineWidth = 1.1;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    c.beginPath(); c.moveTo(-25 + s * 5, -18 + i * 2.4); c.lineTo(-25 + s * (17 + i * 2), -20 + i * 3.4); c.stroke();
  }
  ellipse(c, -20, -2, 9, 4.5, '#f4c07a');
  ellipse(c, 2, -2, 9, 4.5, '#f4c07a');
  c.restore();
}

// ------------------------------------------------------------------- cottage
export function drawCottage(c, t, s) {
  const top = SCENE_TOP, bot = SCENE_BOTTOM;
  c.fillStyle = grad(c, 0, top, 0, bot, [[0, '#6b4a33'], [0.55, '#7d583a'], [1, '#5d3f2a']]);
  c.fillRect(0, top, 1280, bot - top);
  brush(c, 0, top, 1280, 240, 11, ['#8a6544', '#5d3f2a', '#97744e'], 90, 40);
  // wainscot + floor
  c.fillStyle = '#4e3421'; c.fillRect(0, 292, 1280, 10);
  c.fillStyle = grad(c, 0, 302, 0, bot, [[0, '#7a5636'], [1, '#54381f']]);
  c.fillRect(0, 302, 1280, bot - 302);
  const r = rng(23);
  c.strokeStyle = 'rgba(40,24,12,0.55)'; c.lineWidth = 2;
  for (let i = 0; i < 15; i++) {
    const fx = i * 92 - 40;
    c.beginPath(); c.moveTo(fx + 190, 302); c.lineTo(fx, bot); c.stroke();
  }
  c.beginPath(); c.moveTo(0, 330); c.lineTo(1280, 330); c.moveTo(0, 360); c.lineTo(1280, 360); c.stroke();
  brush(c, 0, 302, 1280, 84, 29, ['#8a6544', '#4e3421'], 60, 34);
  // rug
  ellipse(c, 560, 356, 300, 26, '#7e3542');
  ellipse(c, 560, 356, 268, 21, '#94424f');
  ellipse(c, 560, 356, 210, 15, '#7e3542');
  c.strokeStyle = 'rgba(240,210,160,0.6)'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(560, 356, 238, 18, 0, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 9; i++) ellipse(c, 370 + i * 48, 356, 7, 3.4, 'rgba(240,210,160,0.55)');

  // string of warm bulbs across the beams
  c.fillStyle = '#3d2817'; c.fillRect(0, top, 1280, 16);
  for (const bx of [180, 520, 860, 1180]) c.fillRect(bx, top, 22, 34);
  c.strokeStyle = 'rgba(30,20,12,0.8)'; c.lineWidth = 1.6;
  c.beginPath();
  for (let x = 0; x <= 1280; x += 16) {
    const y = 58 + Math.sin(x * 0.011) * 9;
    if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke();
  for (let i = 0; i < 15; i++) {
    const x = 46 + i * 86, y = 58 + Math.sin(x * 0.011) * 9 + 7;
    glow(c, x, y, 17, 'rgba(255,196,100,0.9)', 0.5 + 0.14 * Math.sin(t * 2.4 + i * 1.7));
    ellipse(c, x, y, 3.6, 4.6, '#ffd98a');
  }

  // fireplace with animated fire
  c.fillStyle = '#5c4a3e'; rr(c, 38, 138, 142, 196, 8); c.fill();
  brush(c, 38, 138, 142, 196, 31, ['#6e5a4a', '#46382e', '#7d6852'], 70, 22);
  c.strokeStyle = 'rgba(30,22,16,0.5)'; c.lineWidth = 2;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(38, 168 + i * 28); c.lineTo(180, 168 + i * 28); c.stroke(); }
  c.fillStyle = '#3d2817'; rr(c, 28, 128, 162, 14, 4); c.fill();
  c.fillStyle = '#1c110a'; rr(c, 62, 216, 94, 104, 40); c.fill();
  glow(c, 109, 282, 105, 'rgba(255,140,50,0.95)', 0.65 + 0.1 * Math.sin(t * 7));
  c.fillStyle = '#3a2412';
  rr(c, 78, 300, 62, 11, 5); c.fill();
  rr(c, 86, 290, 48, 10, 5); c.fill();
  for (let i = 0; i < 5; i++) {
    const fx = 84 + i * 13, fh = 34 + Math.sin(t * 6.3 + i * 2.2) * 9 + (i === 2 ? 16 : 0);
    const fg = grad(c, fx, 306, fx, 306 - fh, [[0, '#ff7a26'], [0.55, '#ffb13c'], [1, 'rgba(255,220,130,0.15)']]);
    poly(c, [[fx - 8, 306], [fx + Math.sin(t * 5 + i) * 3, 306 - fh], [fx + 8, 306]], fg);
  }
  ellipse(c, 109, 300, 26, 7, 'rgba(255,190,80,0.85)');
  for (let i = 0; i < 8; i++) {
    const ex = 80 + ((i * 37 + t * 22) % 58), ey = 300 - ((i * 53 + t * 34) % 78);
    ellipse(c, ex, ey, 1.7, 1.7, 'rgba(255,190,90,0.85)');
  }
  // mantel dressing: clock, photo, candle, tiny lighthouse
  ellipse(c, 66, 112, 15, 15, '#e8dcc2'); c.strokeStyle = '#3d2817'; c.lineWidth = 3;
  c.beginPath(); c.arc(66, 112, 15, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 2; c.beginPath(); c.moveTo(66, 112); c.lineTo(66, 101); c.moveTo(66, 112); c.lineTo(73, 116); c.stroke();
  rr(c, 92, 96, 30, 32, 2); c.fillStyle = '#8a6544'; c.fill();
  c.fillStyle = '#b8cfe0'; c.fillRect(96, 100, 22, 24);
  poly(c, [[104, 124], [108, 106], [112, 124]], '#c8c2b2');
  poly(c, [[105, 114], [111, 114], [110, 119], [106, 119]], '#b5452f');
  rr(c, 136, 104, 7, 24, 2); c.fillStyle = '#efe6d0'; c.fill();
  glow(c, 139, 98, 20, 'rgba(255,200,100,0.95)', 0.7);
  ellipse(c, 139, 99, 3, 5.4, '#ffcf7a');
  poly(c, [[156, 128], [160, 100], [166, 100], [170, 128]], '#ddd6c4');
  poly(c, [[158, 112], [168, 112], [169, 120], [157, 120]], '#b5452f');

  // armchair + Miso
  c.fillStyle = '#2e5d50'; rr(c, 196, 238, 92, 96, 18); c.fill();
  c.fillStyle = '#35705f'; rr(c, 206, 248, 72, 62, 14); c.fill();
  c.fillStyle = '#2a5547'; rr(c, 188, 276, 26, 58, 11); c.fill(); rr(c, 270, 276, 26, 58, 11); c.fill();
  c.fillStyle = '#c9a24d'; rr(c, 218, 282, 48, 30, 8); c.fill();
  brush(c, 196, 238, 92, 96, 41, ['#3d7d6a', '#23493e'], 26, 18);
  drawCat(c, 242, 306, t);

  // framed seascape over the armchair, painted by a keeper with opinions
  rr(c, 208, 84, 84, 62, 3); c.fillStyle = '#8a6544'; c.fill();
  c.fillStyle = grad(c, 0, 90, 0, 140, [[0, '#37506b'], [0.6, '#4a7ba6'], [1, '#22344f']]);
  c.fillRect(214, 90, 72, 50);
  ellipse(c, 266, 102, 7, 7, '#e8eef7');
  poly(c, [[232, 140], [238, 108], [244, 140]], '#ddd6c4');
  poly(c, [[234, 120], [242, 120], [243, 128], [233, 128]], '#b5452f');
  glow(c, 238, 106, 18, 'rgba(255,205,110,0.95)', 0.8);
  c.strokeStyle = 'rgba(220,238,250,0.7)'; c.lineWidth = 1.8; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    for (let px = 0; px <= 66; px += 6) {
      const py = 128 + i * 5 + Math.sin(px * 0.22 + i * 2) * 2;
      if (px === 0) c.moveTo(217 + px, py); else c.lineTo(217 + px, py);
    }
    c.stroke();
  }
  // shelf of jars and tins over the workbench
  c.fillStyle = '#4a3220'; rr(c, 466, 158, 196, 9, 3); c.fill();
  c.fillRect(480, 167, 8, 14); c.fillRect(636, 167, 8, 14);
  const jarCols = ['#7a8a5a', '#a67c44', '#5d7a8a', '#8a4a3a', '#37506b'];
  for (let i = 0; i < 5; i++) {
    const jx = 482 + i * 38;
    rr(c, jx, 128 + (i % 2) * 6, 26, 30 - (i % 2) * 6, 4);
    c.fillStyle = jarCols[i]; c.fill();
    c.fillStyle = 'rgba(255,240,210,0.45)'; c.fillRect(jx + 4, 132 + (i % 2) * 6, 5, 20 - (i % 2) * 6);
    c.fillStyle = '#3d2817'; c.fillRect(jx + 3, 124 + (i % 2) * 6, 20, 5);
  }
  // tide chart, pinned and annotated
  c.save(); c.translate(375, 140); c.rotate(-0.018);
  rr(c, -62, -58, 124, 116, 3); c.fillStyle = '#e9dfc6'; c.fill();
  c.strokeStyle = '#8a734f'; c.lineWidth = 2.4; rr(c, -62, -58, 124, 116, 3); c.stroke();
  c.fillStyle = '#37506b'; c.font = '700 13px Georgia, serif'; c.textAlign = 'center';
  c.fillText('TIDE CHART', 0, -40);
  c.font = 'italic 10px Georgia, serif'; c.fillStyle = '#6b5a40';
  c.fillText('storm tide · midnight', 0, -26);
  c.strokeStyle = '#4a7ba6'; c.lineWidth = 2.2;
  for (let wv = 0; wv < 3; wv++) {
    c.beginPath();
    for (let px = -50; px <= 50; px += 5) {
      const py = -8 + wv * 18 + Math.sin(px * 0.09 + wv * 1.6) * 6;
      if (px === -50) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
  }
  for (let i = 0; i < 5; i++) {
    ellipse(c, -40 + i * 20, 44, 6, 6, i === 2 ? '#e8c85a' : '#c9bfa4');
    if (i !== 2) ellipse(c, -42 + i * 20, 42, 5, 5, '#e9dfc6');
  }
  ellipse(c, 0, -56, 4.5, 4.5, '#b5452f');
  c.restore();

  // workbench: tools, lamp, gears, and (until taken) a very shiny wrench
  c.fillStyle = '#5d4128'; rr(c, 458, 252, 212, 16, 3); c.fill();
  c.fillStyle = '#4a3220'; c.fillRect(470, 268, 14, 66); c.fillRect(642, 268, 14, 66);
  c.fillRect(470, 306, 186, 9);
  brush(c, 458, 252, 212, 16, 53, ['#755433', '#43301d'], 24, 20);
  c.fillStyle = '#33404f'; rr(c, 486, 214, 8, 38, 3); c.fill();
  c.strokeStyle = '#8a97a5'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(490, 214); c.lineTo(490, 196); c.stroke();
  ellipse(c, 530, 238, 15, 15, '#7d8a96'); ellipse(c, 530, 238, 6, 6, '#4a3220');
  ellipse(c, 558, 244, 11, 11, '#95a3ae'); ellipse(c, 558, 244, 4.4, 4.4, '#4a3220');
  rr(c, 586, 224, 26, 28, 4); c.fillStyle = '#b5452f'; c.fill();
  c.fillStyle = '#e8e2d2'; c.font = '700 11px Georgia, serif'; c.textAlign = 'center';
  c.fillText('TEA', 599, 242);
  // bench lamp
  c.strokeStyle = '#2c2c33'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(648, 252); c.lineTo(632, 206); c.lineTo(606, 196); c.stroke();
  poly(c, [[592, 188], [620, 188], [614, 206], [598, 206]], '#2e6f6a');
  glow(c, 606, 212, 62, 'rgba(255,205,110,0.95)', 0.55);
  ellipse(c, 606, 205, 6, 4, '#ffe2a0');
  if (!s.flags.gotWrench) {
    c.save(); c.translate(516, 244); c.rotate(1.15);
    drawItemIcon(c, 'wrench', 0, 0, 0.72);
    c.restore();
    sparkle(c, 536, 232, t, 0);
  }
  // jars and boxes under the bench
  for (let i = 0; i < 3; i++) {
    rr(c, 500 + i * 42, 282, 30, 24, 4);
    c.fillStyle = ['#7a8a5a', '#a67c44', '#5d7a8a'][i]; c.fill();
    c.fillStyle = 'rgba(255,240,210,0.5)'; c.fillRect(504 + i * 42, 286, 6, 16);
  }

  // tall cabinet, glass-fronted; the lens cloth waits inside
  c.fillStyle = '#4e3421'; rr(c, 692, 92, 126, 242, 6); c.fill();
  c.fillStyle = '#5d4128'; rr(c, 700, 100, 110, 226, 4); c.fill();
  c.fillStyle = '#2c2015'; rr(c, 710, 110, 90, 150, 3); c.fill();
  for (let sh = 0; sh < 3; sh++) {
    c.fillStyle = '#6b4a2e'; c.fillRect(710, 158 + sh * 50, 90, 6);
    for (let b = 0; b < 4; b++) {
      c.fillStyle = ['#8a4a3a', '#3a5d6b', '#a67c44', '#5d6b3a'][(b + sh) % 4];
      rr(c, 716 + b * 21, 128 + sh * 50, 15, 30, 2); c.fill();
    }
  }
  if (!s.flags.gotCloth) {
    rr(c, 728, 222, 54, 30, 5); c.fillStyle = '#e8eef2'; c.fill();
    c.strokeStyle = '#9ab6c4'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(728, 232); c.lineTo(782, 232); c.moveTo(728, 242); c.lineTo(782, 242); c.stroke();
    c.fillStyle = '#37506b'; c.font = '700 9px Georgia, serif'; c.textAlign = 'center';
    c.fillText('LENS CLOTH', 755, 218);
  }
  c.fillStyle = 'rgba(190,220,245,0.1)';
  poly(c, [[716, 256], [752, 112], [776, 112], [742, 256]], 'rgba(190,220,245,0.1)');
  c.strokeStyle = '#3d2817'; c.lineWidth = 4; rr(c, 710, 110, 90, 150, 3); c.stroke();
  c.beginPath(); c.moveTo(755, 110); c.lineTo(755, 260); c.stroke();
  if (s.flags.cabinetOpen) {
    c.fillStyle = 'rgba(24,16,9,0.55)'; rr(c, 758, 110, 42, 150, 3); c.fill();
  }
  ellipse(c, 762, 272, 5, 5, '#c9a24d');
  rr(c, 716, 284, 78, 30, 3); c.fillStyle = '#43301d'; c.fill();
  c.fillStyle = '#c9a24d'; c.font = '700 10px Georgia, serif'; c.textAlign = 'center';
  c.fillText('KEEPER’S STORES', 755, 303);

  // storm window over the harbour
  seaView(c, 842, 76, 172, 176, t, s.ship, s.flags.lit, 61);
  windowFrame(c, 842, 76, 172, 176);
  c.fillStyle = '#4a3220'; rr(c, 834, 252, 188, 12, 3); c.fill();
  // plant and shell on the sill
  poly(c, [[862, 252], [866, 232], [886, 232], [890, 252]], '#a6552f');
  c.strokeStyle = '#4a7a4a'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    c.beginPath(); c.moveTo(876, 234);
    c.quadraticCurveTo(862 + i * 7, 214 - (i % 3) * 5, 856 + i * 10, 206 - (i % 2) * 8); c.stroke();
  }
  ellipse(c, 962, 246, 13, 7, '#e8d8c8');
  c.strokeStyle = '#c4a888'; c.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(962, 246, 3 + i * 3, Math.PI, Math.PI * 2); c.stroke(); }

  // oil drum with the rusty valve
  c.fillStyle = grad(c, 1036, 0, 1148, 0, [[0, '#7e3a2c'], [0.35, '#a34a34'], [0.7, '#8a4030'], [1, '#63301f']]);
  rr(c, 1038, 222, 108, 112, 10); c.fill();
  brush(c, 1038, 222, 108, 112, 71, ['#b85a3e', '#5d2c1c', '#c97a4a'], 44, 18);
  c.strokeStyle = 'rgba(50,24,14,0.65)'; c.lineWidth = 4;
  for (const yy of [248, 282, 316]) { c.beginPath(); c.moveTo(1038, yy); c.lineTo(1146, yy); c.stroke(); }
  ellipse(c, 1092, 222, 54, 10, '#b85a3e');
  c.fillStyle = '#e8dcc2'; c.font = '700 15px Georgia, serif'; c.textAlign = 'center';
  c.fillText('LAMP OIL', 1092, 276);
  c.font = 'italic 10px Georgia, serif'; c.fillText('est. 1897 · mind the valve', 1092, 292);
  // pipe + valve wheel
  c.strokeStyle = '#5d6b74'; c.lineWidth = 9; c.lineCap = 'round';
  c.beginPath(); c.moveTo(1092, 222); c.lineTo(1092, 192); c.lineTo(1064, 192); c.stroke();
  c.save(); c.translate(1052, 192); c.rotate(s.flags.valveOpen ? 2.4 : 0.4);
  c.strokeStyle = '#b5452f'; c.lineWidth = 5;
  c.beginPath(); c.arc(0, 0, 17, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); c.stroke();
  }
  ellipse(c, 0, 0, 4.5, 4.5, '#7e2f22');
  c.restore();
  if (s.flags.valveOpen && !s.flags.oilFull) {
    c.strokeStyle = 'rgba(240,190,80,0.9)'; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(1064, 196); c.quadraticCurveTo(1062, 226, 1066, 252); c.stroke();
    ellipse(c, 1066, 256, 9, 3, 'rgba(240,190,80,0.7)');
  }
  sparkle(c, 1052, 172, t, 1.3);

  // arched door up to the lamp room
  c.fillStyle = '#3d2817';
  c.beginPath();
  c.moveTo(1172, 334); c.lineTo(1172, 168);
  c.quadraticCurveTo(1172, 112, 1214, 112);
  c.quadraticCurveTo(1256, 112, 1256, 168);
  c.lineTo(1256, 334); c.closePath(); c.fill();
  c.fillStyle = grad(c, 1180, 0, 1248, 0, [[0, '#6b4a2e'], [0.5, '#7d583a'], [1, '#5d3f2a']]);
  c.beginPath();
  c.moveTo(1180, 334); c.lineTo(1180, 170);
  c.quadraticCurveTo(1180, 120, 1214, 120);
  c.quadraticCurveTo(1248, 120, 1248, 170);
  c.lineTo(1248, 334); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(40,24,12,0.6)'; c.lineWidth = 2.4;
  for (const dx of [1198, 1214, 1230]) { c.beginPath(); c.moveTo(dx, 128); c.lineTo(dx, 334); c.stroke(); }
  ellipse(c, 1214, 176, 17, 21, '#22344f');
  glow(c, 1214, 176, 26, 'rgba(255,205,110,0.8)', 0.4);
  c.strokeStyle = '#3d2817'; c.lineWidth = 3.4;
  c.beginPath(); c.ellipse(1214, 176, 17, 21, 0, 0, Math.PI * 2); c.stroke();
  rr(c, 1188, 212, 52, 30, 3); c.fillStyle = '#e9dfc6'; c.fill();
  c.fillStyle = '#37506b'; c.font = '700 10.5px Georgia, serif'; c.textAlign = 'center';
  c.fillText('LAMP', 1214, 225); c.fillText('ROOM ↑', 1214, 238);
  ellipse(c, 1192, 272, 5.5, 5.5, '#c9a24d');

  vignette(c);
  dustMotes(c, t, 83);
}

function sparkle(c, x, y, t, phase) {
  const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + phase));
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = '#ffe9b0'; c.lineWidth = 2; c.lineCap = 'round';
  const r = 6 + Math.sin(t * 2.2 + phase) * 2;
  c.beginPath();
  c.moveTo(x - r, y); c.lineTo(x + r, y);
  c.moveTo(x, y - r); c.lineTo(x, y + r);
  c.stroke();
  c.restore();
}

function vignette(c) {
  const g = c.createRadialGradient(640, 210, 420, 640, 210, 820);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(10,6,4,0.42)');
  c.fillStyle = g;
  c.fillRect(0, SCENE_TOP, 1280, SCENE_BOTTOM - SCENE_TOP);
}

function dustMotes(c, t, seed) {
  const r = rng(seed);
  c.fillStyle = 'rgba(255,232,190,0.5)';
  for (let i = 0; i < 26; i++) {
    const x = (r() * 1280 + Math.sin(t * 0.24 + i) * 14 + 1280) % 1280;
    const y = 60 + ((r() * 300 + t * (3 + (i % 4))) % 310);
    c.globalAlpha = 0.12 + 0.2 * Math.abs(Math.sin(t + i * 1.3));
    c.beginPath(); c.arc(x, y, 1.4, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
}

// ----------------------------------------------------------------- lamp room
export function drawLampRoom(c, t, s) {
  const top = SCENE_TOP, bot = SCENE_BOTTOM;
  c.fillStyle = grad(c, 0, top, 0, bot, [[0, '#3c4258'], [0.6, '#4a4a5e'], [1, '#33384c']]);
  c.fillRect(0, top, 1280, bot - top);
  brush(c, 0, top, 1280, 260, 97, ['#565a70', '#2e3348', '#646878'], 80, 36);
  // curved stone courses
  c.strokeStyle = 'rgba(20,24,38,0.5)'; c.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    c.beginPath(); c.moveTo(0, 96 + i * 48); c.quadraticCurveTo(640, 78 + i * 48, 1280, 96 + i * 48); c.stroke();
  }
  // floor: circular iron-and-timber deck
  c.fillStyle = grad(c, 0, 306, 0, bot, [[0, '#5d4a38'], [1, '#3d2f22']]);
  c.fillRect(0, 306, 1280, bot - 306);
  c.strokeStyle = 'rgba(24,16,10,0.6)';
  for (let i = 0; i < 14; i++) {
    c.beginPath(); c.moveTo(640 + (i - 6.5) * 70, 306); c.lineTo(640 + (i - 6.5) * 118, bot); c.stroke();
  }
  ellipse(c, 680, 358, 270, 24, 'rgba(126,53,66,0.85)');
  ellipse(c, 680, 358, 232, 19, 'rgba(148,66,79,0.85)');

  // two great storm windows
  seaView(c, 196, 66, 252, 196, t, s.ship, s.flags.lit, 103);
  windowFrame(c, 196, 66, 252, 196);
  seaView(c, 1036, 66, 214, 196, t, Math.min(1, s.ship + 0.12), s.flags.lit, 109);
  windowFrame(c, 1036, 66, 214, 196);
  // gull sheltering on the right sill, thoroughly unimpressed
  c.save(); c.translate(1186, 258);
  ellipse(c, 0, 0, 21, 12, '#dfe6ec');
  ellipse(c, -4, -3, 15, 8, '#b9c6d2');
  ellipse(c, 17, -11, 8.5, 8, '#eef2f5');
  poly(c, [[24, -12], [36, -9], [24, -6]], '#e79a26');
  ellipse(c, 19, -13, 1.9, 1.9, '#26303c');
  c.strokeStyle = '#e79a26'; c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-4, 11); c.lineTo(-4, 17); c.moveTo(6, 11); c.lineTo(6, 17); c.stroke();
  c.restore();

  // stairs door, coats and barometer on the left wall
  c.fillStyle = '#2c2115';
  c.beginPath();
  c.moveTo(34, 334); c.lineTo(34, 160);
  c.quadraticCurveTo(34, 106, 78, 106);
  c.quadraticCurveTo(122, 106, 122, 160);
  c.lineTo(122, 334); c.closePath(); c.fill();
  c.fillStyle = '#54381f';
  c.beginPath();
  c.moveTo(42, 334); c.lineTo(42, 162);
  c.quadraticCurveTo(42, 114, 78, 114);
  c.quadraticCurveTo(114, 114, 114, 162);
  c.lineTo(114, 334); c.closePath(); c.fill();
  ellipse(c, 78, 168, 15, 19, '#f0aa2e');
  glow(c, 78, 168, 30, 'rgba(255,190,90,0.9)', 0.55);
  c.strokeStyle = '#2c2115'; c.lineWidth = 3.2;
  c.beginPath(); c.ellipse(78, 168, 15, 19, 0, 0, Math.PI * 2); c.stroke();
  rr(c, 54, 204, 48, 28, 3); c.fillStyle = '#e9dfc6'; c.fill();
  c.fillStyle = '#37506b'; c.font = '700 10px Georgia, serif'; c.textAlign = 'center';
  c.fillText('DOWN', 78, 216); c.fillText('↓ COTTAGE', 78, 228);
  ellipse(c, 106, 268, 5, 5, '#c9a24d');
  ellipse(c, 158, 118, 21, 21, '#e8dcc2');
  c.strokeStyle = '#8a6544'; c.lineWidth = 4;
  c.beginPath(); c.arc(158, 118, 21, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#b5452f'; c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(158, 118); c.lineTo(146, 104); c.stroke();
  c.fillStyle = '#37506b'; c.font = '700 8.5px Georgia, serif';
  c.fillText('STORM', 158, 148);

  // keeper's desk with the great logbook
  c.fillStyle = '#4a3220'; rr(c, 146, 272, 188, 14, 3); c.fill();
  c.fillRect(158, 286, 13, 48); c.fillRect(310, 286, 13, 48);
  c.save(); c.translate(226, 262); c.rotate(-0.03);
  rr(c, -56, -16, 112, 34, 3); c.fillStyle = '#7e3542'; c.fill();
  rr(c, -52, -20, 50, 34, 2); c.fillStyle = '#efe6d0'; c.fill();
  rr(c, 2, -20, 50, 34, 2); c.fillStyle = '#e9dfc6'; c.fill();
  c.strokeStyle = 'rgba(90,70,50,0.65)'; c.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    c.beginPath(); c.moveTo(-46, -12 + i * 7); c.lineTo(-8 - (i % 2) * 9, -12 + i * 7); c.stroke();
    c.beginPath(); c.moveTo(8, -12 + i * 7); c.lineTo(44 - (i % 3) * 7, -12 + i * 7); c.stroke();
  }
  c.restore();
  rr(c, 300, 246, 20, 24, 3); c.fillStyle = '#37506b'; c.fill();
  c.strokeStyle = '#e8e2d2'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(310, 246); c.quadraticCurveTo(326, 228, 338, 222); c.stroke();
  sparkle(c, 226, 232, t, 2.1);

  // brass telescope on its tripod
  c.strokeStyle = '#3a2c1c'; c.lineWidth = 4.4; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(402, 238); c.lineTo(376, 322);
  c.moveTo(402, 238); c.lineTo(404, 324);
  c.moveTo(402, 238); c.lineTo(432, 320);
  c.stroke();
  c.save(); c.translate(402, 230); c.rotate(-0.5);
  const tube = grad(c, 0, -11, 0, 11, [[0, '#e8c87a'], [0.5, '#b98f3e'], [1, '#8a6a2c']]);
  rr(c, -52, -10, 104, 20, 8); c.fillStyle = tube; c.fill();
  rr(c, 38, -13, 18, 26, 5); c.fillStyle = '#8a6a2c'; c.fill();
  ellipse(c, 56, 0, 4, 11, '#bfe0f2');
  rr(c, -62, -6, 12, 12, 4); c.fillStyle = '#5d4a22'; c.fill();
  c.restore();

  // signal flags strung across the crown of the room
  c.strokeStyle = 'rgba(20,24,38,0.85)'; c.lineWidth = 1.8;
  c.beginPath();
  for (let x = 120; x <= 1160; x += 20) {
    const y = 52 + Math.sin((x - 120) / 1040 * Math.PI) * 20;
    if (x === 120) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke();
  const flagCols = ['#b5452f', '#e8e2d2', '#37506b', '#e79a26', '#2e6f6a'];
  for (let i = 0; i < 13; i++) {
    const fx = 168 + i * 80;
    const fy = 52 + Math.sin((fx - 120) / 1040 * Math.PI) * 20;
    poly(c, [[fx - 13, fy], [fx + 13, fy], [fx, fy + 24]], flagCols[i % flagCols.length]);
    ellipse(c, fx, fy + 8, 3.4, 3.4, 'rgba(255,255,255,0.75)');
  }
  // framed harbour chart between window and lens
  rr(c, 462, 92, 76, 96, 3); c.fillStyle = '#5d4128'; c.fill();
  c.fillStyle = '#e9dfc6'; c.fillRect(468, 98, 64, 84);
  c.strokeStyle = '#4a7ba6'; c.lineWidth = 2;
  c.beginPath();
  for (let px = 0; px <= 56; px += 6) {
    const py = 138 + Math.sin(px * 0.16) * 9;
    if (px === 0) c.moveTo(472 + px, py); else c.lineTo(472 + px, py);
  }
  c.stroke();
  poly(c, [[492, 176], [500, 148], [508, 176]], '#b5452f');
  ellipse(c, 500, 144, 4, 4, '#e8c85a');
  c.fillStyle = '#37506b'; c.font = '700 9px Georgia, serif'; c.textAlign = 'center';
  c.fillText('THE ROCKS', 500, 110);
  c.font = 'italic 8.5px Georgia, serif'; c.fillStyle = '#6b5a40';
  c.fillText('mind them', 500, 121);

  // THE LENS — a cathedral of glass on its iron pedestal
  const lx = 680, ly = 196;
  c.fillStyle = '#2c3038'; rr(c, lx - 66, 300, 132, 36, 5); c.fill();
  poly(c, [[lx - 46, 302], [lx + 46, 302], [lx + 26, 252], [lx - 26, 252]], '#3a3f4a');
  c.fillStyle = '#c9a24d'; c.font = '700 10px Georgia, serif'; c.textAlign = 'center';
  c.fillText('· EST. 1897 ·', lx, 322);
  const lit = s.flags.lit;
  const clean = s.flags.lensClean;
  glow(c, lx, ly, lit ? 330 : 150, 'rgba(255,205,110,0.95)', lit ? 0.85 : clean ? 0.3 : 0.16);
  // prism rings
  for (let ring = 5; ring >= 1; ring--) {
    const rw = 34 + ring * 17, rh = 30 + ring * 15.5;
    const g = grad(c, lx - rw, ly - rh, lx + rw, ly + rh, lit
      ? [[0, '#fff3cf'], [0.45, '#ffd98a'], [1, '#e79a26']]
      : clean
        ? [[0, '#cfe4ee'], [0.5, '#9fc2d4'], [1, '#6f96ac']]
        : [[0, '#8fa3a8'], [0.5, '#71858a'], [1, '#55686e']]);
    ellipse(c, lx, ly, rw, rh, g);
    c.strokeStyle = lit ? 'rgba(180,110,30,0.55)' : 'rgba(40,60,72,0.5)';
    c.lineWidth = 2;
    c.beginPath(); c.ellipse(lx, ly, rw, rh, 0, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.ellipse(lx, ly, rw * 0.82, rh, 0, 0, Math.PI * 2); c.stroke();
  }
  // vertical prism bands: a Fresnel lens is a drum of glass, not a target
  c.save();
  c.beginPath(); c.ellipse(lx, ly, 119, 107, 0, 0, Math.PI * 2); c.clip();
  for (let band = -6; band <= 6; band++) {
    c.fillStyle = band % 2 === 0
      ? (lit ? 'rgba(255,248,224,0.20)' : 'rgba(255,255,255,0.13)')
      : (lit ? 'rgba(180,110,30,0.13)' : 'rgba(30,50,64,0.13)');
    c.fillRect(lx + band * 19 - 9.5, ly - 110, 19, 220);
  }
  c.strokeStyle = lit ? 'rgba(160,96,24,0.4)' : 'rgba(40,60,72,0.4)';
  c.lineWidth = 1.6;
  for (let band = -6; band <= 7; band++) {
    c.beginPath(); c.moveTo(lx + band * 19 - 9.5, ly - 110); c.lineTo(lx + band * 19 - 9.5, ly + 110); c.stroke();
  }
  // a long glass highlight down the left shoulder
  const hg = c.createLinearGradient(lx - 110, 0, lx - 30, 0);
  hg.addColorStop(0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.5, lit ? 'rgba(255,255,240,0.4)' : 'rgba(235,246,252,0.42)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hg;
  poly(c, [[lx - 104, ly + 78], [lx - 52, ly - 96], [lx - 22, ly - 96], [lx - 62, ly + 88]], hg);
  c.restore();
  // the lamp at its heart
  ellipse(c, lx, ly, 21, 30, lit ? '#fff8e0' : '#5d6b74');
  poly(c, [[lx - 13, ly + 30], [lx + 13, ly + 30], [lx + 8, ly + 16], [lx - 8, ly + 16]], '#8a6a2c');
  if (lit) {
    const fh = 44 + Math.sin(t * 6.8) * 5;
    poly(c, [[lx - 13, ly + 18], [lx + Math.sin(t * 5.4) * 2.4, ly + 18 - fh], [lx + 13, ly + 18]], '#ffb13c');
    poly(c, [[lx - 7, ly + 18], [lx, ly + 18 - fh * 0.66], [lx + 7, ly + 18]], '#fff3cf');
    ellipse(c, lx, ly + 10, 5, 8, '#ffffff');
    // rotating beams sweeping the room and out to sea
    const a = t * 0.55;
    for (const dir of [0, Math.PI]) {
      const bx = lx + Math.cos(a + dir) * 620, by = ly + Math.sin(a + dir) * 150;
      const bg = c.createLinearGradient(lx, ly, bx, by);
      bg.addColorStop(0, 'rgba(255,226,150,0.55)');
      bg.addColorStop(1, 'rgba(255,226,150,0)');
      poly(c, [[lx, ly - 12], [bx, by - 66], [bx, by + 66], [lx, ly + 12]], bg);
      const core = c.createLinearGradient(lx, ly, bx, by);
      core.addColorStop(0, 'rgba(255,244,205,0.65)');
      core.addColorStop(1, 'rgba(255,244,205,0)');
      poly(c, [[lx, ly - 5], [bx, by - 22], [bx, by + 22], [lx, ly + 5]], core);
    }
  } else if (!clean) {
    // salt-fog smears on the glass
    const r2 = rng(113);
    c.fillStyle = 'rgba(226,236,238,0.28)';
    for (let i = 0; i < 16; i++) {
      ellipse(c, lx - 88 + r2() * 176, ly - 76 + r2() * 152, 12 + r2() * 26, 6 + r2() * 12, 'rgba(226,236,238,0.28)');
    }
  }
  // brass frame + crown
  c.strokeStyle = '#8a6a2c'; c.lineWidth = 7;
  c.beginPath(); c.ellipse(lx, ly, 122, 110, 0, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#c9a24d'; c.lineWidth = 2.4;
  c.beginPath(); c.ellipse(lx, ly, 122, 110, 0, 0, Math.PI * 2); c.stroke();
  poly(c, [[lx - 30, ly - 108], [lx + 30, ly - 108], [lx + 12, ly - 134], [lx - 12, ly - 134]], '#3a3f4a');
  ellipse(c, lx, ly - 138, 7, 7, '#c9a24d');
  for (const sx2 of [-122, 122]) {
    c.strokeStyle = '#3a3f4a'; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(lx + sx2, ly + 40); c.lineTo(lx + sx2, 306); c.stroke();
  }
  sparkle(c, lx - 96, ly - 74, t, 0.6);
  sparkle(c, lx + 104, ly + 52, t, 2.8);

  // oil reservoir with its honest gauge
  const rx = 878, ry = 262;
  c.strokeStyle = '#8a6a2c'; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(rx - 30, ry - 34); c.quadraticCurveTo(800, 220, lx + 96, ly + 62); c.stroke();
  const tank = grad(c, rx - 44, 0, rx + 44, 0, [[0, '#8a6a2c'], [0.4, '#c9a24d'], [1, '#7a5c26']]);
  rr(c, rx - 44, ry - 52, 88, 104, 16); c.fillStyle = tank; c.fill();
  brush(c, rx - 44, ry - 52, 88, 104, 127, ['#e8c87a', '#6b501f'], 26, 16);
  ellipse(c, rx, ry - 52, 44, 9, '#e8c87a');
  rr(c, rx - 13, ry - 74, 26, 22, 4); c.fillStyle = '#5d4a22'; c.fill();
  ellipse(c, rx, ry - 74, 13, 4.5, '#8a6a2c');
  ellipse(c, rx, ry - 8, 25, 25, '#efe6d0');
  c.strokeStyle = '#5d4a22'; c.lineWidth = 3.4;
  c.beginPath(); c.arc(rx, ry - 8, 25, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i <= 4; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 0.375;
    c.strokeStyle = i === 0 ? '#b5452f' : '#5d4a22'; c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(rx + Math.cos(a) * 18, ry - 8 + Math.sin(a) * 18);
    c.lineTo(rx + Math.cos(a) * 22.5, ry - 8 + Math.sin(a) * 22.5);
    c.stroke();
  }
  const level = s.flags.reservoirFull ? 1 : 0.06;
  const na = Math.PI * 0.75 + level * Math.PI * 1.5;
  c.strokeStyle = '#b5452f'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(rx, ry - 8); c.lineTo(rx + Math.cos(na) * 19, ry - 8 + Math.sin(na) * 19); c.stroke();
  ellipse(c, rx, ry - 8, 3.4, 3.4, '#5d4a22');
  c.fillStyle = '#3d2f14'; c.font = '700 10.5px Georgia, serif'; c.textAlign = 'center';
  c.fillText('RESERVOIR', rx, ry + 38);
  c.font = 'italic 9.5px Georgia, serif';
  c.fillText(s.flags.reservoirFull ? 'full to the brim' : 'bone dry', rx, ry + 51);

  // stool with the matchbox (until pocketed), spare cans and rope
  c.fillStyle = '#5d4128'; ellipse(c, 1006, 292, 44, 10, '#6b4a2e');
  c.fillRect(976, 292, 9, 42); c.fillRect(1028, 292, 9, 42);
  if (!s.flags.gotMatches) {
    c.save(); c.translate(1006, 278); c.rotate(-0.14);
    drawItemIcon(c, 'matches', 0, 0, 1.05);
    c.restore();
    sparkle(c, 1030, 262, t, 1.9);
  }
  c.strokeStyle = '#a67c44'; c.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.ellipse(962, 330 - i * 7, 30 - i * 4, 8, 0, 0, Math.PI * 2); c.stroke();
  }
  rr(c, 1076, 300, 34, 36, 5); c.fillStyle = '#5d7a8a'; c.fill();
  c.fillStyle = '#e8e2d2'; c.font = '700 9px Georgia, serif'; c.textAlign = 'center';
  c.fillText('WICK', 1093, 321);

  vignette(c);
  dustMotes(c, t, 131);
}

// ---------------------------------------------------------------- item icons
export function drawItemIcon(c, id, x, y, scale = 1, full = false) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  if (id === 'key') {
    c.strokeStyle = '#c9a24d'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.arc(-13, -8, 9, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(-6, -2); c.lineTo(17, 15); c.stroke();
    c.lineWidth = 4.4;
    c.beginPath(); c.moveTo(10, 9); c.lineTo(16, 3); c.moveTo(16, 15); c.lineTo(22, 9); c.stroke();
    ellipse(c, -16, -11, 2.6, 2.6, '#ffe9b0');
  } else if (id === 'oilcan') {
    const body = grad(c, -16, 0, 16, 0, [[0, '#5d7a8a'], [0.45, '#84a4b4'], [1, '#4a6474']]);
    rr(c, -16, -6, 32, 28, 5); c.fillStyle = body; c.fill();
    poly(c, [[-8, -6], [2, -22], [9, -22], [12, -6]], '#6b8a9a');
    rr(c, -1, -27, 12, 6, 2); c.fillStyle = '#c9a24d'; c.fill();
    c.strokeStyle = '#3d545f'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(16, 0); c.quadraticCurveTo(25, 6, 16, 16); c.stroke();
    if (full) {
      ellipse(c, 0, 8, 6.5, 8.5, '#f0b63c');
      ellipse(c, -2, 5, 2, 3, '#ffe9b0');
    } else {
      c.strokeStyle = 'rgba(232,226,210,0.75)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 8, 6.5, 8.5, 0, 0, Math.PI * 2); c.stroke();
    }
  } else if (id === 'wrench') {
    c.save(); c.rotate(-0.7);
    c.strokeStyle = '#aab6c0'; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 18); c.lineTo(0, -10); c.stroke();
    c.strokeStyle = '#c3ced6'; c.lineWidth = 7;
    c.beginPath(); c.arc(0, -16, 9.5, Math.PI * 0.72, Math.PI * 2.28); c.stroke();
    ellipse(c, 0, 19, 5.5, 5.5, '#95a3ae');
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-2.4, 14); c.lineTo(-2.4, -8); c.stroke();
    c.restore();
  } else if (id === 'cloth') {
    rr(c, -19, -13, 38, 27, 4); c.fillStyle = '#e8eef2'; c.fill();
    c.strokeStyle = '#9ab6c4'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-19, -4); c.lineTo(19, -4); c.moveTo(-19, 5); c.lineTo(19, 5); c.stroke();
    c.strokeStyle = '#37506b'; c.lineWidth = 2.6;
    rr(c, -19, -13, 38, 27, 4); c.stroke();
    ellipse(c, 8, -8, 5, 3.4, 'rgba(240,182,60,0.8)');
  } else if (id === 'matches') {
    rr(c, -21, -12, 42, 25, 3); c.fillStyle = '#b5452f'; c.fill();
    rr(c, -21, -12, 42, 9, 3); c.fillStyle = '#8a3324'; c.fill();
    ellipse(c, 0, 4, 10, 7.5, '#f2d492');
    poly(c, [[-3, 9], [0, -3], [3, 9]], '#e79a26');
    ellipse(c, 0, 3, 2.4, 3.6, '#fff3cf');
    c.strokeStyle = '#e8c87a'; c.lineWidth = 2.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(13, -12); c.lineTo(20, -24); c.stroke();
    ellipse(c, 20.5, -25, 3.2, 4, '#7e2f22');
  }
  c.restore();
}

// ----------------------------------------------------------------- portraits
export function drawPortrait(c, who, x, y, size) {
  c.save();
  rr(c, x, y, size, size, 9);
  c.fillStyle = grad(c, x, y, x, y + size, [[0, '#37506b'], [1, '#22344f']]);
  c.fill();
  c.clip();
  const cx = x + size / 2, cy = y + size / 2;
  if (who === 'Wren') {
    poly(c, [[cx - 20, y + size], [cx - 13, cy + 12], [cx + 13, cy + 12], [cx + 20, y + size]], '#e79a26');
    poly(c, [[cx - 13, cy + 12], [cx + 13, cy + 12], [cx + 10, cy + 20], [cx - 10, cy + 20]], '#b03a30');
    ellipse(c, cx, cy - 2, 15, 16, '#f2c49b');
    ellipse(c, cx - 13, cy - 12, 7, 7, '#5a3a26');
    c.fillStyle = '#2e6f6a';
    c.beginPath(); c.arc(cx, cy - 9, 16, Math.PI * 0.95, Math.PI * 2.05); c.fill();
    rr(c, cx - 16, cy - 13, 32, 7, 3.5); c.fillStyle = '#25605b'; c.fill();
    ellipse(c, cx + 1, cy - 26, 6, 6, '#e8e2d2');
    ellipse(c, cx - 5.5, cy - 1, 2, 2.6, '#26303c');
    ellipse(c, cx + 6, cy - 1, 2, 2.6, '#26303c');
    ellipse(c, cx - 10, cy + 5, 3.6, 2.4, 'rgba(232,130,110,0.55)');
    ellipse(c, cx + 11, cy + 5, 3.6, 2.4, 'rgba(232,130,110,0.55)');
    c.strokeStyle = '#8a5a3a'; c.lineWidth = 2;
    c.beginPath(); c.arc(cx + 0.5, cy + 5, 4.6, 0.2, Math.PI * 0.8); c.stroke();
  } else if (who === 'Miso') {
    c.save(); c.translate(cx + 12, cy + 16); c.scale(1.02, 1.02);
    drawCat(c, 0, 0, 1.2);
    c.restore();
  } else if (who === 'Logbook') {
    rr(c, cx - 22, cy - 16, 44, 34, 3); c.fillStyle = '#7e3542'; c.fill();
    rr(c, cx - 19, cy - 19, 18, 34, 2); c.fillStyle = '#efe6d0'; c.fill();
    rr(c, cx + 1, cy - 19, 18, 34, 2); c.fillStyle = '#e9dfc6'; c.fill();
    c.strokeStyle = 'rgba(90,70,50,0.7)'; c.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) {
      c.beginPath(); c.moveTo(cx - 15, cy - 11 + i * 7); c.lineTo(cx - 4, cy - 11 + i * 7); c.stroke();
      c.beginPath(); c.moveTo(cx + 5, cy - 11 + i * 7); c.lineTo(cx + 15, cy - 11 + i * 7); c.stroke();
    }
  } else if (who === 'Petrel') {
    c.fillStyle = '#2e5878'; c.fillRect(x, cy + 8, size, size / 2);
    poly(c, [[cx - 24, cy + 8], [cx + 26, cy + 8], [cx + 18, cy + 18], [cx - 16, cy + 18]], '#101c2c');
    c.fillStyle = '#e8e2d2'; c.fillRect(cx - 12, cy - 6, 22, 14);
    c.fillStyle = '#b5452f'; c.fillRect(cx + 2, cy - 20, 8, 15);
    for (let i = 0; i < 4; i++) ellipse(c, cx - 16 + i * 11, cy + 13, 2.2, 2.2, '#ffd98a');
  } else {
    // Narrator: the lighthouse itself, beam sweeping
    poly(c, [[cx - 11, y + size], [cx - 6, cy - 12], [cx + 6, cy - 12], [cx + 11, y + size]], '#ddd6c4');
    poly(c, [[cx - 8.4, cy + 2], [cx + 8.4, cy + 2], [cx + 9.6, cy + 13], [cx - 9.6, cy + 13]], '#b5452f');
    rr(c, cx - 8, cy - 24, 16, 13, 2); c.fillStyle = '#ffd98a'; c.fill();
    poly(c, [[cx - 10, cy - 24], [cx + 10, cy - 24], [cx, cy - 33]], '#33404f');
    glow(c, cx, cy - 17, 30, 'rgba(255,205,110,0.95)', 0.8);
    poly(c, [[cx + 6, cy - 20], [x + size, cy - 30], [x + size, cy - 4], [cx + 6, cy - 14]], 'rgba(255,226,150,0.35)');
  }
  c.restore();
  c.strokeStyle = 'rgba(240,210,160,0.65)'; c.lineWidth = 2;
  rr(c, x, y, size, size, 9); c.stroke();
}
