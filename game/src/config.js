// Wreckwright configuration: one job — constants, materials and the seeded RNG
// the whole game shares, so a screenshot scene is reproducible from its seed.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const TOOLBAR_HEIGHT = 72;
export const GROUND_Y = 640;
export const GRAVITY = 900;
export const FIXED_DT = 1 / 60;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MATERIALS = {
  wood: { name: 'Wood', fill: '#b07a3e', dark: '#7d5426', light: '#d9a55f', breakStrain: 0.12, density: 1 },
  steel: { name: 'Steel', fill: '#8d99a8', dark: '#5b6673', light: '#c3cedb', breakStrain: 0.35, density: 2.2 },
  stone: { name: 'Stone', fill: '#9a938a', dark: '#6e6860', light: '#c6bfb4', breakStrain: 0.09, density: 2.6 },
  rope: { name: 'Rope', fill: '#c9a35c', dark: '#8f7134', light: '#e8cd8d', breakStrain: 0.2, density: 0.4 },
  spring: { name: 'Spring', fill: '#d96a4f', dark: '#9c3f2a', light: '#f09a7d', breakStrain: Infinity, density: 0.8 },
  rubber: { name: 'Rubber', fill: '#2e3138', dark: '#17191d', light: '#565b66', breakStrain: 0.25, density: 1.4 },
};

export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab' },
  { id: 'wood', key: '2', label: 'Wood beam' },
  { id: 'steel', key: '3', label: 'Steel beam' },
  { id: 'ball', key: '4', label: 'Ball' },
  { id: 'wheel', key: '5', label: 'Wheel' },
  { id: 'crate', key: '6', label: 'Crate' },
  { id: 'rope', key: '7', label: 'Rope' },
  { id: 'spring', key: '8', label: 'Spring' },
  { id: 'bomb', key: '9', label: 'Bomb' },
  { id: 'erase', key: '0', label: 'Erase' },
];

export const MISSIONS = [
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    blurb: 'Build a bridge, then drive the cart across the chasm.',
    par: 6,
  },
  {
    id: 'tower',
    name: 'Topple the Tower',
    blurb: 'Five cannonballs. One stone tower. Knock every block down.',
    par: 5,
  },
  {
    id: 'ridge',
    name: 'Ridge Run',
    blurb: 'Build a vehicle that can climb the ridge and reach the flag.',
    par: 8,
  },
  {
    id: 'free',
    name: 'Free Play',
    blurb: 'No goal, no timer. Build, wreck, repeat.',
    par: 0,
  },
];
