// Sunset Runway — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, horizonY: 380 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The course: how far, in metres, the plane flies from take-off to the runway. */
export const COURSE_LENGTH = 6000;
/** Where the runway strip starts, in metres along the course. */
export const RUNWAY_START = 5600;
/** The runway's half width, in metres. */
export const RUNWAY_HALF = 14;

export const PLANE = {
  /** Lateral limits, in metres left/right of the course centre line. */
  xLimit: 70,
  /** Highest the plane may climb, in metres. */
  maxAlt: 320,
  /** Lateral speed at full steer, metres per second. */
  steerSpeed: 30,
  /** Climb and descent rate at full input, metres per second. */
  climbRate: 22,
  /** Base speed at throttle 0, metres per second. */
  minSpeed: 45,
  /** Extra speed at throttle 1, metres per second. */
  speedRange: 85,
  /** Boost multiplier while Shift is held. */
  boostMult: 1.35,
  /** Speed multiplier while Space (airbrake) is held. */
  brakeMult: 0.55,
};

/** Rings: distance along the course, lateral offset and height, in metres. */
export const RINGS = [
  { dist: 700, x: -25, alt: 90, radius: 20 },
  { dist: 1300, x: 30, alt: 130, radius: 20 },
  { dist: 2000, x: -35, alt: 70, radius: 20 },
  { dist: 2700, x: 10, alt: 150, radius: 20 },
  { dist: 3400, x: -20, alt: 100, radius: 20 },
  { dist: 4100, x: 35, alt: 140, radius: 20 },
  { dist: 4800, x: -30, alt: 80, radius: 20 },
  { dist: 5400, x: 5, alt: 120, radius: 20 },
];

/** Hot-air balloons to avoid: distance, lateral offset, height, in metres. */
export const BALLOONS = [
  { dist: 1000, x: 5, alt: 110, radius: 11 },
  { dist: 1750, x: -10, alt: 95, radius: 11 },
  { dist: 2350, x: 25, alt: 120, radius: 11 },
  { dist: 3100, x: -30, alt: 130, radius: 11 },
  { dist: 3800, x: 15, alt: 90, radius: 11 },
  { dist: 4600, x: -5, alt: 115, radius: 11 },
  { dist: 5150, x: 25, alt: 100, radius: 11 },
];

/** Mountain peaks: distance, lateral offset, height, in metres. */
export const PEAKS = [
  { dist: 2900, x: -45, height: 130 },
  { dist: 3300, x: 40, height: 150 },
  { dist: 3900, x: -15, height: 120 },
  { dist: 4400, x: 50, height: 140 },
  { dist: 5000, x: -50, height: 110 },
];

export const SCORE = {
  ringPerfect: 100,
  ringPass: 50,
  landing: 500,
  /** Bonus per metre of altitude still in hand on landing, capped. */
  landingAltBonus: 2,
};

export const PALETTE = {
  skyTop: '#2b1d52',
  skyMid: '#7a3b6e',
  skyLow: '#e86a4a',
  sun: '#ffd9a0',
  sunCore: '#fff3d6',
  cloud: '#ffd9c2',
  sea: '#2e6f8e',
  seaDeep: '#1e4a66',
  field: '#5d8a4a',
  fieldDark: '#476b38',
  city: '#5a5566',
  cityDark: '#453f52',
  mountainFar: '#6b4a72',
  mountainNear: '#3d2c4a',
  river: '#7fc4d8',
  runway: '#3a3a44',
  runwayEdge: '#f2f2f2',
  ring: '#ffd23f',
  ringGlow: '#ff9d00',
  planeBody: '#e8eef4',
  planeAccent: '#e84a4a',
  planeGlass: '#9fd8ef',
  hudBg: 'rgba(12, 10, 28, 0.55)',
  hudText: '#fdf6ec',
  hudGood: '#7be495',
  hudWarn: '#ffd23f',
  hudBad: '#ff6b5e',
  panel: 'rgba(16, 12, 34, 0.82)',
  button: '#e84a4a',
  buttonText: '#ffffff',
  /** Warm sunset tints for the layered cloud puffs. */
  cloudTop: '#ffe3c8',
  cloudMid: '#ffb08a',
  cloudLow: '#ff8a5c',
  /** Birds and the ground shadow under the plane. */
  bird: '#2b1d52',
  shadow: 'rgba(10, 8, 26, 0.30)',
  /** PAPI approach lights beside the runway threshold. */
  papiWhite: '#fff6d8',
  papiRed: '#ff5a4a',
  /** Sea glitter under the sun. */
  glitter: 'rgba(255, 236, 190, 0.55)',
  /** Dust kicked up by the touchdown. */
  dust: 'rgba(214, 196, 170, 0.5)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-runway.best';
