const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../frontend/studio-engine.js'), B = require('../frontend/studio-brief.js');
const NOW = new Date('2026-12-12T00:00:00Z');
const coffee = { name: 'Lahore Roast Co', industry: 'Specialty coffee', products: 'Single-origin beans, cold brew, brewing gear', audience: 'Home brewers and coffee lovers in Lahore', objective: 'Grow a community of home brewers',
  audienceInterests: ['latte art', 'brewing tips'], audienceProblems: ['bitter coffee at home'], contentPillars: ['brewing education'], restrictions: ['alcohol'], competitors: ['Starbucks'], approvedClaims: ['Roasted in Lahore'], languages: ['English'] };
const latte = { id: 'r1', format: 'Overhead ASMR pour', topic: 'latte art', description: 'Overhead shot of a barista pouring latte art with only the sound of milk and brewing equipment, ending on the cup rotating.', observedAt: '2026-12-01',
  metrics: { views: 250000, likes: 20000, comments: 500, shares: 1000, saves: 3000 }, screenshots: [{ id: 1 }], url: 'https://x.com/a', confidence: 'medium', twist: 'Show the same pour with our Lahore single-origin beans and explain why the crema differs, as a short brewing lesson', production: { footage: ['own_phone'], complexity: 'simple' } };
const judge = (ref, brand) => E.scoreReference(ref, brand, [ref], NOW);
const gen = (ref, brand, o) => B.generate(ref, brand, judge(ref, brand), o);

test('CREATE gives three genuinely different concepts', () => {
  const { briefs } = gen(latte, coffee); assert.equal(briefs.length, 3);
  assert.equal(new Set(briefs.map(b => b.framework.id)).size, 3); assert.equal(new Set(briefs.map(b => b.hook)).size, 3);
  assert.equal(new Set(briefs.map(b => b.scenes.map(s => s.title).join('|'))).size >= 3 - 0, true);
  assert.equal(new Set(briefs.map(b => b.angle)).size, 3);
});
test('ADAPT gives at most two concepts', () => {
  const adapt = { ...latte, twist: '' }, res = judge(adapt, coffee);
  assert.equal(res.decision, 'ADAPT'); const out = B.generate(adapt, coffee, res); assert.ok(out.briefs.length >= 1 && out.briefs.length <= 2);
});
test('SKIP and NEED_MORE_INFORMATION write nothing and say so', () => {
  const bare = { id: 'b', url: 'https://x.com/a' };
  for (const [ref, brand] of [[bare, coffee], [latte, { name: 'LedgerLite', industry: 'Accounting software', products: 'Invoicing tool', audience: 'Freelancers', audienceInterests: ['tax tips'], audienceProblems: ['late invoices'] }]]) {
    const out = gen(ref, brand); assert.deepEqual(out.briefs, []); assert.match(out.reason, /Create or Adapt/);
  }
});
test('scenes are contiguous and the total length is a realistic short-form length', () => {
  for (const b of gen(latte, coffee).briefs) { let t = 0; for (const s of b.scenes) { assert.equal(s.start, t); t += s.dur; } assert.equal(b.format.durationSec, t); assert.ok(t >= 15 && t <= 40); }
});
test('facts come only from approved claims: no stray numbers or promises appear', () => {
  const noClaims = { ...coffee, approvedClaims: [] };
  for (const b of gen(latte, noClaims).briefs) {
    const text = B.briefText(b).replace(/#\w+/g, '').replace(/\[[^\]]*\]/g, '[]').replace(/\b3 things/g, 'N things').replace(/Step \d/g, 'Step').replace(/\b\d\. /g, '');
    assert.ok(!/\d/.test(text), 'unexpected digit in: ' + text.match(/.{0,20}\d.{0,20}/)); assert.ok(!/guarantee|viral|best|#1|free|discount|%/i.test(text));
  }
  const proof = gen(latte, coffee).briefs.find(b => b.framework.id === 'problem-fix').scenes.find(s => s.title === 'Proof');
  assert.equal(proof.line, 'Roasted in Lahore'); assert.equal(proof.needsInput, false);
  const noProof = gen(latte, { ...coffee, approvedClaims: [] }).briefs.find(b => b.framework.id === 'problem-fix').scenes.find(s => s.title === 'Proof');
  assert.equal(noProof.needsInput, true); assert.match(noProof.line, /^\[/);
});
test('what the brief cannot know becomes a [bracket] and is counted', () => {
  const howTo = gen(latte, coffee).briefs.find(b => b.framework.id === 'how-to'); assert.ok(howTo.unresolved >= 3); assert.equal(howTo.unresolved, B.countPlaceholders(howTo)); assert.ok(howTo.warnings.some(w => /bracketed/.test(w)));
  const filled = { ...howTo, scenes: howTo.scenes.map(s => ({ ...s, line: s.line.replace(/\[[^\]]+\]/g, 'Use fresh beans'), onScreen: s.onScreen.replace(/\[[^\]]+\]/g, 'Fresh') })) };
  assert.equal(B.countPlaceholders(filled), 0);
});
test('reference-led mode follows the reference format; autonomous mode ignores it', () => {
  const tut = { ...latte, format: 'Quick tutorial', topic: 'latte art' };
  assert.equal(gen(tut, coffee).briefs[0].framework.id, 'how-to');
  assert.equal(gen(tut, coffee, { mode: 'autonomous' }).briefs[0].framework.id, 'problem-fix');
  assert.equal(gen(tut, coffee, { mode: 'autonomous' }).briefs[0].mode, 'autonomous');
});
test('copying the reference wording is detected and flagged', () => {
  const copyRef = { ...latte, topic: 'overhead shot of a barista pouring latte art', description: 'Overhead shot of a barista pouring latte art with only the sound of milk.' };
  const flagged = gen(copyRef, coffee).briefs.some(b => b.warnings.some(w => /repeats wording from the reference/.test(w))); assert.ok(flagged);
  assert.ok(!gen(latte, coffee).briefs.some(b => b.warnings.some(w => /repeats wording/.test(w))));
});
test('a brief that contains a restricted word is flagged', () => {
  const brand = { ...coffee, products: 'Alcohol-free cold brew, single-origin beans', restrictions: ['alcohol'] };
  assert.ok(gen(latte, brand).briefs.some(b => b.warnings.some(w => /restriction "alcohol"/.test(w))));
});
test('missing profile information limits concepts and says what to add', () => {
  const thin = { ...coffee, audienceProblems: [], approvedClaims: [] }, { briefs } = gen(latte, thin);
  assert.ok(!briefs.some(b => b.framework.id === 'problem-fix')); assert.ok(briefs[0].warnings.some(w => /audience problem/.test(w)) && briefs[0].warnings.some(w => /approved claims/.test(w)));
});
test('non-English preferred language is flagged, not silently ignored', () => {
  assert.ok(gen(latte, { ...coffee, languages: ['Urdu'] }).briefs[0].warnings.some(w => /Rewrite it in Urdu/.test(w)));
});
test('output is deterministic and every brief has the specified sections', () => {
  const a = gen(latte, coffee), b = gen(latte, coffee); assert.deepEqual(a, b);
  for (const br of a.briefs) for (const k of ['objective', 'audience', 'topic', 'angle', 'hook', 'scenes', 'visuals', 'footageNeeded', 'captions', 'cta', 'editing', 'format', 'why']) assert.ok(br[k] && (typeof br[k] !== 'object' || Object.keys(br[k]).length), k);
});
test('the reason for each concept style is stated honestly for both modes', () => {
  const tut = { ...latte, format: 'Quick tutorial' };
  assert.match(gen(tut, coffee).briefs[0].why.join(' '), /reference's format suggests it \("tutorial"\)/);
  assert.match(gen(tut, coffee, { mode: 'autonomous' }).briefs[0].why.join(' '), /autonomous mode/);
});
