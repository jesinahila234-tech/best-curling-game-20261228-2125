// Seeded randomness: the same seed always deals the same ice, so
// screenshot scenes and test runs are perfectly repeatable.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(low, high) {
      return low + next() * (high - low);
    },
    // Roughly bell-shaped noise around zero, scaled by sigma.
    bell(sigma) {
      return ((next() + next() + next()) / 1.5 - 1) * sigma;
    },
    pick(list) {
      return list[Math.floor(next() * list.length) % list.length];
    },
  };
}

export function seedFromQuery(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number(params.get('seed'));
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 20261228;
}
