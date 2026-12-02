// TURBO APEX — configuration: tracks, cars, modes.
// All art is drawn in code; no image, font or sound file is loaded.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TRACK_WIDTH = 96;
export const LAPS = 3;
export const RACERS = 8;

// Catmull-Rom sampling: how many interpolated points between control points.
export const SMOOTH = 14;

// -- Cars: 12 liveries. The player picks one; the other 7 racers take the next ones. --
export const CARS = [
  { name: 'Ember Falcon', color: '#e63b2e', dark: '#8f1d14', num: 7 },
  { name: 'Azure Comet', color: '#2e7de6', dark: '#144a8f', num: 12 },
  { name: 'Solar Wasp', color: '#f2c200', dark: '#8a6d00', num: 23 },
  { name: 'Jade Viper', color: '#19b36b', dark: '#0a6b3c', num: 4 },
  { name: 'Violet Storm', color: '#8b46e6', dark: '#4d1f8f', num: 31 },
  { name: 'Coral Shark', color: '#ff6b4a', dark: '#a02c12', num: 55 },
  { name: 'Arctic Wolf', color: '#e8eef2', dark: '#7d8b96', num: 9 },
  { name: 'Midnight Owl', color: '#232a3d', dark: '#0d1120', num: 77 },
  { name: 'Lime Bolt', color: '#9be620', dark: '#4d7d05', num: 18 },
  { name: 'Rose Panther', color: '#ff4d8d', dark: '#8f1d4d', num: 42 },
  { name: 'Copper Fox', color: '#d97b29', dark: '#7d4412', num: 66 },
  { name: 'Teal Manta', color: '#12b5a5', dark: '#066b60', num: 3 },
];

// -- Modes --
export const MODES = [
  { id: 'quick', name: 'QUICK RACE', desc: '3 laps · 8 cars · one track' },
  { id: 'champ', name: 'CHAMPIONSHIP', desc: '3 tracks · points · one champion' },
  { id: 'trial', name: 'TIME TRIAL', desc: 'Solo · chase your best lap' },
];

// -- Tracks: closed loops of control points in world coordinates. --
// Track 1: Sunset Oval — fast sweeping oval around a lake.
const OVAL = [
  [420, 320], [700, 210], [1100, 180], [1500, 200], [1850, 300],
  [2050, 520], [2080, 800], [1980, 1060], [1700, 1240], [1300, 1300],
  [900, 1290], [560, 1180], [360, 950], [330, 620],
];
// Track 2: Harbor Circuit — technical street circuit with a hairpin and chicane.
const HARBOR = [
  [420, 900], [420, 420], [700, 300], [1050, 300], [1250, 420],
  [1350, 640], [1620, 640], [1850, 520], [2050, 620], [2100, 900],
  [1950, 1120], [1650, 1080], [1500, 1240], [1200, 1260], [1050, 1100],
  [800, 1160], [560, 1120],
];
// Track 3: Mountain Pass — long twisty climb with hairpins.
const PASS = [
  [380, 700], [620, 420], [950, 330], [1300, 380], [1500, 560],
  [1750, 480], [2000, 620], [2080, 900], [1900, 1120], [1650, 980],
  [1450, 1180], [1150, 1240], [900, 1100], [700, 1240], [480, 1080],
];

export const TRACKS = [
  {
    id: 'sunset-oval', name: 'SUNSET OVAL', sub: 'Speedway · 2.4 km',
    points: OVAL, sky: ['#2b1e4d', '#c65a2e', '#f2a541'],
    grass: '#4d7a35', grass2: '#43682e', sand: '#c9a86a',
    deco: 'lake', laps: LAPS,
  },
  {
    id: 'harbor-circuit', name: 'HARBOR CIRCUIT', sub: 'Street · 3.1 km',
    points: HARBOR, sky: ['#12324d', '#2e7d8f', '#8fd0c9'],
    grass: '#3d6b52', grass2: '#355e47', sand: '#b8b0a0',
    deco: 'harbor', laps: LAPS,
  },
  {
    id: 'mountain-pass', name: 'MOUNTAIN PASS', sub: 'Climb · 3.8 km',
    points: PASS, sky: ['#1d2b4d', '#5a6b8f', '#c9d4e6'],
    grass: '#3f6b34', grass2: '#37592c', sand: '#9a938a',
    deco: 'pines', laps: LAPS,
  },
];

// AI driver skill: base pace (fraction of top speed) and wobble.
export const AI_SKILL = [0.985, 0.965, 0.95, 0.935, 0.92, 0.905, 0.89];

// Points for championship positions 1..8.
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4];

export const fmtTime = (s) => {
  if (s === null || s === undefined || !isFinite(s)) return '--:--.---';
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(3).padStart(6, '0')}`;
};
