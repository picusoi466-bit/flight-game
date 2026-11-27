// Sunset Runway — the simulation. Pure logic, no canvas, no DOM, so it can be
// stepped by the game loop, by the screenshot autopilot, and by a test.
//
// The plane flies forward along a 6000 m course. `x` is lateral position in
// metres (-70..70), `alt` is height in metres, `dist` is distance along the
// course, `throttle` is 0..1, `heading` is degrees (090 is straight ahead).
// Rings give points, mountains, balloons and the ground end the run, and the
// runway at the end is where the flight is meant to finish.

import {
  BALLOONS,
  COURSE_LENGTH,
  PEAKS,
  PLANE,
  RINGS,
  RUNWAY_HALF,
  RUNWAY_START,
  SCORE,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_PERFECT = 2;
export const EVENT_OVER = 4;
export const EVENT_LANDED = 8;

/** Which ground the course flies over at a distance: fields, sea, river, city. */
export function zoneAt(dist) {
  if (dist < 1500) return 'fields';
  if (dist < 2500) return 'sea';
  if (dist < 3400) return 'river';
  if (dist < 4800) return 'city';
  return 'approach';
}

/**
 * The terrain height, in metres, at a distance and lateral offset. Sea and
 * fields are flat; the city stretch carries mountain ridges on either side of
 * the course, and the sea stretch carries low islands.
 */
export function terrainHeight(dist, x) {
  if (dist < 2500) {
    // Low islands in the sea, smooth bumps off the centre line.
    if (dist >= 1500) {
      const bump = Math.sin(dist * 0.011 + 1.3) * Math.sin(x * 0.05 + 0.7);
      return Math.max(0, bump * 14 - 6);
    }
    return 0;
  }
  if (dist < 4800) {
    let h = 0;
    for (const peak of PEAKS) {
      const dd = (dist - peak.dist) / 260;
      const dx = (x - peak.x) / 55;
      const d2 = dd * dd + dx * dx;
      if (d2 < 4) h = Math.max(h, peak.height * (1 - d2 / 4));
    }
    // A rolling ridge under everything in the city stretch.
    h = Math.max(h, 18 + 14 * Math.sin(dist * 0.004 + x * 0.02));
    return h;
  }
  return 0;
}

/** A fresh state. */
export function freshState() {
  return {
    time: 0,
    dist: 0,
    x: 0,
    alt: 60,
    vspeed: 0,
    throttle: 0.7,
    speed: 0,
    heading: 90,
    steer: 0,
    score: 0,
    ringsHit: 0,
    ringsMissed: 0,
    nextRing: 0,
    over: false,
    landed: false,
    reason: '',
    message: '',
    messageTime: 0,
    /** Distance already flown when the last ring was passed, for scoring. */
    lastRingDist: 0,
    /** Time (seconds) the last ring was passed, for the burst effect. */
    ringPassTime: -99,
    /** Index of the last ring passed, for the burst effect. */
    lastRingIndex: -1,
  };
}

export class World {
  constructor() {
    this.state = freshState();
  }

  reset() {
    this.state = freshState();
  }

  /**
   * One fixed step. `input` is { steer (-1..1), climb (-1..1), throttle
   * (-1..1 change), boost (bool), brake (bool) }. Returns an event bitmask.
   */
  step(dt, input) {
    const s = this.state;
    if (s.over || s.landed) return EVENT_NONE;
    let events = EVENT_NONE;

    s.time += dt;
    s.throttle = Math.min(1, Math.max(0.15, s.throttle + (input.throttle || 0) * dt * 0.6));
    const base = PLANE.minSpeed + PLANE.speedRange * s.throttle;
    s.speed = base * (input.boost ? PLANE.boostMult : 1) * (input.brake ? PLANE.brakeMult : 1);
    s.dist += s.speed * dt;

    // Steering: smooth the bank, move laterally, drift the heading.
    const targetSteer = Math.min(1, Math.max(-1, input.steer || 0));
    s.steer += (targetSteer - s.steer) * Math.min(1, dt * 6);
    s.x = Math.min(PLANE.xLimit, Math.max(-PLANE.xLimit, s.x + s.steer * PLANE.steerSpeed * dt));
    s.heading = 90 + s.steer * 18;

    // Climb and descent: smooth the vertical speed, then integrate altitude.
    const targetV = (input.climb || 0) * PLANE.climbRate;
    s.vspeed += (targetV - s.vspeed) * Math.min(1, dt * 3);
    // Landing flare assist: in the last 300 m, a steep sink rate is softened
    // below 15 m so a touchdown reads as a landing, not a slam.
    if (s.dist >= RUNWAY_START - 300 && s.alt < 15 && s.vspeed < -8) s.vspeed = -8;
    s.alt = Math.min(PLANE.maxAlt, Math.max(0, s.alt + s.vspeed * dt));

    // Rings: crossing a ring's distance scores by how close to its centre.
    while (s.nextRing < RINGS.length && s.dist >= RINGS[s.nextRing].dist) {
      const ring = RINGS[s.nextRing];
      const dx = s.x - ring.x;
      const da = s.alt - ring.alt;
      const d = Math.sqrt(dx * dx + da * da);
      if (d <= ring.radius * 0.55) {
        s.score += SCORE.ringPerfect;
        s.ringsHit += 1;
        s.message = `PERFECT RING! +${SCORE.ringPerfect}`;
        s.messageTime = 1.6;
        events |= EVENT_PERFECT;
      } else if (d <= ring.radius) {
        s.score += SCORE.ringPass;
        s.ringsHit += 1;
        s.message = `Ring +${SCORE.ringPass}`;
        s.messageTime = 1.2;
        events |= EVENT_RING;
      } else {
        s.ringsMissed += 1;
        s.message = 'Ring missed';
        s.messageTime = 1.2;
      }
      s.ringPassTime = s.time;
      s.lastRingIndex = s.nextRing;
      s.lastRingDist = ring.dist;
      s.nextRing += 1;
    }

    // Balloons: a close pass is a crash.
    for (const b of BALLOONS) {
      if (Math.abs(s.dist - b.dist) < 14) {
        const dx = s.x - b.x;
        const da = s.alt - b.alt;
        if (Math.sqrt(dx * dx + da * da) < b.radius + 6) {
          return this.crash('You clipped a hot-air balloon.');
        }
      }
    }

    // The runway: from its start, touching down gently inside its edges lands.
    const onRunway = s.dist >= RUNWAY_START && Math.abs(s.x) <= RUNWAY_HALF;
    if (s.alt <= 0.5) {
      if (onRunway && s.speed < 115 && s.vspeed > -20) {
        s.landed = true;
        const bonus = SCORE.landing + Math.min(150, Math.round(s.alt * SCORE.landingAltBonus));
        s.score += bonus;
        s.message = `LANDED! +${bonus}`;
        s.messageTime = 3;
        return EVENT_LANDED;
      }
      if (onRunway && s.speed >= 115) return this.crash('Too fast for the runway — you overshot it.');
      if (onRunway) return this.crash('You slammed into the runway.');
      return this.crash('You hit the ground.');
    }

    // Mountains: flying into the ridge ends the run. Flat ground (height 0)
    // is left to the touchdown check above, so a low approach over the
    // runway strip is not mistaken for a mountain.
    const ground = terrainHeight(s.dist, s.x);
    if (ground > 0 && s.alt < ground + 2) {
      return this.crash('You flew into the mountain ridge.');
    }

    // Course end without landing.
    if (s.dist >= COURSE_LENGTH) {
      return this.crash('You flew past the runway.');
    }

    if (s.messageTime > 0) s.messageTime -= dt;
    return events;
  }

  crash(reason) {
    const s = this.state;
    s.over = true;
    s.reason = reason;
    s.message = reason;
    s.messageTime = 0;
    return EVENT_OVER;
  }
}
