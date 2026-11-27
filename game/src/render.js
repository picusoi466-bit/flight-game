// Sunset Runway — the renderer. A 2.5D chase view on a plain 2D canvas:
// a sunset sky with sun and drifting clouds, layered mountain ridges, ground
// bands that change with the zone below, a winding river, a city skyline, the
// runway at the end, glowing target rings, balloons, and the plane drawn from
// behind, with a full instrument HUD and the title, pause, crash and landing
// screens. All art is drawn with canvas shapes; nothing is loaded.

import { BALLOONS, FIELD, PEAKS, RINGS, RUNWAY_HALF, RUNWAY_START, COURSE_LENGTH } from './config.js';
import { PALETTE } from './config.js';
import { makeNoise, makeRng } from './random.js';
import { terrainHeight, zoneAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';
export const SCREEN_LANDED = 'landed';

/** Project a point (z metres ahead, x lateral, alt height) to the screen. */
function project(state, z, x, alt) {
  const scale = 700 / (z + 120);
  return {
    x: FIELD.width / 2 + (x - state.x) * scale * 1.15,
    // Ground at distance z sits at groundY(z); altitude lifts it by scale.
    y: groundY(z) - (alt - state.alt) * scale * 0.85,
    scale,
  };
}

/** The screen height of the ground plane at z metres ahead. */
function groundY(z) {
  return FIELD.horizonY + (FIELD.height - FIELD.horizonY) * (120 / (z + 120));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [];
    const rng = makeRng(20261127);
    for (let i = 0; i < 26; i += 1) {
      this.clouds.push({
        dist: rng() * 9000,
        x: (rng() - 0.5) * 700,
        alt: 190 + rng() * 90,
        size: 26 + rng() * 60,
      });
    }
    this.islands = [];
    for (let i = 0; i < 10; i += 1) {
      this.islands.push({ dist: 1550 + rng() * 850, x: (rng() - 0.5) * 220, size: 18 + rng() * 42 });
    }
    this.buildings = [];
    for (let i = 0; i < 42; i += 1) {
      this.buildings.push({
        dist: 3450 + rng() * 1250,
        x: (rng() - 0.5) * 260,
        w: 8 + rng() * 16,
        h: 14 + rng() * 42,
      });
    }
    // Birds: fixed seeded flocks that drift across the sky as you fly.
    this.birds = [];
    for (let i = 0; i < 9; i += 1) {
      this.birds.push({
        dist: 400 + rng() * 5600,
        x: (rng() - 0.5) * 320,
        alt: 200 + rng() * 90,
        size: 5 + rng() * 5,
        phase: rng() * 6.28,
      });
    }
    this.ridgeFar = makeNoise(11);
    this.ridgeNear = makeNoise(47);
    this.riverNoise = makeNoise(83);
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth || FIELD.width;
    const h = this.canvas.clientHeight || FIELD.height;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform((this.canvas.width / FIELD.width), 0, 0, (this.canvas.height / FIELD.height), 0, 0);
  }

  render(state, screen, best, time) {
    const ctx = this.ctx;
    this.drawSky(ctx, state, time);
    this.drawRidges(ctx, state);
    this.drawGround(ctx, state);
    this.drawRunway(ctx, state);
    this.drawCity(ctx, state);
    this.drawIslands(ctx, state);
    this.drawPeaks(ctx, state);
    this.drawClouds(ctx, state);
    this.drawBirds(ctx, state, time);
    this.drawBalloons(ctx, state);
    this.drawRings(ctx, state, time);
    this.drawPlane(ctx, state, time);
    this.drawSpeedLines(ctx, state, time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSE) this.drawHud(ctx, state);
    if (screen === SCREEN_TITLE) this.drawTitle(ctx, best);
    if (screen === SCREEN_PAUSE) this.drawPause(ctx);
    if (screen === SCREEN_OVER) this.drawOver(ctx, state, best);
    if (screen === SCREEN_LANDED) this.drawLanded(ctx, state, best);
  }

  drawSky(ctx, state, time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.horizonY + 40);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.horizonY + 40);
    // Sun, low over the horizon, with a wide warm glow.
    const sunX = 1000;
    const sunY = 300;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 210);
    glow.addColorStop(0, 'rgba(255, 217, 160, 0.95)');
    glow.addColorStop(0.3, 'rgba(255, 170, 110, 0.45)');
    glow.addColorStop(0.65, 'rgba(255, 140, 90, 0.18)');
    glow.addColorStop(1, 'rgba(255, 170, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 210, sunY - 210, 420, 420);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    // A few high stars fading in at the top of the dusk sky.
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 24; i += 1) {
      const sx = ((i * 397) % 1280) + 20;
      const sy = ((i * 173) % 120) + 12;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }

  drawRidges(ctx, state) {
    // Two mountain ridge layers, parallaxed by the distance flown.
    const layers = [
      { noise: this.ridgeFar, base: 330, amp: 55, color: PALETTE.mountainFar, shift: 0.12 },
      { noise: this.ridgeNear, base: 356, amp: 42, color: PALETTE.mountainNear, shift: 0.3 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(0, FIELD.horizonY + 2);
      const off = state.dist * layer.shift + state.x * 0.6;
      for (let sx = 0; sx <= FIELD.width; sx += 16) {
        const n = layer.noise((sx + off) * 0.006);
        ctx.lineTo(sx, layer.base - (n * 0.5 + 0.5) * layer.amp);
      }
      ctx.lineTo(FIELD.width, FIELD.horizonY + 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawGround(ctx, state) {
    // Ground as bands from the horizon to the bottom: each band shows the zone
    // the course reaches at that depth, so the sea, river and city arrive in
    // view before the plane flies over them.
    const zoneColor = {
      fields: PALETTE.field,
      sea: PALETTE.sea,
      river: PALETTE.fieldDark,
      city: PALETTE.cityDark,
      approach: PALETTE.field,
    };
    const bands = 12;
    for (let b = bands - 1; b >= 0; b -= 1) {
      const depth = b / bands;
      const zFar = (1 - depth) * 1600;
      const zNear = (1 - (b + 1) / bands) * 1600;
      const zone = zoneAt(state.dist + zFar);
      ctx.fillStyle = zoneColor[zone];
      const yTop = groundY(zFar);
      const yBot = groundY(zNear);
      ctx.fillRect(0, yTop, FIELD.width, Math.max(1, yBot - yTop));
      // Field patchwork: the band is split into lateral segments whose shade
      // depends on the ground already flown over, so the farmland reads as a
      // quilt of fields instead of flat stripes.
      if (zone === 'fields') {
        const seg = Math.floor((state.dist + zFar) / 420);
        for (let k = 0; k < 5; k += 1) {
          const shade = ((seg * 7 + k * 13 + b) % 3 === 0) ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.06)';
          ctx.fillStyle = shade;
          ctx.fillRect(k * (FIELD.width / 5), yTop, FIELD.width / 5, Math.max(1, yBot - yTop));
        }
      }
      // Sea glitter: a column of bright dashes under the sun on sea bands.
      if (zone === 'sea') {
        ctx.fillStyle = PALETTE.glitter;
        for (let i = 0; i < 14; i += 1) {
          const gx = 1000 + ((i * 137) % 340) - 170;
          const gy = yTop + ((i * 53) % Math.max(1, Math.round(yBot - yTop)));
          const gw = 8 + ((i * 29) % 22);
          ctx.globalAlpha = 0.25 + ((i * 31) % 10) / 30;
          ctx.fillRect(gx, gy, gw, 2);
        }
        ctx.globalAlpha = 1;
      }
    }
    // Coastline foam where the fields meet the sea.
    const zCoast = 1500 - state.dist;
    if (zCoast > 0 && zCoast < 1600) {
      const cy = groundY(zCoast);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let sx = 0; sx <= FIELD.width; sx += 24) {
        const wy = cy + Math.sin((sx + state.dist) * 0.02) * 3;
        if (sx === 0) ctx.moveTo(sx, wy);
        else ctx.lineTo(sx, wy);
      }
      ctx.stroke();
    }
    // The river winds across the ground while the course is over it.
    if (state.dist > 2100 && state.dist < 4600) {
      ctx.strokeStyle = PALETTE.river;
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let z = 1600; z >= 0; z -= 80) {
        const p = project(state, z, this.riverNoise((state.dist + z) * 0.004) * 90, 0);
        if (z === 1600) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    // (Field patchwork is drawn per band above, so the farmland reads as a
    // quilt rather than flat stripes.)
  }

  drawRunway(ctx, state) {
    // The strip runs from just past the plane to its far end at the course
    // end; once the plane has passed that end there is nothing to draw.
    const farZ = COURSE_LENGTH - state.dist;
    if (farZ < 30 || farZ > 2400) return;
    const nearL = project(state, 10, -RUNWAY_HALF, 0);
    const nearR = project(state, 10, RUNWAY_HALF, 0);
    const farL = project(state, farZ, -RUNWAY_HALF, 0);
    const farR = project(state, farZ, RUNWAY_HALF, 0);
    ctx.fillStyle = PALETTE.runway;
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.closePath();
    ctx.fill();
    // Edge lines and centre dashes.
    ctx.strokeStyle = PALETTE.runwayEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(nearL.x, nearL.y);
    ctx.lineTo(farL.x, farL.y);
    ctx.moveTo(nearR.x, nearR.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.stroke();
    ctx.fillStyle = PALETTE.runwayEdge;
    for (let z = 120; z < farZ; z += 140) {
      const d = project(state, z, 0, 0);
      if (d.y < FIELD.horizonY + 6 || d.y > FIELD.height) continue;
      const w = Math.max(2, 5 * d.scale);
      ctx.fillRect(d.x - w / 2, d.y, w, Math.max(4, 26 * d.scale));
    }
    // The "27" painted at the threshold — only while it is still ahead.
    const thrZ = RUNWAY_START - state.dist;
    if (thrZ > 40 && thrZ < 1600) {
      const thr = project(state, thrZ, 0, 0);
      if (thr.y > FIELD.horizonY + 10) {
        ctx.fillStyle = 'rgba(242,242,242,0.9)';
        ctx.font = `bold ${Math.max(14, Math.min(90, Math.round(64 * thr.scale)))}px ${'system-ui, sans-serif'}`;
        ctx.textAlign = 'center';
        ctx.fillText('27', thr.x, thr.y + 8);
      }
      // PAPI approach lights: four lights beside the threshold that show
      // whether the plane is high (white), low (red) or on the glide path.
      const ideal = thrZ * 0.052;
      const high = state.alt > ideal + 12;
      const low = state.alt < ideal - 12;
      for (let i = 0; i < 4; i += 1) {
        const p = project(state, thrZ, -RUNWAY_HALF - 4 - i * 3.2, 0.5);
        const r = Math.max(2.5, 4 * p.scale);
        ctx.fillStyle = (high || (!low && i < 2)) ? PALETTE.papiWhite : PALETTE.papiRed;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawCity(ctx, state) {
    if (state.dist < 3300 || state.dist > 5200) return;
    for (const b of this.buildings) {
      const z = b.dist - state.dist;
      if (z < 40 || z > 1500) continue;
      const p = project(state, z, b.x, 0);
      const w = Math.max(2, b.w * p.scale);
      const h = Math.max(3, b.h * p.scale);
      ctx.fillStyle = PALETTE.city;
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = 'rgba(255, 210, 63, 0.75)';
      for (let wy = 0; wy < 3; wy += 1) {
        for (let wx = 0; wx < 2; wx += 1) {
          if (((b.dist + wy * 7 + wx * 3) | 0) % 3 === 0) {
            ctx.fillRect(p.x - w / 2 + 2 + wx * (w / 2), p.y - h + 3 + wy * (h / 3.4), 2, 2);
          }
        }
      }
    }
    // Landmark tower with a red beacon, the city's tallest shape.
    const tz = 4050 - state.dist;
    if (tz > 40 && tz < 1500) {
      const p = project(state, tz, -55, 0);
      const w = Math.max(3, 14 * p.scale);
      const h = Math.max(6, 95 * p.scale);
      ctx.fillStyle = '#6a5f7a';
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = '#8a7f9a';
      ctx.beginPath();
      ctx.moveTo(p.x - w / 4, p.y - h);
      ctx.lineTo(p.x, p.y - h - Math.max(6, 18 * p.scale));
      ctx.lineTo(p.x + w / 4, p.y - h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.papiRed;
      ctx.beginPath();
      ctx.arc(p.x, p.y - h - Math.max(6, 18 * p.scale), Math.max(2, 3 * p.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawIslands(ctx, state) {
    if (state.dist < 1400 || state.dist > 2700) return;
    for (const isl of this.islands) {
      const z = isl.dist - state.dist;
      if (z < 30 || z > 1500) continue;
      const p = project(state, z, isl.x, 0);
      ctx.fillStyle = PALETTE.fieldDark;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, isl.size * p.scale * 1.6, isl.size * p.scale * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPeaks(ctx, state) {
    for (const peak of PEAKS) {
      const z = peak.dist - state.dist;
      if (z < 20 || z > 1800) continue;
      const base = project(state, z, peak.x, 0);
      const apex = project(state, z, peak.x, peak.height);
      const half = Math.max(8, 60 * base.scale);
      const shade = z > 900 ? PALETTE.mountainFar : PALETTE.mountainNear;
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(base.x - half, base.y);
      ctx.lineTo(apex.x, apex.y);
      ctx.lineTo(base.x + half, base.y);
      ctx.closePath();
      ctx.fill();
      // Snow cap on the taller peaks.
      if (peak.height >= 130) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.moveTo(apex.x - half * 0.28, apex.y + (base.y - apex.y) * 0.28);
        ctx.lineTo(apex.x, apex.y);
        ctx.lineTo(apex.x + half * 0.28, apex.y + (base.y - apex.y) * 0.28);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawClouds(ctx, state) {
    // Sunset-lit clouds: each puff is three warm layers, lit from above by
    // the sun and orange underneath, so they read as dusk clouds, not grey.
    for (const c of this.clouds) {
      const z = ((c.dist - state.dist) % 9000 + 9000) % 9000;
      if (z < 60 || z > 4000) continue;
      const p = project(state, z, c.x, c.alt);
      const s = c.size * p.scale;
      if (s < 4) continue;
      const puff = (dx, dy, w, h, color, alpha) => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(p.x + dx * s, p.y + dy * s, w * s, h * s, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      puff(0, 0, 1, 0.36, PALETTE.cloudTop, 0.55);
      puff(-0.5, 0.08, 0.6, 0.28, PALETTE.cloudTop, 0.5);
      puff(0.5, 0.06, 0.65, 0.3, PALETTE.cloudMid, 0.45);
      puff(0, 0.16, 0.9, 0.2, PALETTE.cloudLow, 0.35);
    }
    ctx.globalAlpha = 1;
  }

  drawBirds(ctx, state, time) {
    // Small flocks crossing the sky: two strokes that flap with time.
    ctx.strokeStyle = PALETTE.bird;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < this.birds.length; i += 1) {
      const b = this.birds[i];
      const z = ((b.dist - state.dist) % 6000 + 6000) % 6000;
      if (z < 100 || z > 2600) continue;
      const p = project(state, z, b.x, b.alt);
      const s = Math.max(2, b.size * p.scale);
      if (s < 2) continue;
      const flap = Math.sin(time * 6 + b.phase) * s * 0.5;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - flap);
      ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x + s, p.y - flap);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawBalloons(ctx, state) {
    for (const b of BALLOONS) {
      const z = b.dist - state.dist;
      if (z < 20 || z > 1400) continue;
      const p = project(state, z, b.x, b.alt);
      const r = Math.max(3, b.radius * p.scale);
      ctx.fillStyle = '#e84a4a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(p.x - r * 0.28, p.y + r * 1.05, r * 0.56, r * 0.5);
      ctx.strokeStyle = 'rgba(90,58,34,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.6, p.y + r * 0.6);
      ctx.lineTo(p.x - r * 0.25, p.y + r * 1.05);
      ctx.moveTo(p.x + r * 0.6, p.y + r * 0.6);
      ctx.lineTo(p.x + r * 0.25, p.y + r * 1.05);
      ctx.stroke();
    }
  }

  drawRings(ctx, state, time) {
    for (let i = state.nextRing; i < RINGS.length; i += 1) {
      const ring = RINGS[i];
      const z = ring.dist - state.dist;
      if (z < 15 || z > 1600) continue;
      const p = project(state, z, ring.x, ring.alt);
      const r = Math.max(3, ring.radius * p.scale);
      const isNext = i === state.nextRing;
      const pulse = isNext ? 0.75 + 0.25 * Math.sin(time * 5) : 0.8;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = PALETTE.ring;
      ctx.shadowColor = PALETTE.ringGlow;
      ctx.shadowBlur = isNext ? 22 : 10;
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 210, 63, 0.10)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (isNext) {
        // A chevron above the next ring, pointing the way.
        ctx.fillStyle = PALETTE.ring;
        const cy = p.y - r - 18;
        ctx.beginPath();
        ctx.moveTo(p.x, cy + 12);
        ctx.lineTo(p.x - 10, cy - 4);
        ctx.lineTo(p.x + 10, cy - 4);
        ctx.closePath();
        ctx.fill();
        // A column of light rising from the next ring, visible from far off.
        ctx.fillStyle = 'rgba(255, 210, 63, 0.08)';
        ctx.fillRect(p.x - Math.max(2, r * 0.12), p.y - r - 80 * p.scale, Math.max(4, r * 0.24), 80 * p.scale);
      }
    }
    // Burst of sparks where the last ring was passed, fading over 0.9 s.
    if (state.lastRingIndex >= 0 && state.time - state.ringPassTime < 0.9) {
      const ring = RINGS[state.lastRingIndex];
      const z = ring.dist - state.dist;
      if (z > -40 && z < 1600) {
        const p = project(state, z, ring.x, ring.alt);
        const age = state.time - state.ringPassTime;
        const spread = (age / 0.9) * ring.radius * p.scale * 1.6;
        ctx.fillStyle = PALETTE.ring;
        ctx.globalAlpha = 1 - age / 0.9;
        for (let k = 0; k < 10; k += 1) {
          const a = (k / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(a) * spread, p.y + Math.sin(a) * spread, Math.max(1.5, 3 * p.scale), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  drawPlane(ctx, state, time) {
    const cx = FIELD.width / 2;
    const cy = 512 + Math.sin(time * 2.2) * 2 + state.vspeed * 0.4;
    const bank = state.steer * 0.38;
    // The plane's shadow on the ground far below: it shrinks and fades as
    // the plane climbs, and it grounds the landing.
    const shadowW = 130 * Math.max(0.25, 1 - state.alt / 380);
    ctx.fillStyle = 'rgba(10, 8, 26, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx + state.x * 1.2, 700, shadowW, shadowW * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wingtip contrails: short fading streaks trailing behind the wings,
    // a little longer at high speed. They stay short on screen so they read
    // as exhaust trails, never as struts.
    const trailLen = 26 + state.speed * 0.22;
    const wobble = Math.sin(time * 3) * 2;
    for (const side of [-1, 1]) {
      for (let seg = 0; seg < 3; seg += 1) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 - seg * 0.12})`;
        ctx.lineWidth = 3 - seg;
        ctx.beginPath();
        ctx.moveTo(cx + side * (104 - seg * 3), cy + 20 + seg * (trailLen / 3));
        ctx.lineTo(cx + side * (104 - (seg + 1) * 3), cy + 20 + (seg + 1) * (trailLen / 3) + wobble * 0.3);
        ctx.stroke();
      }
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(bank);
    ctx.scale(1.22, 1.22);
    // Wings, seen from behind.
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.lineTo(-108, 16);
    ctx.lineTo(-108, 26);
    ctx.lineTo(-14, 18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, 6);
    ctx.lineTo(108, 16);
    ctx.lineTo(108, 26);
    ctx.lineTo(14, 18);
    ctx.closePath();
    ctx.fill();
    // Wingtip lights.
    ctx.fillStyle = '#ff6b5e';
    ctx.fillRect(-110, 16, 5, 6);
    ctx.fillStyle = '#7be495';
    ctx.fillRect(105, 16, 5, 6);
    // Tail fin.
    ctx.fillStyle = PALETTE.planeAccent;
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.lineTo(0, -46);
    ctx.lineTo(8, -16);
    ctx.closePath();
    ctx.fill();
    // Fuselage, seen from behind: a rounded body with a glowing tail cone.
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.ellipse(0, 4, 17, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.planeAccent;
    ctx.beginPath();
    ctx.ellipse(0, 24, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Engine glow, brighter on boost.
    const glow = state.boost ? 1 : 0.55;
    ctx.fillStyle = `rgba(255, 157, 0, ${glow})`;
    ctx.beginPath();
    ctx.ellipse(-9, 28, 4, 7 + (state.boost ? 7 : 0), 0, 0, Math.PI * 2);
    ctx.ellipse(9, 28, 4, 7 + (state.boost ? 7 : 0), 0, 0, Math.PI * 2);
    ctx.fill();
    // Cockpit glint at the top of the fuselage.
    ctx.fillStyle = PALETTE.planeGlass;
    ctx.beginPath();
    ctx.ellipse(0, -8, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSpeedLines(ctx, state, time) {
    if (state.speed < 105) return;
    const n = Math.min(14, Math.round((state.speed - 100) / 4));
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i += 1) {
      const seed = i * 97 + Math.floor(time * 40);
      const x = (seed * 137) % FIELD.width;
      const y = 120 + ((seed * 71) % 480);
      const len = 30 + ((seed * 13) % 50);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.4, y + len);
      ctx.stroke();
    }
  }

  drawHud(ctx, state) {
    const s = state;
    ctx.font = '600 15px system-ui, sans-serif';
    const altFt = Math.round(s.alt * 3.281);
    const spdKt = Math.round(s.speed * 1.944);
    const hdg = Math.round(((s.heading % 360) + 360) % 360);
    const panel = (x, y, w, h) => {
      ctx.fillStyle = PALETTE.hudBg;
      roundRect(ctx, x, y, w, h, 10);
      ctx.fill();
    };
    // Left: instruments.
    panel(18, 16, 300, 108);
    ctx.fillStyle = PALETTE.hudText;
    ctx.textAlign = 'left';
    ctx.fillText(`ALT  ${altFt.toLocaleString()} ft`, 32, 40);
    ctx.fillText(`SPD  ${spdKt} kt`, 32, 62);
    const hdgLabel = hdg === 90 ? 'E' : hdg < 90 ? 'NE' : hdg > 90 && hdg < 180 ? 'SE' : hdg === 180 ? 'S' : '—';
    ctx.fillText(`HDG  ${String(hdg).padStart(3, '0')}° ${hdgLabel}`, 32, 84);
    const vs = Math.round(s.vspeed * 3.281);
    ctx.fillText(`V/S  ${vs >= 0 ? '+' : ''}${vs} ft/min`, 32, 106);
    // Compass strip across the top centre.
    ctx.fillStyle = PALETTE.hudText;
    ctx.textAlign = 'center';
    ctx.font = '600 13px system-ui, sans-serif';
    const marks = [0, 45, 90, 135, 180, 225, 270, 315];
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (const m of marks) {
      let d = ((m - hdg + 540) % 360) - 180;
      const x = 640 + d * 2.4;
      if (x < 380 || x > 900) continue;
      ctx.fillText(names[m], x, 40);
      ctx.fillRect(x - 1, 46, 2, 6);
    }
    // Centre marker.
    ctx.fillStyle = PALETTE.ring;
    ctx.beginPath();
    ctx.moveTo(640, 52);
    ctx.lineTo(634, 60);
    ctx.lineTo(646, 60);
    ctx.closePath();
    ctx.fill();
    // Right: score, rings and the distance to the next ring.
    panel(962, 16, 300, 96);
    ctx.fillStyle = PALETTE.hudText;
    ctx.textAlign = 'right';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`${s.score.toLocaleString()} pts`, 1248, 44);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`Rings  ${s.ringsHit} / ${RINGS.length}`, 1248, 68);
    const nextRing = s.nextRing < RINGS.length ? RINGS[s.nextRing] : null;
    ctx.fillText(nextRing ? `Next ring  ${Math.max(0, Math.round(nextRing.dist - s.dist)).toLocaleString()} m` : 'Runway ahead', 1248, 90);
    ctx.textAlign = 'left';
    // Bottom left: throttle bar.
    panel(18, 630, 240, 58);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('THR', 32, 652);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, 76, 640, 160, 12, 6);
    ctx.fill();
    ctx.fillStyle = s.boost ? PALETTE.ring : PALETTE.hudGood;
    roundRect(ctx, 76, 640, 160 * s.throttle, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(s.boost ? 'BOOST' : s.brake ? 'AIRBRAKE' : `${Math.round(s.throttle * 100)}%`, 32, 674);
    // Bottom centre: course progress.
    const prog = Math.min(1, s.dist / COURSE_LENGTH);
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, 440, 648, 400, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.ring;
    roundRect(ctx, 440, 648, 400 * prog, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.textAlign = 'center';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`${Math.round(s.dist).toLocaleString()} m  ·  runway in ${Math.max(0, Math.round(RUNWAY_START - s.dist)).toLocaleString()} m`, 640, 682);
    ctx.textAlign = 'left';
    // Floating message (ring results, landing).
    if (s.messageTime > 0 && s.message) {
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(12,10,28,0.45)';
      const w = ctx.measureText(s.message).width + 36;
      roundRect(ctx, 640 - w / 2, 150, w, 52, 12);
      ctx.fill();
      ctx.fillStyle = s.message.startsWith('PERFECT') || s.message.startsWith('LANDED') ? PALETTE.hudGood : PALETTE.hudText;
      ctx.fillText(s.message, 640, 186);
      ctx.textAlign = 'left';
    }
  }

  drawTitle(ctx, best) {
    ctx.fillStyle = 'rgba(10, 8, 26, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 72px system-ui, sans-serif';
    ctx.fillText('SUNSET RUNWAY', 640, 210);
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.ring;
    ctx.fillText('Fly eight glowing rings over sea, river and city — then land on runway 27.', 640, 252);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillText('← → or A / D  steer      ↑ / ↓ or W / S  climb & descend', 640, 320);
    ctx.fillText('Q / E  throttle      Shift  boost      Space  airbrake      P  pause', 640, 350);
    ctx.fillText('Dodge the balloons and the mountain ridge. A gentle touchdown scores the bonus.', 640, 380);
    // Start button.
    ctx.fillStyle = PALETTE.button;
    roundRect(ctx, 540, 420, 200, 62, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.buttonText;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('TAKE OFF', 640, 459);
    ctx.font = '500 16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(253,246,236,0.85)';
    ctx.fillText('or press Enter', 640, 600);
    if (best > 0) {
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillStyle = PALETTE.ring;
      ctx.fillText(`Best score: ${best.toLocaleString()} pts`, 640, 634);
    }
    ctx.textAlign = 'left';
  }

  drawPause(ctx) {
    ctx.fillStyle = 'rgba(10, 8, 26, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillText('Press P or click to keep flying.', 640, 382);
    ctx.textAlign = 'left';
  }

  drawOver(ctx, state, best) {
    ctx.fillStyle = 'rgba(10, 8, 26, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudBad;
    ctx.font = '800 60px system-ui, sans-serif';
    ctx.fillText('CRASHED', 640, 280);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(state.reason || 'Your flight is over.', 640, 326);
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText(`Score ${state.score.toLocaleString()} pts   ·   Rings ${state.ringsHit} / ${RINGS.length}`, 640, 380);
    if (state.score > 0 && state.score >= best) {
      ctx.fillStyle = PALETTE.ring;
      ctx.fillText('New best score!', 640, 416);
    }
    ctx.fillStyle = PALETTE.button;
    roundRect(ctx, 540, 452, 200, 62, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.buttonText;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('FLY AGAIN', 640, 491);
    ctx.textAlign = 'left';
  }

  drawLanded(ctx, state, best) {
    // Dust kicked up around the touchdown, fixed puffs so the frame is
    // the same every time the scene is staged.
    ctx.fillStyle = PALETTE.dust;
    const dust = [[-70, 560, 26], [70, 566, 30], [-120, 590, 20], [120, 596, 22], [-40, 620, 34], [50, 626, 28], [-150, 640, 16], [150, 646, 18]];
    for (const [dx, dy, r] of dust) {
      ctx.beginPath();
      ctx.ellipse(640 + dx, dy, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(10, 8, 26, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudGood;
    ctx.font = '800 60px system-ui, sans-serif';
    ctx.fillText('LANDED!', 640, 260);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText('A smooth touchdown on runway 27. The tower is impressed.', 640, 306);
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText(`Score ${state.score.toLocaleString()} pts   ·   Rings ${state.ringsHit} / ${RINGS.length}`, 640, 360);
    if (state.score >= best && state.score > 0) {
      ctx.fillStyle = PALETTE.ring;
      ctx.fillText('New best score!', 640, 396);
    }
    ctx.fillStyle = PALETTE.button;
    roundRect(ctx, 540, 432, 200, 62, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.buttonText;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('FLY AGAIN', 640, 471);
    ctx.textAlign = 'left';
  }
}
