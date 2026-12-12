const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../frontend/studio-engine.js');
const NOW = new Date('2026-12-12T00:00:00Z');

const coffee = { name: 'Lahore Roast Co', industry: 'Specialty coffee', products: 'Single-origin beans, cold brew, brewing gear', audience: 'Home brewers and coffee lovers in Lahore',
  audienceInterests: ['latte art', 'brewing tips', 'cafe culture'], audienceProblems: ['bitter coffee at home'], contentPillars: ['brewing education'], restrictions: ['alcohol'], competitors: ['Starbucks'] };
const accounting = { name: 'LedgerLite', industry: 'Accounting software', products: 'Invoicing and tax filing tool for small businesses', audience: 'Small business owners and freelancers',
  audienceInterests: ['tax tips', 'cash flow', 'bookkeeping'], audienceProblems: ['late invoices', 'tax deadlines'], contentPillars: ['small business finance'], restrictions: ['financial guarantees'], competitors: ['QuickBooks'] };
const kidsGym = { name: 'Tiny Titans Gym', industry: 'Kids fitness', products: 'Gymnastics and fitness classes for children', audience: 'Parents of children aged 4 to 12',
  audienceInterests: ['child fitness', 'gymnastics', 'screen time'], audienceProblems: ['kids glued to screens'], contentPillars: ['active kids'], restrictions: ['body shaming'], competitors: [] };

const latte = { id: 'r1', format: 'Overhead ASMR pour', topic: 'latte art', hook: 'Silent pour into a perfect rosetta', description: 'Overhead shot of a barista pouring latte art with only the sound of milk and brewing equipment, ending on the cup rotating.',
  caption: 'Latte art satisfying coffee', transcript: '', observedAt: '2026-12-01', metrics: { views: 250000, likes: 20000, comments: 500, shares: 1000, saves: 3000 }, screenshots: [{ id: 'f1' }], url: 'https://www.instagram.com/reel/abc/',
  confidence: 'medium', twist: 'Show the same pour with our Lahore single-origin beans and explain why the crema differs, as a short brewing lesson', production: { footage: ['own_phone'], complexity: 'simple' } };

test('weights sum to exactly 1 and match the specification', () => {
  assert.deepEqual(E.WEIGHTS, { relevance: 0.30, demand: 0.25, originality: 0.20, feasibility: 0.15, evidence: 0.10 });
  assert.ok(Math.abs(Object.values(E.WEIGHTS).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});
test('a strong, relevant, well-evidenced reference is CREATE for the matching brand', () => {
  const r = E.scoreReference(latte, coffee, [latte], NOW);
  assert.equal(r.decision, 'CREATE', JSON.stringify(r.criteria.map(c => [c.key, c.score])));
});
test('the SAME reference is SKIP for an unrelated brand (accounting) and for a kids gym', () => {
  for (const b of [accounting, kidsGym]) { const r = E.scoreReference(latte, b, [latte], NOW); assert.equal(r.decision, 'SKIP', b.name); assert.match(r.why, /Doing nothing is a valid result/); }
});
test('scores are deterministic and always within 0-100', () => {
  const a = E.scoreReference(latte, coffee, [latte], NOW), b = E.scoreReference(latte, coffee, [latte], NOW);
  assert.deepEqual(a, b);
  for (const c of a.criteria) { assert.ok(c.score >= 0 && c.score <= 100); assert.ok(c.reasons.length > 0); }
  assert.ok(a.total >= 0 && a.total <= 100);
});
test('total equals the weighted sum of the criteria', () => {
  const r = E.scoreReference(latte, coffee, [latte], NOW);
  assert.equal(r.total, Math.round(r.criteria.reduce((a, c) => a + c.score * c.weight, 0)));
});
test('a bare link with no description is NEED_MORE_INFORMATION and says what to add', () => {
  const bare = { id: 'r2', url: 'https://www.tiktok.com/@x/video/1', confidence: 'medium' };
  const r = E.scoreReference(bare, coffee, [bare], NOW);
  assert.equal(r.decision, 'NEED_MORE_INFORMATION'); assert.ok(r.missing.length > 0);
});
test('an incomplete brand profile gives NEED_MORE_INFORMATION, not a guess', () => {
  const r = E.scoreReference(latte, { name: 'Empty Brand' }, [latte], NOW);
  assert.equal(r.decision, 'NEED_MORE_INFORMATION'); assert.ok(r.missing.some(m => /Brand profile/.test(m)));
});
test('no brand at all asks the user to choose one', () => {
  assert.ok(E.scoreReference(latte, null, [latte], NOW).missing.includes('Choose or create a brand profile.'));
});
test('a content restriction forces SKIP even when everything else is strong', () => {
  const boozy = { ...latte, id: 'r3', description: latte.description + ' Finished with an alcohol-based coffee cocktail.' };
  const r = E.scoreReference(boozy, coffee, [boozy], NOW);
  assert.equal(r.decision, 'SKIP'); assert.ok(r.blockers.length === 1 && /alcohol/.test(r.blockers[0]));
});
test('a crowded format and a competitor mention lower originality', () => {
  const crowd = [1, 2, 3, 4].map(i => ({ ...latte, id: 'c' + i }));
  const base = E.scoreReference(latte, coffee, [latte], NOW).criteria.find(c => c.key === 'originality').score;
  const crowded = E.scoreReference(latte, coffee, [latte, ...crowd], NOW).criteria.find(c => c.key === 'originality').score;
  const withComp = E.scoreReference({ ...latte, description: latte.description + ' Filmed at Starbucks.' }, coffee, [latte], NOW).criteria.find(c => c.key === 'originality').score;
  assert.equal(crowded, base - 15); assert.equal(withComp, base - 15);
});
test('a twist that just repeats the reference earns less than a genuinely different one', () => {
  const copy = { ...latte, twist: latte.description }, fresh = latte;
  const o = r => E.scoreReference(r, coffee, [r], NOW).criteria.find(c => c.key === 'originality').score;
  assert.ok(o(fresh) > o(copy));
});
test('no metrics means zero numeric demand evidence, not invented numbers', () => {
  const r = E.scoreReference({ ...latte, metrics: {}, observedAt: '' }, coffee, [latte], NOW);
  const d = r.criteria.find(c => c.key === 'demand'); assert.equal(d.score, 0); assert.ok(d.reasons.some(x => /No metrics supplied/.test(x)));
});
test('few views caps the engagement score because the rate is unreliable', () => {
  const small = { ...latte, metrics: { views: 200, likes: 100 } };
  assert.equal(E.scoreReference(small, coffee, [small], NOW).criteria.find(c => c.key === 'demand').score <= 50 + 0, true);
});
test('stale observations are penalised', () => {
  const fresh = E.scoreReference(latte, coffee, [latte], NOW).criteria.find(c => c.key === 'demand').score;
  const old = E.scoreReference({ ...latte, observedAt: '2026-01-01' }, coffee, [latte], NOW).criteria.find(c => c.key === 'demand').score;
  assert.ok(old < fresh);
});
test('heavy production lowers feasibility', () => {
  const f = r => E.scoreReference(r, coffee, [r], NOW).criteria.find(c => c.key === 'feasibility').score;
  assert.ok(f({ ...latte, production: { footage: ['animation_vfx', 'people'], complexity: 'heavy' } }) < f(latte));
  assert.equal(f({ ...latte, production: {} }), 50);
});
test('low source confidence lowers evidence quality', () => {
  const e = c => E.scoreReference({ ...latte, confidence: c }, coffee, [latte], NOW).criteria.find(x => x.key === 'evidence').score;
  assert.ok(e('low') < e('medium') && e('medium') < e('high'));
});
test('explanations never promise results or call scores a probability', () => {
  const r = E.scoreReference(latte, coffee, [latte], NOW), text = JSON.stringify(r).toLowerCase();
  assert.match(r.note, /does not predict/); assert.ok(!/probability/.test(text.replace(r.note.toLowerCase(), '')) && !/guarantee/.test(text));
});
test('platform detection and validation', () => {
  assert.equal(E.detectPlatform('https://www.instagram.com/reel/x'), 'instagram'); assert.equal(E.detectPlatform('https://youtu.be/x'), 'youtube');
  assert.equal(E.detectPlatform('https://vm.tiktok.com/x'), 'tiktok'); assert.equal(E.detectPlatform('https://example.com'), 'other'); assert.equal(E.detectPlatform('nonsense'), 'none');
  assert.ok(E.validateReference({}, NOW).description);
  assert.ok(E.validateReference({ url: 'javascript:alert(1)', description: 'x' }, NOW).url);
  assert.ok(E.validateReference({ description: 'x', metrics: { views: -5 } }, NOW)['metrics.views']);
  assert.ok(E.validateReference({ description: 'x', observedAt: '2099-01-01' }, NOW).observedAt);
  assert.ok(E.validateReference({ description: 'x', metrics: { views: 10, likes: 500 } }, NOW)['metrics.views']);
  assert.deepEqual(E.validateReference({ description: 'ok', url: 'https://youtu.be/x', metrics: { views: 10, likes: 2 } }, NOW), {});
});
test('works with non-English text (Urdu) without crashing', () => {
  const r = E.scoreReference({ id: 'u', description: 'لاہور میں بہترین کافی بنانے کا طریقہ coffee', confidence: 'high' }, coffee, [], NOW);
  assert.ok(['CREATE', 'ADAPT', 'SKIP', 'NEED_MORE_INFORMATION'].includes(r.decision));
});

// ---- decision boundaries (added after a deliberate-break check showed these were untested)
const mk = o => ({ id: 'x', format: 'pour', topic: 'latte art', description: 'Overhead shot of a barista pouring latte art with brewing equipment sounds, ending on the cup.', observedAt: '2026-12-01', url: 'https://a.com/x', confidence: 'medium', screenshots: [{ id: 1 }], ...o });
test('good relevance but weak originality is ADAPT, not CREATE', () => {
  const ref = mk({ description: 'Overhead shot of a barista pouring latte art coffee for home brewers, with brewing tips and equipment sounds, ending on the cup.',
    metrics: { views: 250000, likes: 20000, comments: 500, shares: 1000, saves: 3000 }, production: { footage: ['own_phone'], complexity: 'simple' } });
  const r = E.scoreReference(ref, coffee, [], NOW), c = k => r.criteria.find(x => x.key === k).score;
  assert.ok(c('relevance') >= 55 && r.total >= 68 && c('originality') < 50, `rel ${c('relevance')} total ${r.total} orig ${c('originality')}`);
  assert.equal(r.decision, 'ADAPT'); assert.match(r.why, /originality/);
});
test('relevance below the CREATE bar stops CREATE even with a strong total', () => {
  const ref = mk({ metrics: { views: 250000, likes: 20000, comments: 500, shares: 1000, saves: 3000 }, production: { footage: ['own_phone'], complexity: 'simple' },
    twist: 'Film the same slow pour at golden hour with handheld camera moves and a quiet piano score' });
  const r = E.scoreReference(ref, coffee, [], NOW), rel = r.criteria.find(c => c.key === 'relevance').score;
  assert.ok(r.total >= 68 && rel >= 25 && rel < 55, `total ${r.total} rel ${rel}`); assert.equal(r.decision, 'ADAPT');
});
test('a decent total with relevance under the ADAPT floor is SKIP', () => {
  const ref = { id: 'b', format: 'trend dance', description: 'A cafe worker does a popular dance trend behind the counter while customers wait for their drinks.', observedAt: '2026-10-01',
    metrics: { views: 5000, likes: 100 }, confidence: 'medium', twist: 'Our team does the dance in the roastery with new music', production: { footage: ['people'], complexity: 'moderate' } };
  const r = E.scoreReference(ref, coffee, [], NOW); assert.ok(r.total >= 42); assert.ok(r.criteria.find(c => c.key === 'relevance').score < 25);
  assert.equal(r.decision, 'SKIP'); assert.match(r.why, /Too little connection/);
});
test('relevant but low overall fit is SKIP with an honest reason', () => {
  const r = E.scoreReference(mk({ observedAt: '', production: { footage: ['people'], complexity: 'heavy' } }), coffee, [], NOW);
  assert.ok(r.total < 42, 'total ' + r.total); assert.equal(r.decision, 'SKIP'); assert.match(r.why, /Overall fit is low/);
});
