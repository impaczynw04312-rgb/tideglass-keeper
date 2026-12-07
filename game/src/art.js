// Tideglass art: all four scenes — cottage, lamp room, storm jetty and the
// boathouse chart room —
// are painted fresh every frame on canvas: layered gradients, seeded brush
// strokes and animated weather, fire, lightning and sea. No image files; the
// whole look is code, deterministic per frame so nothing flickers.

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

// Periodic lightning: a double flash and a forked bolt, purely a function of
// time so staged screenshots can freeze the strike.
function lightning(c, t, x, y, w, h) {
  const phase = t % 7;
  if (phase > 0.34) return;
  const flash = phase < 0.1 ? 0.34 : phase < 0.18 ? 0.08 : phase < 0.28 ? 0.26 : 0.05;
  c.fillStyle = `rgba(214,228,255,${flash})`;
  c.fillRect(x, y, w, h);
  if (phase > 0.28) return;
  const bx = x + w * (0.3 + ((Math.floor(t / 7) * 37) % 40) / 100);
  c.save();
  c.strokeStyle = 'rgba(240,246,255,0.95)';
  c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round';
  c.shadowColor = 'rgba(170,200,255,0.9)'; c.shadowBlur = 14;
  c.beginPath();
  let px = bx, py = y + 4;
  c.moveTo(px, py);
  const segs = [[14, 26], [-9, 24], [17, 28], [-6, 26], [11, 30]];
  for (const [dx, dy] of segs) { px += dx * (w / 700); py += dy * (h / 300); c.lineTo(px, py); }
  c.stroke();
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(bx + 8, y + h * 0.3); c.lineTo(bx + 34 * (w / 700), y + h * 0.46); c.lineTo(bx + 26 * (w / 700), y + h * 0.58);
  c.stroke();
  c.restore();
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
  lightning(c, t, x, y, w, h * 0.62);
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

  // kettle steaming on the hearth, herbs drying from the beam, book stack
  ellipse(c, 196, 326, 17, 13, '#33404f');
  poly(c, [[182, 320], [168, 308], [176, 318]], '#33404f');
  c.strokeStyle = '#26303c'; c.lineWidth = 3.4; c.lineCap = 'round';
  c.beginPath(); c.arc(196, 314, 12, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  c.strokeStyle = 'rgba(238,244,250,0.75)'; c.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    const sx3 = 188 + i * 8, sway = Math.sin(t * 2.2 + i * 1.8) * 3;
    c.moveTo(sx3, 306);
    c.quadraticCurveTo(sx3 + sway, 292, sx3 - sway, 278);
    c.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const hx = 458 + i * 36;
    c.strokeStyle = 'rgba(60,44,28,0.9)'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(hx, 50); c.lineTo(hx, 66); c.stroke();
    c.strokeStyle = '#5d7a4a'; c.lineWidth = 2.6;
    for (let j = 0; j < 5; j++) {
      c.beginPath(); c.moveTo(hx, 66);
      c.quadraticCurveTo(hx - 8 + j * 4, 80, hx - 11 + j * 5.5, 92 + (j % 2) * 5);
      c.stroke();
    }
  }
  const bookCols = ['#8a4a3a', '#37506b', '#5d6b3a'];
  bookCols.forEach((col, i) => {
    rr(c, 300 - i * 3, 322 - i * 11, 44 - i * 5, 10, 2);
    c.fillStyle = col; c.fill();
    c.fillStyle = 'rgba(240,230,205,0.8)'; c.fillRect(304 - i * 3, 325 - i * 11, 30 - i * 5, 2.4);
  });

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

  // the wireless set on its table under the window: glowing valves, a lit
  // tuning dial, speaker grille, headphones and the signal log
  c.fillStyle = '#4a3220'; rr(c, 850, 302, 156, 10, 3); c.fill();
  c.fillRect(860, 312, 10, 26); c.fillRect(986, 312, 10, 26);
  c.strokeStyle = 'rgba(220,228,238,0.85)'; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(884, 268); c.lineTo(852, 196); c.stroke();
  ellipse(c, 852, 195, 3, 3, '#e8eef5');
  const radioBody = grad(c, 0, 264, 0, 304, [[0, '#6b4a2e'], [1, '#4e3421']]);
  rr(c, 858, 264, 104, 40, 7); c.fillStyle = radioBody; c.fill();
  c.strokeStyle = '#2c1c10'; c.lineWidth = 2.4; rr(c, 858, 264, 104, 40, 7); c.stroke();
  // speaker grille
  c.fillStyle = '#33241a'; rr(c, 866, 271, 34, 27, 4); c.fill();
  c.strokeStyle = 'rgba(232,210,170,0.65)'; c.lineWidth = 1.7;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(870 + i * 7, 273); c.lineTo(870 + i * 7, 296); c.stroke(); }
  // tuning dial with needle, warm as a coal
  glow(c, 931, 280, 30, 'rgba(255,190,90,0.95)', 0.65 + 0.12 * Math.sin(t * 3.1));
  rr(c, 908, 271, 46, 17, 3); c.fillStyle = '#f2c96a'; c.fill();
  c.strokeStyle = '#7a5c26'; c.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(913 + i * 7.4, 284); c.lineTo(913 + i * 7.4, 279 - (i % 2) * 3); c.stroke(); }
  c.strokeStyle = '#b5452f'; c.lineWidth = 2;
  const needleX = 922 + Math.sin(t * 0.9) * 9;
  c.beginPath(); c.moveTo(needleX, 272); c.lineTo(needleX, 287); c.stroke();
  c.fillStyle = '#5d4a22'; c.font = '700 7.5px Georgia, serif'; c.textAlign = 'center';
  c.fillText('PETREL · 2182', 931, 297);
  ellipse(c, 916, 296, 5, 5, '#2c2c33'); ellipse(c, 944, 296, 5, 5, '#2c2c33');
  ellipse(c, 916, 296, 2, 2, '#c9a24d'); ellipse(c, 944, 296, 2, 2, '#c9a24d');
  // valves peeking over the top, headphones on a hook, signal log + pencil
  for (let i = 0; i < 3; i++) {
    glow(c, 922 + i * 15, 262, 11, 'rgba(255,170,70,0.95)', 0.7);
    rr(c, 918 + i * 15, 254, 8, 11, 3.4); c.fillStyle = 'rgba(255,205,120,0.9)'; c.fill();
  }
  c.strokeStyle = '#2c2c33'; c.lineWidth = 3.4;
  c.beginPath(); c.arc(982, 286, 13, Math.PI * 0.9, Math.PI * 2.05); c.stroke();
  rr(c, 966, 282, 8, 15, 3); c.fillStyle = '#3a3f4a'; c.fill();
  rr(c, 990, 282, 8, 15, 3); c.fill();
  c.save(); c.translate(884, 326); c.rotate(-0.05);
  rr(c, -26, -9, 52, 18, 2); c.fillStyle = '#efe6d0'; c.fill();
  c.strokeStyle = 'rgba(90,70,50,0.7)'; c.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-21, -4 + i * 5); c.lineTo(12 - i * 6, -4 + i * 5); c.stroke(); }
  c.restore();
  c.strokeStyle = '#e79a26'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(916, 332); c.lineTo(938, 322); c.stroke();
  sparkle(c, 931, 262, t, 3.4);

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

// ------------------------------------------------------------ the storm jetty
// Outside at last: the tower behind you, the pier under your boots, the
// channel buoy and flare crate waiting, and the Petrel swinging toward the
// rocks with every light she has. Rain, gulls, lightning, breaking seas.
export function drawJetty(c, t, s) {
  const top = SCENE_TOP, bot = SCENE_BOTTOM;
  const f = s.flags;
  // storm sky
  c.fillStyle = grad(c, 0, top, 0, 260, [[0, '#141f38'], [0.55, '#24365a'], [1, '#3a5a7d']]);
  c.fillRect(0, top, 1280, 260 - top);
  glow(c, 1052, 92, 74, 'rgba(220,232,255,0.85)', 0.45);
  ellipse(c, 1052, 92, 24, 24, '#e8eef7');
  ellipse(c, 1042, 86, 19, 19, 'rgba(190,205,228,0.55)');
  const rc = rng(149);
  for (let i = 0; i < 11; i++) {
    const cx = ((rc() * 1400 + t * (16 + i * 3)) % 1480) - 100;
    const cy = 48 + rc() * 92;
    ellipse(c, cx, cy, 62 + rc() * 58, 15 + rc() * 10, 'rgba(13,20,38,0.82)');
    ellipse(c, cx + 40, cy + 7, 46, 11, 'rgba(20,30,52,0.78)');
    ellipse(c, cx - 30, cy + 10, 38, 9, 'rgba(28,40,66,0.7)');
  }
  lightning(c, t, 0, top, 1280, 250);
  // distant headland and the far shore lights
  poly(c, [[330, 244], [520, 214], [700, 238], [760, 250], [330, 252]], '#1c2c46');
  for (let i = 0; i < 6; i++) {
    glow(c, 430 + i * 44, 240 - (i % 3) * 5, 8, 'rgba(255,205,120,0.9)', 0.65);
    ellipse(c, 430 + i * 44, 240 - (i % 3) * 5, 1.9, 1.9, '#ffd98a');
  }
  // the sea, heaving
  c.fillStyle = grad(c, 0, 244, 0, bot, [[0, '#2e5878'], [0.5, '#1d4062'], [1, '#0f2742']]);
  c.fillRect(0, 244, 1280, bot - 244);
  c.lineCap = 'round';
  for (let row = 0; row < 7; row++) {
    const wy = 254 + row * 19;
    c.strokeStyle = 'rgba(205,228,245,0.55)';
    c.lineWidth = 1.6 + row * 0.55;
    c.globalAlpha = 0.22 + row * 0.11;
    c.beginPath();
    for (let px = 240; px <= 1280; px += 10) {
      const yy = wy + Math.sin(px * 0.032 + t * (1.9 + row * 0.35) + row * 2.3) * (2.4 + row * 0.9);
      if (px === 240) c.moveTo(px, yy); else c.lineTo(px, yy);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
  // whitecaps bursting
  const rw = rng(151);
  c.fillStyle = 'rgba(232,244,252,0.8)';
  for (let i = 0; i < 26; i++) {
    const wx = 330 + rw() * 920;
    const wy = 258 + rw() * 112 + Math.sin(t * 2 + i * 1.7) * 3;
    c.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.6 + i));
    ellipse(c, wx, wy, 9 + rw() * 15, 2.2 + rw() * 2, 'rgba(232,244,252,0.8)');
  }
  c.globalAlpha = 1;

  // THE PETREL, big and close now, pitching toward the rocks
  const shipX = 905 + s.ship * 130;
  const shipY = 248 + Math.sin(t * 1.25) * 5;
  c.save();
  c.translate(shipX, shipY);
  c.rotate(Math.sin(t * 1.25 + 0.6) * 0.035);
  // funnel smoke torn sideways by the gale
  for (let i = 0; i < 6; i++) {
    const smx = 38 - i * 26 - ((t * 30 + i * 17) % 22);
    ellipse(c, smx, -96 - i * 7, 13 + i * 5, 7 + i * 2.4, `rgba(160,172,188,${0.34 - i * 0.045})`);
  }
  poly(c, [[-148, 0], [158, 0], [128, 34], [-112, 34]], '#0d1826');
  poly(c, [[-148, 0], [158, 0], [150, 9], [-140, 9]], '#7e2f22');
  c.fillStyle = '#e8e2d2'; c.fillRect(-72, -42, 128, 42);
  c.fillStyle = '#cbbfa4'; c.fillRect(-72, -42, 128, 7);
  for (let i = 0; i < 6; i++) {
    glow(c, -56 + i * 20, -22, 11, 'rgba(255,196,92,0.95)', 0.8);
    rr(c, -61 + i * 20, -27, 10, 11, 2); c.fillStyle = '#ffd98a'; c.fill();
  }
  c.fillStyle = '#b5452f'; c.fillRect(30, -88, 30, 48);
  c.fillStyle = '#2b2b33'; c.fillRect(30, -88, 30, 11);
  c.fillStyle = '#e8e2d2'; c.font = '700 13px Georgia, serif'; c.textAlign = 'center';
  c.fillText('PETREL', 45, -58);
  c.strokeStyle = '#0d1624'; c.lineWidth = 4.4;
  c.beginPath(); c.moveTo(-112, 0); c.lineTo(-112, -104); c.moveTo(118, 0); c.lineTo(118, -84); c.stroke();
  c.lineWidth = 1.8; c.strokeStyle = 'rgba(13,22,36,0.75)';
  c.beginPath();
  c.moveTo(-112, -104); c.lineTo(30, -86); c.moveTo(118, -84); c.lineTo(60, -86);
  c.moveTo(-112, -104); c.lineTo(-146, -2); c.moveTo(118, -84); c.lineTo(154, -2);
  c.stroke();
  glow(c, -112, -108, 15, 'rgba(255,110,80,0.95)', 0.9);
  ellipse(c, -112, -108, 4, 4, '#ff9a7a');
  glow(c, 118, -88, 13, 'rgba(120,255,170,0.9)', 0.85);
  ellipse(c, 118, -88, 3.6, 3.6, '#8affb0');
  for (let i = 0; i < 8; i++) {
    glow(c, -104 + i * 29, 17, 10, 'rgba(255,196,92,0.9)', 0.75);
    ellipse(c, -104 + i * 29, 17, 3.4, 3.4, '#ffd98a');
  }
  // lifeboat and crates on deck, mail sacks under tarpaulin
  poly(c, [[-104, -44], [-40, -44], [-50, -32], [-94, -32]], '#8a6544');
  poly(c, [[66, -40], [116, -40], [108, -14], [72, -14]], '#4a5d50');
  c.restore();
  // bow wave and foam at her waterline
  const foamP = 0.5 + 0.5 * Math.sin(t * 2.4);
  c.fillStyle = `rgba(232,244,252,${0.4 + foamP * 0.4})`;
  ellipse(c, shipX + 128, shipY + 36, 44 + foamP * 16, 6, c.fillStyle);
  ellipse(c, shipX - 60, shipY + 40, 74, 5, c.fillStyle);
  if (f.lit) {
    const bg = c.createLinearGradient(196, 92, shipX, shipY - 30);
    bg.addColorStop(0, 'rgba(255,226,150,0.5)');
    bg.addColorStop(1, 'rgba(255,226,150,0.04)');
    poly(c, [[196, 82], [shipX - 40, shipY - 78], [shipX + 90, shipY + 26], [196, 104]], bg);
  }
  if (f.signalled) {
    // the red flare still burning over the channel
    const fx2 = 852, fy2 = 84 + Math.sin(t * 1.1) * 3;
    glow(c, fx2, fy2, 120, 'rgba(255,80,55,0.95)', 0.8);
    ellipse(c, fx2, fy2, 7, 7, '#fff0e0');
    ellipse(c, fx2, fy2, 13, 13, 'rgba(255,110,70,0.75)');
    c.strokeStyle = 'rgba(255,150,110,0.55)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(788, 150); c.quadraticCurveTo(816, 112, fx2 - 6, fy2 + 8); c.stroke();
    for (let i = 0; i < 7; i++) {
      ellipse(c, fx2 - 12 - i * 9, fy2 + 12 + i * 8, 5 + i * 1.6, 3.4 + i, `rgba(200,170,165,${0.3 - i * 0.035})`);
    }
  }

  // rocks the ship must not meet, foam bursting over them
  poly(c, [[1086, bot], [1128, 292], [1186, 322], [1244, 288], [1280, 316], [1280, bot]], '#0c1726');
  poly(c, [[1128, 292], [1162, 330], [1108, 344]], '#16283e');
  poly(c, [[964, bot], [1006, 326], [1052, bot]], '#10203a');
  c.fillStyle = `rgba(232,244,252,${0.35 + foamP * 0.45})`;
  ellipse(c, 1156, 318, 40 + foamP * 18, 7, c.fillStyle);
  ellipse(c, 1012, 342, 30 + foamP * 12, 5.4, c.fillStyle);
  for (let i = 0; i < 10; i++) {
    const spx = 1120 + ((i * 41 + t * 60) % 130);
    const spy = 314 - ((i * 29 + t * 46) % 44);
    ellipse(c, spx, spy, 2.2, 2.2, 'rgba(232,244,252,0.85)');
  }

  // THE TOWER, striped and streaming with rain
  c.save();
  c.beginPath();
  c.moveTo(96, 346); c.lineTo(118, 118); c.lineTo(192, 118); c.lineTo(214, 346);
  c.closePath(); c.clip();
  c.fillStyle = '#ddd6c4'; c.fillRect(90, 110, 130, 240);
  c.fillStyle = '#b5452f';
  c.fillRect(90, 152, 130, 42); c.fillRect(90, 238, 130, 44);
  brush(c, 90, 110, 130, 240, 157, ['#efe8d6', '#c4bba2', '#9c3a28'], 70, 20);
  const shade = c.createLinearGradient(96, 0, 214, 0);
  shade.addColorStop(0, 'rgba(10,16,30,0.42)');
  shade.addColorStop(0.45, 'rgba(10,16,30,0)');
  shade.addColorStop(1, 'rgba(10,16,30,0.5)');
  c.fillStyle = shade; c.fillRect(90, 110, 130, 240);
  c.restore();
  c.strokeStyle = 'rgba(16,24,40,0.65)'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(96, 346); c.lineTo(118, 118); c.lineTo(192, 118); c.lineTo(214, 346); c.stroke();
  // tower windows, one lit
  for (const [wx, wy, litWin] of [[146, 176, true], [150, 262, false]]) {
    rr(c, wx, wy, 17, 24, 7);
    c.fillStyle = litWin ? '#ffd98a' : '#22344f'; c.fill();
    if (litWin) glow(c, wx + 8, wy + 12, 30, 'rgba(255,205,110,0.95)', 0.7);
    c.strokeStyle = '#3a2c1c'; c.lineWidth = 2.6; rr(c, wx, wy, 17, 24, 7); c.stroke();
  }
  // gallery, lamp room, roof
  c.fillStyle = '#2c3038'; rr(c, 104, 106, 102, 13, 3); c.fill();
  c.strokeStyle = '#1c2129'; c.lineWidth = 2.6;
  for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(110 + i * 11.5, 106); c.lineTo(110 + i * 11.5, 88); c.stroke(); }
  c.beginPath(); c.moveTo(106, 88); c.lineTo(204, 88); c.stroke();
  rr(c, 124, 58, 62, 50, 4);
  c.fillStyle = f.lit ? '#ffe9b0' : '#37506b'; c.fill();
  if (f.lit) glow(c, 155, 83, 150, 'rgba(255,215,130,0.95)', 0.9);
  else glow(c, 155, 83, 44, 'rgba(255,205,110,0.8)', 0.32);
  c.strokeStyle = '#1c2129'; c.lineWidth = 3.4; rr(c, 124, 58, 62, 50, 4); c.stroke();
  c.lineWidth = 2.4;
  for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(124 + i * 15.5, 58); c.lineTo(124 + i * 15.5, 108); c.stroke(); }
  ellipse(c, 155, 84, 13, 17, f.lit ? '#fff8e0' : '#5d7a8a');
  poly(c, [[116, 60], [194, 60], [155, 30]], '#26303c');
  ellipse(c, 155, 28, 5, 5, '#c9a24d');
  c.strokeStyle = 'rgba(220,232,248,0.8)'; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(155, 28); c.lineTo(155, 12); c.stroke();
  // keeper's cottage annex with lit windows and chimney smoke
  c.fillStyle = '#4e3a2c'; rr(c, 206, 262, 128, 84, 4); c.fill();
  brush(c, 206, 262, 128, 84, 163, ['#5d4836', '#3c2c20'], 34, 18);
  poly(c, [[196, 264], [270, 226], [344, 264]], '#2c3444');
  c.fillStyle = '#3a3f4a'; c.fillRect(306, 218, 17, 34);
  for (let i = 0; i < 5; i++) {
    ellipse(c, 314 - i * 17 - ((t * 22 + i * 13) % 16), 210 - i * 9, 8 + i * 3.4, 5 + i * 1.8, `rgba(175,185,200,${0.36 - i * 0.06})`);
  }
  for (const wx of [216, 298]) {
    glow(c, wx + 15, 300, 36, 'rgba(255,205,110,0.95)', 0.72);
    rr(c, wx, 284, 30, 32, 3); c.fillStyle = '#ffd98a'; c.fill();
    c.strokeStyle = '#2c1c10'; c.lineWidth = 3; rr(c, wx, 284, 30, 32, 3); c.stroke();
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(wx + 15, 284); c.lineTo(wx + 15, 316); c.moveTo(wx, 300); c.lineTo(wx + 30, 300); c.stroke();
  }
  // boathouse door in the annex: tarred twine and the chart room within
  c.fillStyle = '#241708';
  c.beginPath();
  c.moveTo(250, 346); c.lineTo(250, 292);
  c.quadraticCurveTo(250, 272, 270, 272);
  c.quadraticCurveTo(290, 272, 290, 292);
  c.lineTo(290, 346); c.closePath(); c.fill();
  c.fillStyle = '#4e6b5a';
  c.beginPath();
  c.moveTo(255, 346); c.lineTo(255, 294);
  c.quadraticCurveTo(255, 277, 270, 277);
  c.quadraticCurveTo(285, 277, 285, 294);
  c.lineTo(285, 346); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(20,32,24,0.7)'; c.lineWidth = 2;
  for (const px of [262, 270, 278]) { c.beginPath(); c.moveTo(px, 282); c.lineTo(px, 346); c.stroke(); }
  ellipse(c, 270, 300, 8, 10, '#ffd98a');
  glow(c, 270, 300, 30, 'rgba(255,190,90,0.95)', 0.7);
  ellipse(c, 281, 322, 3.6, 3.6, '#c9a24d');
  rr(c, 238, 252, 64, 17, 3); c.fillStyle = '#e9dfc6'; c.fill();
  c.strokeStyle = '#5d4a22'; c.lineWidth = 2; rr(c, 238, 252, 64, 17, 3); c.stroke();
  c.fillStyle = '#37506b'; c.font = '700 9.5px Georgia, serif'; c.textAlign = 'center';
  c.fillText('BOATHOUSE', 270, 264);
  sparkle(c, 288, 284, t, 3.1);
  // the lighthouse door, lantern beside it
  c.fillStyle = '#2c1c10';
  c.beginPath();
  c.moveTo(124, 346); c.lineTo(124, 272);
  c.quadraticCurveTo(124, 244, 150, 244);
  c.quadraticCurveTo(176, 244, 176, 272);
  c.lineTo(176, 346); c.closePath(); c.fill();
  c.fillStyle = '#5d4128';
  c.beginPath();
  c.moveTo(131, 346); c.lineTo(131, 274);
  c.quadraticCurveTo(131, 251, 150, 251);
  c.quadraticCurveTo(169, 251, 169, 274);
  c.lineTo(169, 346); c.closePath(); c.fill();
  ellipse(c, 150, 282, 9, 12, '#f0aa2e');
  glow(c, 150, 282, 26, 'rgba(255,190,90,0.95)', 0.65);
  ellipse(c, 163, 312, 4, 4, '#c9a24d');
  glow(c, 196, 272, 40, 'rgba(255,190,90,0.95)', 0.7);
  rr(c, 188, 260, 16, 24, 3); c.fillStyle = '#3f4a3a'; c.fill();
  rr(c, 192, 264, 8, 15, 2); c.fillStyle = '#ffd98a'; c.fill();
  // cliff grass and rocks at the tower foot
  poly(c, [[0, bot], [0, 318], [90, 330], [210, 340], [330, 346], [330, bot]], '#22301f');
  const rg = rng(167);
  c.strokeStyle = '#4a6b3a'; c.lineWidth = 2.2; c.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    const gx = rg() * 320, gy = 336 + rg() * 44, bend = Math.sin(t * 3 + i) * 3 - 5;
    c.beginPath(); c.moveTo(gx, gy); c.quadraticCurveTo(gx + bend, gy - 9, gx + bend * 1.7, gy - 15); c.stroke();
  }

  // THE PIER: wet planks, rope rail, bollards, puddles holding the sky
  poly(c, [[252, bot], [368, 320], [1010, 320], [1146, bot]], '#4a3826');
  brush(c, 300, 320, 760, 66, 173, ['#5d4832', '#382818', '#6b543a'], 80, 30);
  c.strokeStyle = 'rgba(24,16,9,0.65)'; c.lineWidth = 2.2;
  for (let i = 0; i <= 12; i++) {
    const px = 368 + i * 53.5;
    c.beginPath(); c.moveTo(px, 320); c.lineTo(px + (px - 680) * 0.22, bot); c.stroke();
  }
  c.beginPath(); c.moveTo(330, 342); c.lineTo(1062, 342); c.moveTo(292, 364); c.lineTo(1106, 364); c.stroke();
  for (const [px, py, pw] of [[520, 350, 64], [742, 360, 84], [928, 348, 56]]) {
    ellipse(c, px, py, pw, 6.5, 'rgba(150,185,220,0.34)');
    ellipse(c, px - pw * 0.3, py - 1, pw * 0.4, 2.6, 'rgba(220,238,252,0.4)');
  }
  // posts dropping into the sea, rope rail sagging between them
  const railPosts = [392, 540, 688, 836, 984];
  c.strokeStyle = '#2e2114'; c.lineWidth = 7; c.lineCap = 'round';
  for (const px of railPosts) { c.beginPath(); c.moveTo(px, 288); c.lineTo(px, 356); c.stroke(); }
  c.strokeStyle = '#a67c44'; c.lineWidth = 3.4;
  for (let i = 0; i < railPosts.length - 1; i++) {
    c.beginPath();
    c.moveTo(railPosts[i], 292);
    c.quadraticCurveTo((railPosts[i] + railPosts[i + 1]) / 2, 306 + Math.sin(t * 2.1 + i) * 1.6, railPosts[i + 1], 292);
    c.stroke();
  }
  for (const px of [466, 764, 918]) {
    c.fillStyle = '#26303c'; rr(c, px, 330, 17, 26, 4); c.fill();
    ellipse(c, px + 8.5, 330, 10.5, 4.6, '#3a4656');
  }
  // tide gauge board on the first post
  rr(c, 374, 252, 34, 62, 3); c.fillStyle = '#e9dfc6'; c.fill();
  c.strokeStyle = '#5d4a22'; c.lineWidth = 2.2; rr(c, 374, 252, 34, 62, 3); c.stroke();
  c.fillStyle = '#37506b'; c.font = '700 8.5px Georgia, serif'; c.textAlign = 'center';
  c.fillText('TIDE', 391, 264);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i === 4 ? '#b5452f' : '#37506b';
    c.fillRect(380, 272 + i * 8, i % 2 ? 13 : 22, 2.6);
  }
  c.fillStyle = '#b5452f'; c.font = '700 8px Georgia, serif';
  c.fillText('MIDNIGHT', 391, 310);

  // flare crate, barrels and the jetty sign
  c.fillStyle = '#5d4128'; rr(c, 416, 282, 76, 58, 4); c.fill();
  brush(c, 416, 282, 76, 58, 179, ['#755433', '#43301d'], 26, 16);
  c.strokeStyle = 'rgba(30,20,11,0.7)'; c.lineWidth = 2.6;
  rr(c, 416, 282, 76, 58, 4); c.stroke();
  c.beginPath(); c.moveTo(416, 282); c.lineTo(492, 340); c.moveTo(492, 282); c.lineTo(416, 340); c.stroke();
  rr(c, 428, 298, 52, 24, 2); c.fillStyle = '#e9dfc6'; c.fill();
  c.fillStyle = '#b5452f'; c.font = '700 13px Georgia, serif'; c.textAlign = 'center';
  c.fillText('FLARE', 454, 310);
  c.font = '700 8px Georgia, serif'; c.fillStyle = '#6b5a40';
  c.fillText('KEEP DRY', 454, 320);
  if (!f.gotFlare) {
    c.save(); c.translate(478, 272); c.rotate(0.42);
    drawItemIcon(c, 'flare', 0, 0, 0.95);
    c.restore();
    sparkle(c, 492, 252, t, 1.1);
  }
  for (const bx of [508, 540]) {
    const barrel = grad(c, bx, 0, bx + 30, 0, [[0, '#5d6b74'], [0.45, '#8494a0'], [1, '#47545e']]);
    rr(c, bx, 296, 30, 46, 6); c.fillStyle = barrel; c.fill();
    c.strokeStyle = 'rgba(28,36,44,0.65)'; c.lineWidth = 2.6;
    for (const yy of [308, 324]) { c.beginPath(); c.moveTo(bx, yy); c.lineTo(bx + 30, yy); c.stroke(); }
  }
  c.fillStyle = '#3d2817'; c.fillRect(356, 250, 8, 92);
  c.save(); c.translate(360, 258); c.rotate(-0.03);
  rr(c, -6, -13, 118, 27, 3); c.fillStyle = '#e9dfc6'; c.fill();
  c.strokeStyle = '#5d4a22'; c.lineWidth = 2.2; rr(c, -6, -13, 118, 27, 3); c.stroke();
  c.fillStyle = '#37506b'; c.font = '700 11.5px Georgia, serif'; c.textAlign = 'center';
  c.fillText('CHANNEL →', 53, 5);
  c.restore();

  // the channel buoy: on the pier with its rope, or riding the safe water
  if (!f.buoyLaunched) {
    c.strokeStyle = '#a67c44'; c.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.ellipse(596, 334 - i * 7, 32 - i * 4.5, 8.5, 0, 0, Math.PI * 2); c.stroke();
    }
    const bob = Math.sin(t * 1.8) * 1.2;
    poly(c, [[612, 338], [628, 282 + bob], [668, 282 + bob], [686, 338]], '#c85a2e');
    poly(c, [[621, 310 + bob * 0.6], [677, 310 + bob * 0.6], [682, 326], [616, 326]], '#e8e2d2');
    c.fillStyle = '#8a3a1c'; c.font = '700 11px Georgia, serif'; c.textAlign = 'center';
    c.fillText('CHANNEL', 649, 300 + bob);
    c.strokeStyle = '#3a3f4a'; c.lineWidth = 4.4;
    c.beginPath(); c.moveTo(649, 282 + bob); c.lineTo(649, 248 + bob); c.stroke();
    glow(c, 649, 242 + bob, 26, 'rgba(255,205,110,0.95)', 0.75);
    ellipse(c, 649, 242 + bob, 6, 7.5, '#ffd98a');
    ellipse(c, 649, 262 + bob, 8, 6, '#c9a24d');
    sparkle(c, 676, 272, t, 2.2);
  } else {
    const bobY = 300 + Math.sin(t * 1.7) * 4.5;
    const tilt = Math.sin(t * 1.7 + 0.5) * 0.09;
    c.strokeStyle = 'rgba(166,124,68,0.9)'; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(772, 334); c.quadraticCurveTo(716, 330, 668, bobY + 26); c.stroke();
    c.save(); c.translate(648, bobY); c.rotate(tilt);
    poly(c, [[-38, 30], [-24, -14], [24, -14], [38, 30]], '#c85a2e');
    poly(c, [[-30, 6], [30, 6], [34, 19], [-34, 19]], '#e8e2d2');
    c.fillStyle = '#7e3418'; c.font = '700 10px Georgia, serif'; c.textAlign = 'center';
    c.fillText('CHANNEL', 0, -2);
    ellipse(c, 0, 30, 38, 6, 'rgba(90,40,18,0.55)');
    c.strokeStyle = '#3a3f4a'; c.lineWidth = 4.4;
    c.beginPath(); c.moveTo(0, -16); c.lineTo(0, -48); c.stroke();
    const blink = (t % 1.6) < 0.9;
    if (blink) glow(c, 0, -54, 34, 'rgba(255,205,110,0.95)', 0.95);
    ellipse(c, 0, -54, 6.5, 8, blink ? '#ffe9b0' : '#8a6a2c');
    ellipse(c, 0, -34, 8.5, 6.5, '#c9a24d');
    c.restore();
    c.fillStyle = `rgba(232,244,252,${0.35 + foamP * 0.4})`;
    ellipse(c, 648, bobY + 34, 42 + foamP * 12, 5.4, c.fillStyle);
  }

  // THE SIGNAL POST at the pier's end: lantern, halyard flags, ladder
  c.fillStyle = '#2e2114'; c.fillRect(786, 152, 11, 192);
  c.fillRect(752, 168, 80, 8);
  c.strokeStyle = 'rgba(220,228,238,0.7)'; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(758, 176); c.lineTo(758, 252); c.stroke();
  const flagCols = ['#b5452f', '#e8e2d2', '#37506b', '#e79a26'];
  for (let i = 0; i < 4; i++) {
    const fy = 182 + i * 19, wave = Math.sin(t * 4.4 + i * 1.6) * 4;
    poly(c, [[758, fy], [758 - 26 - wave, fy + 5], [758, fy + 13]], flagCols[i]);
  }
  glow(c, 812, 196, 46, f.signalled ? 'rgba(255,110,70,0.95)' : 'rgba(120,255,170,0.8)', 0.75);
  rr(c, 800, 182, 24, 30, 4); c.fillStyle = '#26303c'; c.fill();
  rr(c, 804, 186, 16, 21, 3); c.fillStyle = f.signalled ? '#ff8a5a' : '#7ae8a8'; c.fill();
  poly(c, [[798, 184], [826, 184], [812, 170]], '#1c2733');
  c.strokeStyle = '#3a2c1c'; c.lineWidth = 3;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(786, 236 + i * 17); c.lineTo(797, 236 + i * 17); c.stroke(); }
  rr(c, 764, 300, 56, 24, 3); c.fillStyle = '#e9dfc6'; c.fill();
  c.fillStyle = '#37506b'; c.font = '700 10.5px Georgia, serif'; c.textAlign = 'center';
  c.fillText('SIGNAL', 792, 316);
  sparkle(c, 812, 172, t, 0.4);

  // storm gulls riding the gale
  for (let i = 0; i < 5; i++) {
    const gx = 300 + i * 58 + Math.sin(t * 0.7 + i * 1.9) * 26;
    const gy = 104 + (i % 3) * 26 + Math.cos(t * 0.9 + i * 2.3) * 9;
    const flap = Math.sin(t * 6.4 + i * 1.7) * 9;
    c.save(); c.translate(gx, gy);
    ellipse(c, 0, 0, 13, 6, '#dfe6ec');
    ellipse(c, 12, -3, 5.4, 4.8, '#eef2f5');
    poly(c, [[16, -4], [24, -2], [16, 0]], '#e79a26');
    ellipse(c, 13, -4.4, 1.3, 1.3, '#26303c');
    c.strokeStyle = '#b9c6d2'; c.lineWidth = 4.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-2, -2); c.quadraticCurveTo(-14, -10 - flap, -26, -6 - flap * 1.5); c.stroke();
    c.strokeStyle = '#93a8ba';
    c.beginPath(); c.moveTo(2, -1); c.quadraticCurveTo(10, -12 - flap, 20, -14 - flap * 1.4); c.stroke();
    poly(c, [[-12, 0], [-22, -3], [-21, 3]], '#b9c6d2');
    c.restore();
  }

  // rain slanting hard across everything, wind streaks in it
  c.strokeStyle = 'rgba(190,215,240,0.42)';
  c.lineWidth = 1.2;
  const rr3 = rng(181);
  c.beginPath();
  for (let i = 0; i < 150; i++) {
    const rx = (rr3() * 1400 + t * 340) % 1400 - 60;
    const ry = top + ((rr3() * 360 + t * 520) % 360);
    c.moveTo(rx, ry); c.lineTo(rx - 7, ry + 15);
  }
  c.stroke();
  c.strokeStyle = 'rgba(220,238,252,0.2)';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i < 12; i++) {
    const wx = (i * 173 + t * 460) % 1500 - 110;
    const wy = 120 + (i * 47) % 200;
    c.moveTo(wx, wy); c.quadraticCurveTo(wx + 44, wy - 7, wx + 92, wy - 2);
  }
  c.stroke();
  vignette(c);
}

// ------------------------------------------------- the boathouse chart room
// Fourth scene, off the jetty annex: hanging rowboat, channel chart table,
// the great tide clock, shelves of keeper's stores — and the tarred twine
// the frayed buoy rope needs before it can be launched.
export function drawBoathouse(c, t, s) {
  const top = SCENE_TOP, bot = SCENE_BOTTOM;
  const f = s.flags;
  // stone-and-timber walls, sea-green with damp and lamplight
  c.fillStyle = grad(c, 0, top, 0, bot, [[0, '#33473f'], [0.55, '#3d5548'], [1, '#2a3b33']]);
  c.fillRect(0, top, 1280, bot - top);
  brush(c, 0, top, 1280, 250, 211, ['#4a6b58', '#26382f', '#55755f'], 100, 42);
  c.strokeStyle = 'rgba(18,30,24,0.55)'; c.lineWidth = 2.2;
  for (let i = 0; i < 5; i++) {
    c.beginPath(); c.moveTo(0, 92 + i * 50); c.lineTo(1280, 84 + i * 50); c.stroke();
    for (let j = 0; j < 9; j++) {
      const bx = ((j * 149 + i * 73) % 1280);
      c.beginPath(); c.moveTo(bx, 88 + i * 50); c.lineTo(bx, 136 + i * 50); c.stroke();
    }
  }
  // roof beams
  c.fillStyle = '#2e2114';
  for (const bx of [90, 380, 670, 960]) {
    c.save(); c.translate(bx, top); c.rotate(0.06);
    c.fillRect(-11, 0, 22, 74); c.restore();
  }
  c.fillRect(0, top, 1280, 15);
  brush(c, 0, top, 1280, 15, 213, ['#4a3826', '#1e1509'], 30, 24);
  // plank floor, puddles holding the lamplight, worn rug under the chart table
  c.fillStyle = grad(c, 0, 318, 0, bot, [[0, '#5d4832'], [1, '#382818']]);
  c.fillRect(0, 318, 1280, bot - 318);
  brush(c, 0, 318, 1280, 68, 217, ['#6b543a', '#2c1e10'], 70, 34);
  c.strokeStyle = 'rgba(24,16,9,0.6)'; c.lineWidth = 2.2;
  for (let i = 0; i <= 16; i++) { c.beginPath(); c.moveTo(i * 80, 318); c.lineTo(i * 80 - 26, bot); c.stroke(); }
  c.beginPath(); c.moveTo(0, 344); c.lineTo(1280, 344); c.moveTo(0, 366); c.lineTo(1280, 366); c.stroke();
  for (const [px, pw] of [[300, 74], [612, 92], [1086, 66]]) {
    ellipse(c, px, 356, pw, 6.5, 'rgba(150,205,205,0.30)');
    ellipse(c, px - pw * 0.3, 354, pw * 0.42, 2.6, 'rgba(230,245,240,0.38)');
  }
  rr(c, 756, 338, 290, 30, 6); c.fillStyle = '#7e3542'; c.fill();
  rr(c, 766, 343, 270, 20, 4); c.fillStyle = '#96505e'; c.fill();
  c.strokeStyle = '#e8c87a'; c.lineWidth = 2;
  rr(c, 766, 343, 270, 20, 4); c.stroke();
  c.fillStyle = 'rgba(232,200,122,0.8)';
  for (let i = 0; i < 9; i++) {
    const dx = 786 + i * 29;
    poly(c, [[dx, 346], [dx + 7, 353], [dx, 360], [dx - 7, 353]], 'rgba(232,200,122,0.8)');
  }

  // string lights sagging between the beams
  for (let span = 0; span < 4; span++) {
    const x0 = 30 + span * 320, x1 = x0 + 320;
    c.strokeStyle = 'rgba(24,18,10,0.85)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x0, 52);
    c.quadraticCurveTo((x0 + x1) / 2, 88, x1, 52); c.stroke();
    for (let i = 1; i < 7; i++) {
      const u = i / 7;
      const lx = x0 + (x1 - x0) * u;
      const ly = 52 + Math.sin(u * Math.PI) * 27 + Math.sin(t * 2 + span * 3 + i) * 1.4;
      glow(c, lx, ly + 7, 24, 'rgba(255,196,92,0.95)', 0.62);
      ellipse(c, lx, ly + 7, 3.6, 4.6, i % 2 ? '#ffd98a' : '#ffb37a');
    }
  }

  // arched door back to the jetty, porthole glowing with the storm
  c.fillStyle = '#1e1509';
  c.beginPath();
  c.moveTo(58, 346); c.lineTo(58, 168);
  c.quadraticCurveTo(58, 118, 112, 118);
  c.quadraticCurveTo(166, 118, 166, 168);
  c.lineTo(166, 346); c.closePath(); c.fill();
  c.fillStyle = '#4e6b5a';
  c.beginPath();
  c.moveTo(66, 346); c.lineTo(66, 170);
  c.quadraticCurveTo(66, 127, 112, 127);
  c.quadraticCurveTo(158, 127, 158, 170);
  c.lineTo(158, 346); c.closePath(); c.fill();
  brush(c, 66, 127, 92, 219, 223, ['#5d7f6b', '#3a5546'], 30, 18);
  c.strokeStyle = 'rgba(20,32,24,0.7)'; c.lineWidth = 2.4;
  for (const px of [89, 112, 135]) { c.beginPath(); c.moveTo(px, 140); c.lineTo(px, 346); c.stroke(); }
  seaView(c, 88, 152, 48, 58, t, s.ship, f.lit, 227);
  c.strokeStyle = '#c9a24d'; c.lineWidth = 4;
  c.beginPath(); c.ellipse(112, 181, 27, 32, 0, 0, Math.PI * 2); c.stroke();
  ellipse(c, 146, 272, 5, 5, '#c9a24d');
  rr(c, 74, 300, 76, 22, 3); c.fillStyle = '#e9dfc6'; c.fill();
  c.fillStyle = '#37506b'; c.font = '700 11px Georgia, serif'; c.textAlign = 'center';
  c.fillText('← JETTY', 112, 315);
  glow(c, 190, 150, 44, 'rgba(255,190,90,0.95)', 0.7);
  rr(c, 182, 136, 16, 26, 3); c.fillStyle = '#3f4a3a'; c.fill();
  rr(c, 186, 140, 8, 17, 2); c.fillStyle = '#ffd98a'; c.fill();

  // harbour window: the Petrel pitching toward the rocks
  seaView(c, 216, 84, 206, 168, t, s.ship, f.lit, 229);
  windowFrame(c, 216, 84, 206, 168);
  rr(c, 206, 252, 226, 12, 3); c.fillStyle = '#4a3220'; c.fill();
  // gull feather keepsake resting on the sill (glint drawn by the game)
  c.save(); c.translate(392, 246); c.rotate(-0.5);
  ellipse(c, 0, 0, 15, 4.2, '#eef2f5');
  c.strokeStyle = '#b9c6d2'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(-15, 0); c.lineTo(16, 0); c.stroke();
  c.restore();
  // barrels and coiled rope under the window
  for (const bx of [238, 276]) {
    const barrel = grad(c, bx, 0, bx + 34, 0, [[0, '#5d4832'], [0.45, '#7d6244'], [1, '#43301d']]);
    rr(c, bx, 282, 34, 60, 7); c.fillStyle = barrel; c.fill();
    c.strokeStyle = 'rgba(28,20,11,0.7)'; c.lineWidth = 3;
    for (const yy of [298, 320]) { c.beginPath(); c.moveTo(bx, yy); c.lineTo(bx + 34, yy); c.stroke(); }
  }
  c.strokeStyle = '#a67c44'; c.lineWidth = 5.4;
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.ellipse(372, 336 - i * 8, 36 - i * 5, 9, 0, 0, Math.PI * 2); c.stroke();
  }

  // THE HANGING ROWBOAT, named for the cat, swaying in its slings
  const sway = Math.sin(t * 0.9) * 0.016;
  c.save(); c.translate(604, 196); c.rotate(sway);
  c.strokeStyle = '#a67c44'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-118, -34); c.lineTo(-150, -148);
  c.moveTo(118, -34); c.lineTo(150, -148);
  c.moveTo(-30, -18); c.lineTo(-38, -148);
  c.moveTo(52, -18); c.lineTo(60, -148);
  c.stroke();
  for (const px of [-150, -38, 60, 150]) {
    ellipse(c, px, -146, 9, 9, '#3a3f4a');
    ellipse(c, px, -146, 3.6, 3.6, '#c9a24d');
  }
  const hull = grad(c, 0, -46, 0, 34, [[0, '#2e6f6a'], [0.55, '#25605b'], [1, '#173f3c']]);
  poly(c, [[-158, -40], [158, -40], [122, 26], [58, 40], [-58, 40], [-122, 26]], hull);
  poly(c, [[-158, -40], [158, -40], [150, -24], [-150, -24]], '#e8e2d2');
  poly(c, [[-138, 2], [138, 2], [128, 15], [-128, 15]], '#b5452f');
  brush(c, -150, -38, 300, 74, 233, ['#3a857e', '#173f3c', '#e8e2d2'], 40, 26);
  c.strokeStyle = 'rgba(14,34,32,0.75)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-158, -40); c.lineTo(-122, 26); c.lineTo(-58, 40);
  c.lineTo(58, 40); c.lineTo(122, 26); c.lineTo(158, -40); c.stroke();
  // thwarts, oars shipped inside, a coil of line and the bailer
  c.fillStyle = '#8a6544';
  rr(c, -96, -44, 52, 9, 3); c.fill();
  rr(c, -14, -44, 52, 9, 3); c.fill();
  rr(c, 66, -44, 52, 9, 3); c.fill();
  c.strokeStyle = '#a67c44'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(-128, -52); c.lineTo(96, -60); c.stroke();
  poly(c, [[96, -66], [132, -62], [98, -52]], '#c49a5e');
  c.beginPath(); c.moveTo(-110, -38); c.lineTo(112, -46); c.stroke();
  poly(c, [[112, -52], [146, -48], [114, -38]], '#c49a5e');
  c.strokeStyle = '#c9a24d'; c.lineWidth = 4;
  c.beginPath(); c.ellipse(22, -34, 20, 6.4, 0, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#e8e2d2'; c.font = '700 21px Georgia, serif'; c.textAlign = 'center';
  c.fillText('M I S O', 0, -4);
  c.font = 'italic 10.5px Georgia, serif'; c.fillStyle = '#cfe0d8';
  c.fillText('tender to the light · est. by cat', 0, 24);
  c.restore();
  // life ring and signal flags on the wall behind her
  c.strokeStyle = '#e8e2d2'; c.lineWidth = 13;
  c.beginPath(); c.arc(486, 128, 27, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#b5452f';
  for (let i = 0; i < 4; i++) {
    c.beginPath(); c.arc(486, 128, 27, i * Math.PI / 2 + 0.3, i * Math.PI / 2 + 0.95); c.stroke();
  }
  const flagCols = ['#b5452f', '#e8e2d2', '#37506b', '#e79a26', '#2e6f6a'];
  c.strokeStyle = 'rgba(24,18,10,0.8)'; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(700, 96); c.quadraticCurveTo(748, 112, 796, 96); c.stroke();
  for (let i = 0; i < 5; i++) {
    const fx = 706 + i * 19, fy = 100 + Math.sin(i / 4 * Math.PI) * 7;
    const wave = Math.sin(t * 3.4 + i * 1.5) * 2.4;
    poly(c, [[fx, fy], [fx + 15, fy + 2 + wave], [fx + 7, fy + 17]], flagCols[i]);
  }

  // THE TIDE CLOCK: flood, high, ebb, low — hand creeps toward storm tide
  const done = [f.gotWrench, f.gotCloth, f.valveOpen, f.oilFull, f.lensClean,
    f.reservoirFull, f.radioed, f.gotTwine, f.buoyLaunched, f.signalled]
    .filter(Boolean).length;
  const tideU = f.lit ? 1 : Math.min(0.96, 0.52 + done * 0.045);
  glow(c, 902, 132, 92, 'rgba(255,205,110,0.9)', 0.42);
  ellipse(c, 902, 132, 66, 66, '#2c2114');
  ellipse(c, 902, 132, 58, 58, '#e9dfc6');
  ellipse(c, 902, 132, 50, 50, '#f4ecd8');
  // painted tide arc: blue rising to the red midnight mark
  c.lineWidth = 9; c.lineCap = 'round';
  c.strokeStyle = '#7fb2c9';
  c.beginPath(); c.arc(902, 132, 42, Math.PI * 0.75, Math.PI * 1.5); c.stroke();
  c.strokeStyle = '#37506b';
  c.beginPath(); c.arc(902, 132, 42, Math.PI * 1.5, Math.PI * 1.92); c.stroke();
  c.strokeStyle = '#b5452f';
  c.beginPath(); c.arc(902, 132, 42, Math.PI * 1.92, Math.PI * 2.02); c.stroke();
  c.fillStyle = '#37506b'; c.font = '700 10px Georgia, serif'; c.textAlign = 'center';
  c.fillText('FLOOD', 902, 90);
  c.fillText('HIGH', 944, 136);
  c.fillText('EBB', 902, 182);
  c.fillText('LOW', 860, 136);
  // moon phase in the dial's heart
  ellipse(c, 902, 112, 11, 11, '#37506b');
  ellipse(c, 898, 110, 9, 9, '#e8eef7');
  const handA = Math.PI * 0.75 + tideU * Math.PI * 1.27;
  c.strokeStyle = '#26303c'; c.lineWidth = 4.4;
  c.beginPath(); c.moveTo(902, 132);
  c.lineTo(902 + Math.cos(handA) * 38, 132 + Math.sin(handA) * 38); c.stroke();
  ellipse(c, 902, 132, 5.4, 5.4, '#c9a24d');
  c.fillStyle = '#6b5a40'; c.font = 'italic 10px Georgia, serif';
  c.fillText('tide clock · storm tide at midnight', 902, 212);

  // CHART TABLE: the channel, the rocks, the safe road drawn in red
  c.fillStyle = '#4a3220';
  rr(c, 786, 268, 232, 16, 4); c.fill();
  c.fillRect(798, 284, 14, 58); c.fillRect(992, 284, 14, 58);
  c.fillRect(798, 316, 208, 9);
  brush(c, 786, 268, 232, 74, 239, ['#5d4128', '#33220f'], 26, 18);
  c.save(); c.translate(902, 248); c.rotate(-0.015);
  rr(c, -112, -40, 224, 70, 4); c.fillStyle = '#e9dfc6'; c.fill();
  c.strokeStyle = '#8a6544'; c.lineWidth = 2.2; rr(c, -112, -40, 224, 70, 4); c.stroke();
  // chart sea, headland, rocks, channel line, buoy and ship marks
  c.fillStyle = '#b9d2de'; c.fillRect(-106, -34, 212, 58);
  poly(c, [[-98, 22], [-98, -6], [-52, -16], [-20, 4], [-34, 22]], '#d8c9a2');
  poly(c, [[58, 22], [74, -2], [90, 10], [98, 22]], '#8a7a5a');
  poly(c, [[34, 22], [44, 6], [56, 22]], '#9a8a68');
  c.strokeStyle = '#b5452f'; c.lineWidth = 2.6; c.setLineDash([6, 4]);
  c.beginPath(); c.moveTo(88, -20); c.quadraticCurveTo(30, 2, -44, -12); c.stroke();
  c.setLineDash([]);
  ellipse(c, 16, -2, 6, 6, '#c85a2e');
  ellipse(c, 16, -2, 2.4, 2.4, '#ffd98a');
  c.fillStyle = '#37506b'; c.font = '700 8px Georgia, serif'; c.textAlign = 'center';
  c.fillText('BUOY', 16, 12);
  c.fillText('PETREL →', 76, -22);
  c.fillText('TIDEGLASS', -66, 14);
  // compass rose
  c.save(); c.translate(-78, -16);
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    poly(c, [[0, -13], [3, 0], [-3, 0]], i % 2 ? '#8a6544' : '#37506b');
  }
  c.restore();
  c.restore();
  // dividers, mug of tea gone cold, brass compass keepsake
  c.strokeStyle = '#8a94a0'; c.lineWidth = 2.6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(838, 240); c.lineTo(822, 264); c.moveTo(838, 240); c.lineTo(856, 262); c.stroke();
  ellipse(c, 838, 238, 4, 4, '#c9a24d');
  rr(c, 964, 246, 22, 20, 4); c.fillStyle = '#b5452f'; c.fill();
  c.strokeStyle = '#8a3324'; c.lineWidth = 3;
  c.beginPath(); c.arc(990, 256, 7, -1.2, 1.2); c.stroke();
  ellipse(c, 975, 247, 10, 3, '#5d3a22');
  ellipse(c, 930, 262, 11, 11, '#c9a24d');
  ellipse(c, 930, 262, 8, 8, '#e9dfc6');
  c.strokeStyle = '#b5452f'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(930, 262); c.lineTo(935, 255); c.stroke();
  sparkle(c, 930, 252, t, 0.8);

  // KEEPER'S STORES SHELF: jars, bottles, books — and the tarred twine
  c.fillStyle = '#3d2817';
  c.fillRect(1046, 96, 12, 246); c.fillRect(1234, 96, 12, 246);
  for (const sy of [150, 216, 282]) {
    rr(c, 1040, sy, 212, 12, 3); c.fillStyle = '#5d4128'; c.fill();
    brush(c, 1040, sy, 212, 12, 241 + sy, ['#755433', '#43301d'], 12, 14);
  }
  const jarCols = ['#7fb2c9', '#a8c69a', '#e0b48a', '#c98a8a', '#9ab6d8'];
  for (let i = 0; i < 5; i++) {
    const jx = 1064 + i * 38;
    rr(c, jx, 112, 28, 38, 6);
    c.fillStyle = jarCols[i]; c.globalAlpha = 0.82; c.fill(); c.globalAlpha = 1;
    rr(c, jx + 3, 104, 22, 10, 3); c.fillStyle = '#8a6544'; c.fill();
    ellipse(c, jx + 9, 124, 4, 9, 'rgba(255,255,255,0.4)');
  }
  const bookCols = ['#7e3542', '#37506b', '#2e6f6a', '#b5452f', '#6b5a40', '#4a5d50'];
  for (let i = 0; i < 6; i++) {
    const bx = 1062 + i * 24, bh = 40 + (i % 3) * 6;
    rr(c, bx, 216 - bh, 19, bh, 2); c.fillStyle = bookCols[i]; c.fill();
    c.fillStyle = 'rgba(232,200,122,0.85)';
    c.fillRect(bx + 3, 216 - bh + 7, 13, 2.4);
    c.fillRect(bx + 3, 216 - bh + 13, 13, 2.4);
  }
  glow(c, 1230, 190, 40, 'rgba(255,190,90,0.95)', 0.72);
  rr(c, 1220, 174, 20, 30, 3); c.fillStyle = '#3f4a3a'; c.fill();
  rr(c, 1224, 178, 12, 20, 2); c.fillStyle = '#ffd98a'; c.fill();
  // spare wicks, oil tins and the labelled twine crate
  for (let i = 0; i < 3; i++) {
    rr(c, 1062 + i * 36, 248, 28, 34, 4);
    c.fillStyle = ['#5d7a8a', '#8494a0', '#6b8a9a'][i]; c.fill();
    ellipse(c, 1076 + i * 36, 262, 6, 7.5, '#f0b63c');
  }
  c.fillStyle = '#5d4128'; rr(c, 1176, 300, 70, 42, 4); c.fill();
  brush(c, 1176, 300, 70, 42, 251, ['#755433', '#43301d'], 16, 14);
  c.strokeStyle = 'rgba(30,20,11,0.7)'; c.lineWidth = 2.4;
  rr(c, 1176, 300, 70, 42, 4); c.stroke();
  rr(c, 1186, 310, 50, 22, 2); c.fillStyle = '#e9dfc6'; c.fill();
  c.fillStyle = '#37506b'; c.font = '700 10px Georgia, serif'; c.textAlign = 'center';
  c.fillText('TWINE', 1211, 325);
  if (!f.gotTwine) {
    // the tarred twine spool itself, fat and ready on the middle shelf
    glow(c, 1152, 196, 42, 'rgba(255,205,110,0.95)', 0.55);
    drawItemIcon(c, 'twine', 1152, 192, 1.5);
    sparkle(c, 1174, 168, t, 1.7);
    rr(c, 1108, 222, 88, 19, 3); c.fillStyle = '#e9dfc6'; c.fill();
    c.strokeStyle = '#5d4a22'; c.lineWidth = 2; rr(c, 1108, 222, 88, 19, 3); c.stroke();
    c.fillStyle = '#37506b'; c.font = '700 9.5px Georgia, serif';
    c.fillText('TARRED TWINE', 1152, 235);
  } else {
    rr(c, 1096, 186, 112, 20, 3); c.fillStyle = '#e9dfc6'; c.fill();
    c.strokeStyle = '#5d4a22'; c.lineWidth = 2; rr(c, 1096, 186, 112, 20, 3); c.stroke();
    c.fillStyle = '#37506b'; c.font = '700 9.5px Georgia, serif'; c.textAlign = 'center';
    c.fillText('TWINE: GONE TO SEA', 1152, 199);
  }
  // cat paw prints crossing the floorboards toward the chart table
  c.fillStyle = 'rgba(230,240,235,0.35)';
  for (let i = 0; i < 6; i++) {
    const px = 440 + i * 56, py = 352 + (i % 2) * 12;
    ellipse(c, px, py, 5, 4, 'rgba(230,240,235,0.35)');
    ellipse(c, px - 5, py - 5, 2, 2.4, 'rgba(230,240,235,0.35)');
    ellipse(c, px + 1, py - 6, 2, 2.4, 'rgba(230,240,235,0.35)');
    ellipse(c, px + 6, py - 5, 2, 2.4, 'rgba(230,240,235,0.35)');
  }
  vignette(c);
  dustMotes(c, t, 257);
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
  } else if (id === 'twine') {
    // tarred twine on a wooden spool, loose end curling away
    rr(c, -15, -20, 30, 7, 3); c.fillStyle = '#8a6544'; c.fill();
    rr(c, -15, 13, 30, 7, 3); c.fillStyle = '#8a6544'; c.fill();
    const spool = grad(c, -13, 0, 13, 0, [[0, '#6b4a2a'], [0.45, '#a67c44'], [1, '#54381e']]);
    rr(c, -13, -14, 26, 28, 6); c.fillStyle = spool; c.fill();
    c.strokeStyle = 'rgba(46,30,14,0.75)'; c.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      c.beginPath(); c.moveTo(-13, -9 + i * 5.5);
      c.quadraticCurveTo(0, -6 + i * 5.5, 13, -9 + i * 5.5); c.stroke();
    }
    c.strokeStyle = '#c49a5e'; c.lineWidth = 2.8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(12, 6); c.quadraticCurveTo(24, 10, 21, 20);
    c.quadraticCurveTo(19, 26, 13, 24); c.stroke();
    ellipse(c, -5, -16, 3, 2, '#ffe9b0');
  } else if (id === 'flare') {
    c.save(); c.rotate(0.5);
    rr(c, -7, -4, 14, 30, 3); c.fillStyle = '#b5452f'; c.fill();
    rr(c, -7, 4, 14, 7, 2); c.fillStyle = '#e8e2d2'; c.fill();
    c.fillStyle = '#7e2f22'; c.font = '700 7px Georgia, serif'; c.textAlign = 'center';
    c.fillText('FLARE', 0, 10);
    rr(c, -5, -12, 10, 9, 2); c.fillStyle = '#8a3324'; c.fill();
    glow(c, 0, -18, 17, 'rgba(255,90,60,0.95)', 0.85);
    poly(c, [[-4, -12], [0, -27], [4, -12]], '#ff7a4a');
    poly(c, [[-2, -12], [0, -21], [2, -12]], '#ffd98a');
    c.restore();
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
  } else if (who === 'Capt. Mara') {
    // Captain Mara Venn of the Petrel, oilskin and cap, headset on.
    poly(c, [[cx - 21, y + size], [cx - 14, cy + 13], [cx + 14, cy + 13], [cx + 21, y + size]], '#37506b');
    poly(c, [[cx - 6, cy + 13], [cx + 6, cy + 13], [cx, cy + 24]], '#e8e2d2');
    ellipse(c, cx, cy - 1, 15, 16, '#c98a5e');
    c.fillStyle = '#26303c';
    c.beginPath(); c.arc(cx, cy - 10, 16.5, Math.PI * 0.92, Math.PI * 2.08); c.fill();
    rr(c, cx - 17, cy - 14, 34, 6, 3); c.fillStyle = '#1c2733'; c.fill();
    ellipse(c, cx, cy - 24, 4.4, 3.4, '#c9a24d');
    c.fillStyle = '#4a3220';
    c.beginPath(); c.arc(cx - 14, cy + 4, 5.5, Math.PI * 0.4, Math.PI * 1.5); c.fill();
    c.beginPath(); c.arc(cx + 14, cy + 4, 5.5, Math.PI * 1.5, Math.PI * 0.6, true); c.fill();
    // headset: band, ear cup, boom mic
    c.strokeStyle = '#141c28'; c.lineWidth = 3.4;
    c.beginPath(); c.arc(cx, cy - 4, 17, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
    rr(c, cx + 13, cy - 6, 8, 14, 3.4); c.fillStyle = '#141c28'; c.fill();
    c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(cx + 16, cy + 7); c.quadraticCurveTo(cx + 14, cy + 15, cx + 6, cy + 15); c.stroke();
    ellipse(c, cx + 5, cy + 15, 2.8, 2.8, '#c9a24d');
    ellipse(c, cx - 5.5, cy, 2, 2.6, '#1c1410');
    ellipse(c, cx + 6, cy, 2, 2.6, '#1c1410');
    c.strokeStyle = '#6b3a26'; c.lineWidth = 2;
    c.beginPath(); c.arc(cx + 0.5, cy + 6, 4.6, 0.25, Math.PI * 0.7); c.stroke();
    // static flecks: she is a voice through weather
    c.fillStyle = 'rgba(220,235,250,0.5)';
    for (let i = 0; i < 9; i++) c.fillRect(x + 5 + ((i * 23) % (size - 10)), y + 5 + ((i * 31) % (size - 10)), 2.4, 1.4);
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
