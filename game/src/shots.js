// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by an autopilot
// that aims for the next ring, climbs over balloons and ridges, and flares
// onto the runway at the end — so the frame is what a short game really looks
// like, and the same seed always gives the same frame.

import { BALLOONS, COURSE_LENGTH, RINGS, STEP } from './config.js';
import { EVENT_LANDED, EVENT_OVER, terrainHeight } from './world.js';
import { SCREEN_LANDED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Clamp a number into [min, max]. */
function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

/**
 * The autopilot's control frame for the current state: steer toward the next
 * ring (or the runway centre line on approach), climb toward its height,
 * climb over a balloon in the way, and stay above the ridge ahead.
 */
export function autopilot(state) {
  const input = { steer: 0, climb: 0, throttle: 0, boost: false, brake: false };
  const ring = state.nextRing < RINGS.length ? RINGS[state.nextRing] : null;
  const approach = ring === null || state.dist > 5400;
  let targetX = ring ? ring.x : 0;
  let targetAlt = ring ? ring.alt : 12;
  if (approach) {
    targetX = 0;
    // Descend toward the runway, and in the last 250 m aim for the ground
    // itself: the landing only counts on an actual touchdown.
    targetAlt = state.dist > 5750 ? 0 : Math.max(2, 100 - (state.dist - 5400) * 0.45);
    input.throttle = -1;
  }
  // Climb over a balloon sitting in the flight path.
  for (const b of BALLOONS) {
    const ahead = b.dist - state.dist;
    if (ahead > 0 && ahead < 260 && Math.abs(b.x - state.x) < 22 && Math.abs(b.alt - state.alt) < 26) {
      targetAlt = Math.max(targetAlt, b.alt + 38);
    }
  }
  // Stay above the ridge coming up — only real mountains count (a flat
  // stretch reports height 0, which must never force a climb, or the plane
  // would hover above the runway instead of landing on it).
  const ridge = terrainHeight(state.dist + 130, state.x);
  if (ridge > 35 && ridge > state.alt - 28) targetAlt = Math.max(targetAlt, ridge + 48);
  input.steer = clamp((targetX - state.x) / 25, -1, 1);
  input.climb = clamp((targetAlt - state.alt) / 30, -1, 1);
  return input;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let t = 0; t < START_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state));
      if (world.state.over || world.state.landed) break;
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let t = 0; t < limit; t += SAMPLE) {
    const events = world.step(SAMPLE, autopilot(world.state));
    if (events & EVENT_OVER) break;
    if (events & EVENT_LANDED) break;
    if (world.state.dist >= COURSE_LENGTH) break;
  }
  if (world.state.landed) return { screen: SCREEN_LANDED, best: world.state.score };
  if (world.state.over) return { screen: SCREEN_OVER, best: world.state.score };
  return { screen: SCREEN_PLAY, best: world.state.score };
}
