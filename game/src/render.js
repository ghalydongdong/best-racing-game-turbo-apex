// TURBO APEX — canvas renderer: track, cars, HUD, title and results screens.
import { CARS, MODES, TRACKS, TRACK_WIDTH, VIEW_H, VIEW_W, fmtTime } from './config.js';
import { loopHeading } from './random.js';
import { CAR_H, CAR_W } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_RESULTS = 'results';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function skyGradient(ctx, track) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, track.sky[0]);
  g.addColorStop(0.55, track.sky[1]);
  g.addColorStop(1, track.sky[2]);
  return g;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0; this.camY = 0;
    this.particles = [];
    this.selTrack = 0; this.selMode = 0; this.selCar = 0;
  }

  // Camera follows the player with a look-ahead in the driving direction.
  // In screenshot mode there is only one frame, so snap straight to the target.
  updateCamera(world, snap = false) {
    const p = world.player;
    const tx = p.x + Math.cos(p.angle) * 90 - VIEW_W / 2;
    const ty = p.y + Math.sin(p.angle) * 70 - VIEW_H / 2;
    if (snap) { this.camX = tx; this.camY = ty; return; }
    this.camX += (tx - this.camX) * 0.12;
    this.camY += (ty - this.camY) * 0.12;
  }

  draw(world, screen, ui) {
    const ctx = this.ctx;
    const s = world.state;
    ctx.save();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    if (screen === SCREEN_TITLE) {
      this.drawTitleBackdrop(world);
      this.drawTitle(world, ui);
    } else {
      this.updateCamera(world, !!ui.shot);
      this.drawWorld(world);
      if (screen === SCREEN_RESULTS) this.drawResults(world);
      else this.drawHUD(world, ui);
      if (s.phase === 'countdown') this.drawCountdown(world);
    }
    ctx.restore();
  }

  drawTitleBackdrop(world) {
    const ctx = this.ctx;
    const track = world.track;
    ctx.fillStyle = skyGradient(ctx, track);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Sun / glow
    const g = ctx.createRadialGradient(1020, 130, 10, 1020, 130, 260);
    g.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
    g.addColorStop(0.4, 'rgba(255, 190, 90, 0.45)');
    g.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Distant track ribbon as a backdrop strip
    ctx.save();
    ctx.translate(0, 430);
    ctx.scale(1, 0.42);
    ctx.strokeStyle = '#333a45';
    ctx.lineWidth = 120;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    world.loop.pts.forEach((p, i) => {
      const x = (p[0] / 2400) * VIEW_W;
      const y = (p[1] / 1400) * 300;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 6;
    ctx.setLineDash([26, 30]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // Ground band
    ctx.fillStyle = track.grass;
    ctx.fillRect(0, 560, VIEW_W, 160);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 556, VIEW_W, 4);
  }

  drawWorld(world) {
    const ctx = this.ctx;
    const s = world.state;
    const track = world.track;
    const camX = this.camX, camY = this.camY;
    ctx.save();
    ctx.translate(-camX, -camY);
    // Grass base
    ctx.fillStyle = track.grass;
    ctx.fillRect(camX - 40, camY - 40, VIEW_W + 80, VIEW_H + 80);
    // Mow stripes
    ctx.fillStyle = track.grass2;
    const stripe = 180;
    const x0 = Math.floor((camX - 40) / stripe) * stripe;
    for (let x = x0; x < camX + VIEW_W + 80; x += stripe * 2) {
      ctx.fillRect(x, camY - 40, stripe, VIEW_H + 80);
    }
    // Decorations
    for (const d of world.deco) {
      if (d.x < camX - 80 || d.x > camX + VIEW_W + 80 || d.y < camY - 80 || d.y > camY + VIEW_H + 80) continue;
      if (d.kind === 'tree') this.drawTree(d.x, d.y, d.s);
      else if (d.kind === 'tyre') this.drawTyres(d.x, d.y, d.s);
      else this.drawStand(d.x, d.y, d.s);
    }
    // Track ribbon
    const pts = world.loop.pts;
    const trace = () => {
      ctx.beginPath();
      pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
      ctx.closePath();
    };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // Kerb edge (red/white blocks approximated by two-tone strokes)
    ctx.strokeStyle = '#d23b2e'; ctx.lineWidth = TRACK_WIDTH + 16; trace(); ctx.stroke();
    ctx.strokeStyle = '#f5f0e6'; ctx.lineWidth = TRACK_WIDTH + 8; trace(); ctx.stroke();
    ctx.strokeStyle = '#3a3f47'; ctx.lineWidth = TRACK_WIDTH; trace(); ctx.stroke();
    ctx.strokeStyle = '#454b55'; ctx.lineWidth = TRACK_WIDTH - 14; trace(); ctx.stroke();
    // Centre dashes
    ctx.strokeStyle = 'rgba(245, 240, 230, 0.85)';
    ctx.lineWidth = 4; ctx.setLineDash([34, 44]); trace(); ctx.stroke();
    ctx.setLineDash([]);
    // Start / finish line: checkered band across the track at sample 0.
    const p0 = pts[0];
    const h = loopHeading(world.loop, 0);
    ctx.save();
    ctx.translate(p0[0], p0[1]);
    ctx.rotate(h);
    for (let i = -4; i < 4; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        ctx.fillStyle = (i + j) % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(j * 9 - 9, i * (TRACK_WIDTH / 8), 9, TRACK_WIDTH / 8);
      }
    }
    ctx.restore();
    // Skid particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Cars (shadow first, then body)
    for (const r of s.racers) this.drawCarShadow(r);
    for (const r of s.racers) this.drawCar(r);
    ctx.restore();
  }

  drawTree(x, y, s) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x + 6 * s, y + 8 * s, 20 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c5a24';
    ctx.beginPath(); ctx.arc(x, y, 22 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f7a32';
    ctx.beginPath(); ctx.arc(x - 6 * s, y - 6 * s, 14 * s, 0, Math.PI * 2); ctx.fill();
  }

  drawTyres(x, y, s) {
    const ctx = this.ctx;
    ctx.fillStyle = '#1c1e22';
    for (const [dx, dy] of [[-10, -8], [10, -8], [0, 8]]) {
      ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, 9 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a3d42';
      ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, 4 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1e22';
    }
  }

  drawStand(x, y, s) {
    const ctx = this.ctx;
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(x - 34 * s, y - 12 * s, 68 * s, 24 * s);
    ctx.fillStyle = '#e8e2d4';
    ctx.fillRect(x - 30 * s, y - 20 * s, 60 * s, 10 * s);
    ctx.fillStyle = '#c65a2e';
    ctx.fillRect(x - 30 * s, y - 20 * s, 60 * s, 3 * s);
  }

  drawCarShadow(r) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(r.x + 4, r.y + 5);
    ctx.rotate(r.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    rr(ctx, -CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 7);
    ctx.fill();
    ctx.restore();
  }

  drawCar(r) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle);
    // Body
    ctx.fillStyle = r.car.dark;
    rr(ctx, -CAR_W / 2 - 1, -CAR_H / 2 - 1, CAR_W + 2, CAR_H + 2, 7);
    ctx.fill();
    ctx.fillStyle = r.car.color;
    rr(ctx, -CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 7);
    ctx.fill();
    // Nose stripe + windshield + roof
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(CAR_W / 2 - 6, -2, 4, 4);
    ctx.fillStyle = '#1d2733';
    rr(ctx, -2, -CAR_H / 2 + 3, 10, CAR_H - 6, 3);
    ctx.fill();
    ctx.fillStyle = r.car.dark;
    rr(ctx, -11, -CAR_H / 2 + 4, 7, CAR_H - 8, 2);
    ctx.fill();
    // Spoiler
    ctx.fillStyle = r.car.dark;
    ctx.fillRect(-CAR_W / 2 - 3, -CAR_H / 2 - 1, 4, CAR_H + 2);
    // Number
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(r.car.num), 6, 0);
    ctx.restore();
    // Player marker
    if (r.isPlayer) {
      ctx.save();
      ctx.translate(r.x, r.y - 30 - Math.sin(Date.now() / 240) * 3);
      ctx.fillStyle = '#ffd21f';
      ctx.beginPath();
      ctx.moveTo(0, 10); ctx.lineTo(-8, -2); ctx.lineTo(8, -2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5b00'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    }
  }

  // ---------- HUD ----------
  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawHUD(world, ui) {
    const ctx = this.ctx;
    const s = world.state;
    const p = world.player;
    const pos = world.positionOf(p);
    const track = world.track;
    ctx.textBaseline = 'alphabetic';
    // Top-left: position + lap
    this.panel(ctx, 16, 14, 250, 92);
    ctx.fillStyle = '#ffd21f';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`P${pos}`, 32, 58);
    ctx.fillStyle = '#fff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`/ ${s.racers.length}`, 108, 56);
    ctx.fillStyle = '#ffd21f';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(p.lap, s.laps)}/${s.laps}`, 168, 56);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(track.name, 32, 92);
    // Top-center: lap time
    this.panel(ctx, VIEW_W / 2 - 150, 14, 300, 92);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('LAP TIME', VIEW_W / 2, 36);
    ctx.fillStyle = '#fff';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText(fmtTime(p.lapTime), VIEW_W / 2, 74);
    ctx.fillStyle = '#ffd21f';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`BEST ${fmtTime(p.bestLap)}   LAST ${fmtTime(p.lastLap)}`, VIEW_W / 2, 96);
    // Top-right: speed
    this.panel(ctx, VIEW_W - 216, 14, 200, 92);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(String(Math.round(Math.abs(p.speed) * 0.4)), VIEW_W - 66, 58);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('km/h', VIEW_W - 32, 56);
    ctx.fillStyle = p.offTrack ? '#ff6b4a' : '#7ee787';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(p.offTrack ? 'OFF TRACK — SLOW' : 'ON TRACK', VIEW_W - 32, 92);
    // Bottom-left: minimap
    this.drawMinimap(world, 16, VIEW_H - 148);
    // Bottom-center: progress bar + standings strip
    const barW = 420;
    const bx = VIEW_W / 2 - barW / 2;
    const by = VIEW_H - 34;
    this.panel(ctx, bx - 8, by - 12, barW + 16, 34);
    const order = [...s.racers].sort((a, b) => world.progress(b) - world.progress(a));
    order.forEach((r, i) => {
      const frac = Math.min(1, Math.max(0, (world.progress(r) + 200) / (world.loop.total * s.laps + 200)));
      const x = bx + frac * barW;
      ctx.fillStyle = r.car.color;
      ctx.beginPath(); ctx.arc(x, by + 5, r.isPlayer ? 8 : 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = r.isPlayer ? 2 : 1; ctx.stroke();
      if (r.isPlayer) {
        ctx.fillStyle = '#fff'; ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`P${i + 1}`, x, by - 16);
      }
    });
    // Bottom-right: controls hint
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('↑↓ drive · ←→ steer · P pause · M mute · R restart', VIEW_W - 16, VIEW_H - 16);
    if (s.lapFlash > 0 && !p.finished) {
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255, 210, 31, ${Math.min(1, s.lapFlash)})`;
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.fillText(p.lap === s.laps ? 'FINAL LAP!' : `LAP ${p.lap}`, VIEW_W / 2, 170);
    }
  }

  drawMinimap(world, x, y) {
    const ctx = this.ctx;
    const w = 190, h = 118;
    this.panel(ctx, x, y, w, h);
    const pts = world.loop.pts;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    }
    const sx = (w - 24) / (maxX - minX);
    const sy = (h - 24) / (maxY - minY);
    const sc = Math.min(sx, sy);
    const ox = x + 12 + ((w - 24) - (maxX - minX) * sc) / 2;
    const oy = y + 12 + ((h - 24) - (maxY - minY) * sc) / 2;
    ctx.strokeStyle = '#e8e2d4';
    ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => {
      const px = ox + (p[0] - minX) * sc, py = oy + (p[1] - minY) * sc;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath(); ctx.stroke();
    for (const r of world.state.racers) {
      ctx.fillStyle = r.car.color;
      ctx.beginPath();
      ctx.arc(ox + (r.x - minX) * sc, oy + (r.y - minY) * sc, r.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (r.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }

  drawCountdown(world) {
    const ctx = this.ctx;
    const n = Math.ceil(world.state.countdown);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 14, 22, 0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = n > 0 ? '#ffd21f' : '#7ee787';
    ctx.font = '900 150px system-ui, sans-serif';
    ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW_W / 2, VIEW_H / 2 + 50);
    ctx.fillStyle = '#fff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(`${world.track.name} — ${world.track.sub}`, VIEW_W / 2, VIEW_H / 2 + 110);
  }

  // ---------- Title ----------
  drawTitle(world, ui) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    // Logo
    ctx.fillStyle = '#fff';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
    ctx.fillText('TURBO APEX', VIEW_W / 2, 150);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#ffd21f';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('3 TRACKS · 12 CARS · 3 MODES', VIEW_W / 2, 196);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('Out-drive 7 rivals over 3 laps. Fastest lap wins the crowd.', VIEW_W / 2, 228);
    // Selection cards
    const cardY = 268;
    this.drawSelectCard(90, cardY, 340, 190, 'TRACK', TRACKS[this.selTrack].name, TRACKS[this.selTrack].sub, '← → to change');
    this.drawSelectCard(470, cardY, 340, 190, 'MODE', MODES[this.selMode].name, MODES[this.selMode].desc, '↑ ↓ to change');
    const car = CARS[this.selCar];
    this.drawSelectCard(850, cardY, 340, 190, 'YOUR CAR', car.name, `#${car.num} · car ${car.num} of 12`, 'C to change car');
    // Car preview
    ctx.save();
    ctx.translate(VIEW_W / 2, 520);
    ctx.scale(2.4, 2.4);
    ctx.rotate(-0.12);
    ctx.fillStyle = car.dark;
    rr(ctx, -CAR_W / 2 - 1, -CAR_H / 2 - 1, CAR_W + 2, CAR_H + 2, 7); ctx.fill();
    ctx.fillStyle = car.color;
    rr(ctx, -CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 7); ctx.fill();
    ctx.fillStyle = '#1d2733';
    rr(ctx, -2, -CAR_H / 2 + 3, 10, CAR_H - 6, 3); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(String(car.num), 6, 0);
    ctx.restore();
    // Start prompt
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink || ui.shot) {
      ctx.fillStyle = '#ffd21f';
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.fillText('PRESS ENTER TO RACE', VIEW_W / 2, 620);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('Arrows / WASD to drive · P pause · M mute · R restart', VIEW_W / 2, 660);
    ctx.fillText('An original game — no network, no downloads, plays offline.', VIEW_W / 2, 686);
  }

  drawSelectCard(x, y, w, h, label, value, sub, hint) {
    const ctx = this.ctx;
    this.panel(ctx, x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd21f';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(label, x + w / 2, y + 30);
    ctx.fillStyle = '#fff';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(value, x + w / 2, y + 74);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(sub, x + w / 2, y + 106);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(hint, x + w / 2, y + 150);
  }

  // ---------- Results ----------
  drawResults(world) {
    const ctx = this.ctx;
    const res = world.state.results;
    ctx.fillStyle = 'rgba(8, 10, 18, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const px = VIEW_W / 2 - 330, py = 84, pw = 660, ph = 540;
    this.panel(ctx, px, py, pw, ph);
    ctx.textAlign = 'center';
    const place = res.playerPlace;
    ctx.fillStyle = place === 1 ? '#ffd21f' : '#fff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText(place === 1 ? '🏆 YOU WIN!' : `FINISHED P${place}`, VIEW_W / 2, py + 66);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(`${world.track.name} · ${world.mode === 'champ' ? 'CHAMPIONSHIP' : world.mode === 'trial' ? 'TIME TRIAL' : 'QUICK RACE'}`, VIEW_W / 2, py + 100);
    ctx.fillStyle = '#ffd21f';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`BEST LAP ${fmtTime(res.playerBest)}   ·   TOTAL ${fmtTime(res.totalTime)}`, VIEW_W / 2, py + 128);
    // Standings table
    const ty = py + 160;
    ctx.textAlign = 'left';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('POS', px + 28, ty);
    ctx.fillText('DRIVER', px + 96, ty);
    ctx.fillText('BEST LAP', px + 380, ty);
    ctx.fillText('PTS', px + 560, ty);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath(); ctx.moveTo(px + 24, ty + 12); ctx.lineTo(px + pw - 24, ty + 12); ctx.stroke();
    res.order.forEach((r, i) => {
      const y = ty + 44 + i * 40;
      if (r.isPlayer) {
        ctx.fillStyle = 'rgba(255, 210, 31, 0.16)';
        rr(ctx, px + 14, y - 22, pw - 28, 34, 8); ctx.fill();
      }
      ctx.fillStyle = i === 0 ? '#ffd21f' : '#fff';
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.fillText(`P${r.place}`, px + 28, y);
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(px + 76, y - 6, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillText(`${r.isPlayer ? 'YOU · ' : ''}${r.name}  #${r.num}`, px + 96, y);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText(fmtTime(r.bestLap), px + 380, y);
      ctx.fillText(world.mode === 'champ' ? String(r.points) : '—', px + 560, y);
    });
    ctx.textAlign = 'center';
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffd21f';
      ctx.font = '900 20px system-ui, sans-serif';
      ctx.fillText('PRESS ENTER TO RACE AGAIN · T FOR TITLE', VIEW_W / 2, py + ph - 22);
    }
  }
}
