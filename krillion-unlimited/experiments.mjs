// A/B experiments, analysed in PostHog (project 466832, shared with dochost and lovewatch).
//
// Assignment happens here, not through PostHog feature flags: the page needs the arm the
// moment it renders, and /flags would add a network round trip and per-request billing.
// The bucketing is PostHog's own (SHA-1 of `${key}.${distinctId}`, first 15 hex digits / 2^60),
// so a PostHog multivariate flag with the same key and split puts each visitor in the same arm.
//
// To launch one: add it below, call experiment(key) where the variant is shown, then create
// the experiment in PostHog with the SAME key and variants (its flag is only a mirror).
// Never change a live experiment's variants or split: that reshuffles people. Add a new key.
export const EXPERIMENTS = {
  // Results page: recommend Unlimited, Multiplayer and Study Dive vs today's buttons only.
  // ENDED 2026-12-10: `test` shipped to everyone and experiment() is no longer called for it.
  // The key stays so `exp` tags already in checkout metadata still parse.
  'pk-results-crosspromo': { variants: ['control', 'test'], split: [50, 50] },
};

export const isVariant = (key, value) => !!EXPERIMENTS[key]?.variants.includes(value);
export const controlOf = key => EXPERIMENTS[key].variants[0];

const LONG_SCALE = 2 ** 60;
export async function bucketOf(key, distinctId, salt = '') {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(`${key}.${distinctId}${salt}`));
  const hex = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  return Number.parseInt(hex.slice(0, 15), 16) / LONG_SCALE;
}
export function variantForBucket(key, bucket) {
  const { variants, split } = EXPERIMENTS[key];
  let start = 0;
  for (let i = 0; i < variants.length; i++) { const end = start + (split[i] ?? 0) / 100; if (bucket >= start && bucket < end) return variants[i]; start = end; }
  return controlOf(key);
}
export async function assign(key, distinctId) {
  if (!EXPERIMENTS[key]) throw new Error('Unknown experiment ' + key);
  // PostHog hashes the variant choice with salt 'variant' on top of the rollout hash.
  return variantForBucket(key, await bucketOf(key, distinctId, 'variant'));
}

// Bucket a number so analytics breakdowns stay readable (e.g. answer time in seconds).
export const bucket = (n, edges) => { for (const e of edges) if (n < e) return '<' + e; return edges.length ? edges.at(-1) + '+' : String(n); };
