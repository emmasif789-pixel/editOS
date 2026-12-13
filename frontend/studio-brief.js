/* Editora Studio brief writer (Phase 1). Template-based and deterministic: no AI, no randomness, no network.
   It fills fixed creative structures with words from the brand profile. It NEVER invents facts or claims:
   anything it cannot know becomes a [bracketed] gap that the user must fill before a brief can be approved. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./studio-engine.js') : root.StudioEngine);
  if (typeof module === 'object' && module.exports) module.exports = api; else root.StudioBrief = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const list = v => (Array.isArray(v) ? v.map(String) : String(v || '').split(/\r?\n/)).map(clean).filter(Boolean);
  const items = t => String(t || '').split(/[,;\n]| and /i).map(clean).filter(Boolean);
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const PLACEHOLDER = /\[[^\]]+\]/g;
  const countPlaceholders = b => [b.hook, b.cta, ...b.scenes.flatMap(s => [s.line, s.onScreen])].reduce((n, t) => n + ((t || '').match(PLACEHOLDER) || []).length, 0);

  function slots(ref, b) {
    const products = items(b.products), problems = list(b.audienceProblems), interests = list(b.audienceInterests), pillars = list(b.contentPillars);
    return { brand: clean(b.name), products, product: products[0] || clean(b.industry) || clean(b.name), problem: problems[0] || '', interest: interests[0] || pillars[0] || '',
      topic: clean(ref && ref.topic) || interests[0] || pillars[0] || products[0] || clean(b.industry) || '', claims: list(b.approvedClaims), language: list(b.languages)[0] || 'English', objective: clean(b.objective), competitors: list(b.competitors) };
  }
  function ctaText(s) {
    const o = s.objective.toLowerCase();
    if (/sale|sell|revenue|order|purchase|customer|buy|book/.test(o)) return `Learn more about ${s.product} from ${s.brand}`;
    return `Follow ${s.brand} for more${s.topic ? ' ' + s.topic : ''}`;
  }

  const FRAMEWORKS = {
    'problem-fix': { name: 'Problem → fix', available: s => !!s.problem,
      build(s) { const hook = `Still dealing with ${s.problem}?`, c = s.claims[0];
        return { hook, angle: `Show the real problem, then how ${s.brand} deals with it using ${s.product}. Your own footage is the proof.`, scenes: [
          { title: 'Hook', dur: 3, line: hook, onScreen: hook, footage: 'Close, real-life shot of the problem (filmed by you)', shot: 'Tight framing, start mid-action, no intro' },
          { title: 'The problem', dur: 5, line: `If you've ever run into ${s.problem}, you know how it feels.`, onScreen: cap(s.problem), footage: 'A second angle on the same problem', shot: 'Slightly wider, handheld is fine' },
          { title: 'The fix', dur: 8, line: `Here's how ${s.brand} approaches it with ${s.product}.`, onScreen: s.product, footage: `${cap(s.product)} being used, step by step`, shot: 'Hands-on, steady' },
          { title: 'Proof', dur: 4, line: c || '[Show the real result on camera, or add an approved claim to your brand profile]', onScreen: c || '', footage: 'The finished result', shot: 'Clear, well lit', needsInput: !c },
          { title: 'Call to action', dur: 3, line: ctaText(s), onScreen: ctaText(s), footage: 'Logo or product held still', shot: 'Locked-off shot' }] }; } },
    'how-to': { name: '3-step how-to', available: s => !!s.topic,
      build(s) { const hook = `3 things about ${s.topic} worth knowing`, step = n => ({ title: `Step ${n}`, dur: 6, line: `Step ${n}: [your tip ${n} about ${s.topic}]`, onScreen: `${n}. [short tip]`, footage: 'A clear shot that shows the tip', shot: 'Steady, close enough to see detail', needsInput: true });
        return { hook, angle: `Teach one useful thing about ${s.topic} in three short steps, from someone who really knows it.`, scenes: [
          { title: 'Hook', dur: 3, line: hook, onScreen: hook, footage: `Striking shot related to ${s.topic}`, shot: 'Bold framing' }, step(1), step(2), step(3),
          { title: 'Call to action', dur: 3, line: ctaText(s), onScreen: ctaText(s), footage: 'Logo or product held still', shot: 'Locked-off shot' }] }; } },
    'behind-scenes': { name: 'Behind the scenes', available: s => !!s.product,
      build(s) { const hook = `What goes into ${s.product}?`;
        return { hook, angle: `Let people see the real process behind ${s.product}, filmed as it actually happens.`, scenes: [
          { title: 'Hook', dur: 3, line: hook, onScreen: hook, footage: `Quick, striking shot of ${s.product}`, shot: 'Close-up' },
          { title: 'Process 1', dur: 6, line: `[Describe the first step of making or preparing ${s.product}]`, onScreen: 'First, [step]', footage: 'The first step, as it really happens', shot: 'Steady, hands visible', needsInput: true },
          { title: 'Process 2', dur: 6, line: `[Describe the next step]`, onScreen: 'Then, [step]', footage: 'The next step', shot: 'Change the angle from the last shot', needsInput: true },
          { title: 'The result', dur: 4, line: `[Show the finished ${s.product} and say one honest thing about it]`, onScreen: '', footage: 'The finished result', shot: 'Clear, well lit', needsInput: true },
          { title: 'Call to action', dur: 3, line: ctaText(s), onScreen: ctaText(s), footage: 'Logo or product held still', shot: 'Locked-off shot' }] }; } },
    'myth-reality': { name: 'Myth vs reality', available: s => !!(s.topic || s.problem),
      build(s) { const about = s.topic || s.problem, hook = `[A common belief about ${about}]: is it true?`;
        return { hook, angle: `Question one common belief about ${about} and share what you have really seen first-hand.`, scenes: [
          { title: 'Hook', dur: 3, line: hook, onScreen: hook, footage: `Shot related to ${about}`, shot: 'Direct to camera or close-up', needsInput: true },
          { title: 'The belief', dur: 5, line: '[State the belief people repeat]', onScreen: 'The belief: [belief]', footage: 'Illustrate the belief', shot: 'Simple, uncluttered', needsInput: true },
          { title: 'What we see', dur: 8, line: `[Share what you have seen first-hand at ${s.brand}]`, onScreen: 'What we see: [observation]', footage: 'Your own footage of it', shot: 'Steady', needsInput: true },
          { title: 'Show it', dur: 4, line: '[Show the evidence on camera]', onScreen: '', footage: 'The evidence', shot: 'Clear, well lit', needsInput: true },
          { title: 'Call to action', dur: 3, line: ctaText(s), onScreen: ctaText(s), footage: 'Logo or product held still', shot: 'Locked-off shot' }] }; } },
  };
  const DEFAULT_ORDER = ['problem-fix', 'how-to', 'behind-scenes', 'myth-reality'];
  const HINTS = { 'how-to': /how|tutorial|tip|learn|guide|step|lesson|explain/, 'problem-fix': /problem|fix|before|after|solution|struggle|mistake/, 'behind-scenes': /behind|process|asmr|satisf|pour|making|craft|day in|workshop|unbox/, 'myth-reality': /myth|truth|\bvs\b|versus|debunk|wrong|misconception/ };

  const words = t => String(t || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const shingles = t => { const w = words(t), out = new Set(); for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(' ')); return out; };
  function briefText(b) { return [b.hook, b.cta, ...b.scenes.flatMap(s => [s.line, s.onScreen, s.footage]), ...b.captions].join(' \n '); }

  function generate(ref, brand, result, opts = {}) {
    const mode = opts.mode === 'autonomous' ? 'autonomous' : 'reference-led', r = ref || {}, b = brand || {};
    if (!result || !['CREATE', 'ADAPT'].includes(result.decision)) return { briefs: [], reason: 'Briefs are only written for opportunities judged Create or Adapt. Doing nothing is a valid result.' };
    const s = slots(r, b), want = result.decision === 'CREATE' ? 3 : 2, gaps = [];
    const hintText = mode === 'reference-led' ? [r.format, r.structure, r.hook, clean(r.description).slice(0, 200)].join(' ').toLowerCase() : '';
    const ranked = DEFAULT_ORDER.map((id, i) => { const m = hintText.match(HINTS[id]); return { id, i, hit: m ? m[0] : '' }; }).sort((a, c) => (!!c.hit - !!a.hit) || a.i - c.i);
    const usable = ranked.filter(x => FRAMEWORKS[x.id].available(s));
    if (!s.problem) gaps.push('Add an audience problem to the brand profile to unlock "Problem → fix".');
    if (!s.claims.length) gaps.push('No approved claims in the profile, so no scene states a fact about the brand. Add approved claims to strengthen the proof.');
    const refShingles = new Set([r.description, r.transcript, r.caption, r.hook].flatMap(t => [...shingles(t)]));
    const briefs = usable.slice(0, want).map((x, idx) => {
      const fw = FRAMEWORKS[x.id], built = fw.build(s); let t = 0;
      const scenes = built.scenes.map((sc, n) => { const o = { n: n + 1, ...sc, start: t }; t += sc.dur; return o; });
      const tags = [...new Set([s.topic, s.interest, clean(b.industry)].flatMap(v => words(v)).filter(w => w.length >= 3 && w.length <= 20))].slice(0, 4).map(w => '#' + w).join(' ');
      const comps = E.competitorsMentioned({ description: '' }, b);
      const brief = { rank: idx, framework: { id: x.id, name: fw.name }, mode, generatedBy: 'template', title: `${fw.name}: ${s.topic || s.product}`, objective: s.objective || '[Add your main business objective to the brand profile]',
        audience: clean(b.audience) || '[Add your target audience to the brand profile]', topic: s.topic, angle: built.angle, hook: built.hook, scenes, cta: ctaText(s),
        captions: [`${built.hook} ${tags}`.trim(), `${s.brand}: ${s.topic || s.product} ${tags}`.trim()],
        visuals: ['Vertical 9:16, steady and well lit', 'Use only footage you own or have permission to use', ...(s.competitors.length ? [`Keep other brands' logos and products out of frame (${s.competitors.join(', ')})`] : [])],
        footageNeeded: [...new Set(scenes.map(c => c.footage))],
        editing: [`Cut to these timings: ${scenes.map(c => `${c.title} ${c.dur}s`).join(', ')}`, 'Show each on-screen text for the whole scene, large, near the bottom', 'Use hard cuts between scenes and keep the hook under 3 seconds', 'Add quiet background music only if you have a track you may use', `Put the ${s.brand} logo in a corner for the last scene`],
        format: { aspect: '9:16', durationSec: t, platformHint: r.platform || 'none' },
        why: [`Judged "${result.label}": ${result.why}`, ...result.criteria[0].reasons.slice(0, 2), x.hit ? `Chosen because the reference's format suggests it ("${x.hit}").` : (mode === 'autonomous' ? 'Chosen from your brand profile alone (autonomous mode).' : 'Chosen because your profile has what this structure needs.')],
        warnings: [] };
      brief.unresolved = countPlaceholders(brief);
      if (brief.unresolved) brief.warnings.push(`${brief.unresolved} [bracketed] part${brief.unresolved > 1 ? 's' : ''} need your own words or facts before this can be approved.`);
      const text = briefText(brief), conflicts = E.restrictionConflicts({ description: text }, b);
      conflicts.forEach(c => brief.warnings.push(`This brief contains wording matching your restriction "${c}". Rewrite it.`));
      const overlap = [...shingles(text)].find(sh => refShingles.has(sh));
      if (overlap) brief.warnings.push(`Part of this brief repeats wording from the reference ("${overlap}"). Rewrite it so the idea is yours.`);
      if (s.language.toLowerCase() !== 'english') brief.warnings.push(`Written from English templates. Rewrite it in ${s.language}.`);
      brief.warnings.push(...gaps);
      return brief;
    });
    if (!briefs.length) return { briefs: [], reason: 'Not enough in the brand profile to build any concept. Add audience problems, interests, content pillars or products.' };
    return { briefs, reason: '' };
  }
  return { FRAMEWORKS, generate, countPlaceholders, briefText };
});
