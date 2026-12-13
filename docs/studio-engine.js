/* Editora Studio decision engine. Pure, deterministic rules: same input -> same output. No AI, no network.
   Scores are rule-based estimates of FIT. They are not predictions of views, engagement, sales or virality. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.StudioEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WEIGHTS = { relevance: 0.30, demand: 0.25, originality: 0.20, feasibility: 0.15, evidence: 0.10 };
  // Starting rules chosen by the product owner/engineer. They are NOT industry benchmarks. Change them here.
  const RULES = {
    create: { total: 68, relevance: 55, originality: 50 },
    adapt: { total: 42, relevance: 25 },
    minEvidence: 35,
    engagement: [[8, 100], [4, 80], [2, 60], [1, 40], [0, 20]],   // [minimum engagement rate %, score]
    minViewsForRate: 1000, rateCapWhenFewViews: 50, viewsOnlyScore: 25,
    recency: { freshDays: 30, agingDays: 90, agingPenalty: 10, stalePenalty: 25, unknownPenalty: 10 },
    patternBonusEach: 10, patternBonusMax: 20,
    saturationAt: 4, saturationPenalty: 15, competitorPenalty: 15,
    footage: { own_phone: 0, product: 5, people: 15, location_props: 20, animation_vfx: 30 },
    complexity: { simple: 0, moderate: 10, heavy: 30 },
    confidence: { low: 0.6, medium: 0.85, high: 1 },
  };
  const LABELS = { CREATE: 'Create', ADAPT: 'Adapt', SKIP: 'Skip', NEED_MORE_INFORMATION: 'Need more information' };
  const CRITERIA_LABELS = { relevance: 'Brand relevance', demand: 'Audience-demand evidence', originality: 'Originality and differentiation', feasibility: 'Production feasibility', evidence: 'Evidence quality' };

  const STOP = new Set('a an the and or but of to in on at for with from by is are was were be been it its this that these those as we our you your they their me my not no yes do does did so if then than too very can will just into out up down over about how what why when who which more most less all any some'.split(' '));
  const clamp = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n));
  const isNum = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const asList = v => Array.isArray(v) ? v : String(v || '').split(/\r?\n/);
  const str = v => (typeof v === 'string' ? v : '');

  function stem(w) { if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y'; if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1); return w; }
  function tokenize(text) {
    const out = new Set();
    String(text || '').toLowerCase().replace(/[\p{L}\p{N}]+/gu, m => { if (m.length >= 2 && !STOP.has(m) && !/^\d+$/.test(m)) out.add(stem(m)); return m; });
    return out;
  }
  const normalizeFormat = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  function detectPlatform(url) {
    let host = ''; try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return 'none'; }
    if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
    if (/(^|\.)tiktok\.com$/.test(host)) return 'tiktok';
    if (/(^|\.)youtube\.com$/.test(host) || host === 'youtu.be') return 'youtube';
    return 'other';
  }

  function validateReference(ref, now = new Date()) {
    const e = {};
    const hasEvidence = str(ref.description).trim() || str(ref.transcript).trim() || str(ref.caption).trim() || str(ref.url).trim() || (ref.screenshots && ref.screenshots.length);
    if (!hasEvidence) e.description = 'Add at least a description, transcript, caption, screenshot or link.';
    if (str(ref.url).trim()) { try { const u = new URL(ref.url.trim()); if (!/^https?:$/.test(u.protocol)) throw 0; } catch (x) { e.url = 'The link must start with http:// or https://'; } }
    for (const k of ['description', 'transcript', 'caption', 'twist']) if (str(ref[k]).length > 20000) e[k] = 'Too long (20000 characters maximum).';
    const m = ref.metrics || {};
    for (const k of ['views', 'likes', 'comments', 'shares', 'saves']) if (m[k] !== undefined && m[k] !== null && !(isNum(m[k]) && Number.isInteger(m[k]) && m[k] <= 1e12)) e['metrics.' + k] = 'Use a whole number, zero or more.';
    for (const k of ['observedAt', 'metricsAsOf']) if (ref[k]) { const d = new Date(ref[k] + 'T00:00:00Z'); if (isNaN(d) || d > now) e[k] = 'Use a valid date that is not in the future.'; }
    if (m.views && ['likes', 'comments', 'shares', 'saves'].some(k => isNum(m[k]) && m[k] > m.views * 3)) e['metrics.views'] = 'Engagement numbers are far higher than views. Please re-check them.';
    return e;
  }

  const refText = ref => [ref.topic, ref.format, ref.hook, ref.structure, ref.description, ref.transcript, ref.caption, ref.audienceResponse, ref.twist].map(str).join(' \n ');
  function brandTerms(b) {
    return { offer: tokenize([b.industry, b.products, ...asList(b.contentPillars)].join(' ')), audience: tokenize([b.audience, ...asList(b.audienceInterests), ...asList(b.audienceProblems)].join(' ')) };
  }

  function relevance(ref, brand) {
    const R = tokenize(refText(ref)), bt = brandTerms(brand), reasons = [];
    const offerHits = [...bt.offer].filter(t => R.has(t)), audHits = [...bt.audience].filter(t => R.has(t));
    const score = clamp(Math.min(60, offerHits.length * 15) + Math.min(40, audHits.length * 10));
    reasons.push(offerHits.length ? `Matches what the brand sells or covers: ${offerHits.join(', ')} (${Math.min(60, offerHits.length * 15)}/60).` : 'No overlap with the brand\'s industry, products or content pillars (0/60).');
    reasons.push(audHits.length ? `Matches what the audience cares about: ${audHits.join(', ')} (${Math.min(40, audHits.length * 10)}/40).` : 'No overlap with the audience, their interests or problems (0/40).');
    reasons.push('This is a word-overlap check, not understanding. Rewording the reference description changes it.');
    return { score, reasons };
  }

  function restrictionConflicts(ref, brand) {
    const txt = refText(ref).toLowerCase(), toks = tokenize(txt);
    return asList(brand.restrictions).map(s => s.trim()).filter(Boolean).filter(r => {
      if (r.length >= 3 && txt.includes(r.toLowerCase())) return true;
      const rt = [...tokenize(r)]; return rt.length >= 2 && rt.every(t => toks.has(t));
    });
  }
  function competitorsMentioned(ref, brand) {
    const txt = refText(ref).toLowerCase();
    return asList(brand.competitors).map(s => s.trim()).filter(c => c.length >= 3 && txt.includes(c.toLowerCase()));
  }
  const sameFormatOthers = (ref, library) => { const f = normalizeFormat(ref.format); return f ? library.filter(r => r.id !== ref.id && normalizeFormat(r.format) === f).length : 0; };

  function demand(ref, library, now) {
    const m = ref.metrics || {}, reasons = []; let score = 0;
    const eng = ['likes', 'comments', 'shares', 'saves'].filter(k => isNum(m[k]));
    if (isNum(m.views) && m.views > 0 && eng.length) {
      const rate = eng.reduce((a, k) => a + m[k], 0) / m.views * 100;
      score = RULES.engagement.find(([min]) => rate >= min)[1];
      reasons.push(`Engagement rate ${rate.toFixed(2)}% (${eng.join(' + ')} divided by ${m.views} views) → ${score}. These bands are starting rules, not industry benchmarks, and metrics are only comparable within one platform.`);
      if (m.views < RULES.minViewsForRate && score > RULES.rateCapWhenFewViews) { score = RULES.rateCapWhenFewViews; reasons.push(`Under ${RULES.minViewsForRate} views, so the rate is unreliable: capped at ${score}.`); }
    } else if (isNum(m.views) && m.views > 0) { score = RULES.viewsOnlyScore; reasons.push(`Only views were supplied, so engagement cannot be judged → ${score}.`); }
    else reasons.push('No metrics supplied, so there is no demand evidence from numbers (0).');
    const others = sameFormatOthers(ref, library), bonus = Math.min(RULES.patternBonusMax, others * RULES.patternBonusEach);
    if (bonus) { score += bonus; reasons.push(`${others} other saved reference${others > 1 ? 's use' : ' uses'} the same format → +${bonus}.`); }
    let penalty = 0;
    if (ref.observedAt) {
      const days = Math.floor((now - new Date(ref.observedAt + 'T00:00:00Z')) / 864e5);
      if (days > RULES.recency.agingDays) { penalty = RULES.recency.stalePenalty; reasons.push(`Observed ${days} days ago → −${penalty} (may be stale).`); }
      else if (days > RULES.recency.freshDays) { penalty = RULES.recency.agingPenalty; reasons.push(`Observed ${days} days ago → −${penalty}.`); }
      else reasons.push(`Observed ${Math.max(0, days)} days ago: recent, no deduction.`);
    } else { penalty = RULES.recency.unknownPenalty; reasons.push(`No observation date → −${penalty}.`); }
    return { score: clamp(score - penalty), reasons };
  }

  function originality(ref, brand, library) {
    let score = 40; const reasons = ['Starting point 40: the reference is someone else\'s format.'];
    const tw = tokenize(ref.twist), base = tokenize([ref.description, ref.hook, ref.format, ref.topic].join(' '));
    if (!tw.size) reasons.push('No twist written. Describe how you would make it your own to raise this.');
    else if (tw.size < 5) { score += 10; reasons.push('The twist is very brief (under 5 distinctive words) → +10.'); }
    else { const shared = [...tw].filter(t => base.has(t)).length, pts = Math.round(40 * (1 - shared / tw.size)); score += pts; reasons.push(`${Math.round(shared / tw.size * 100)}% of the twist's wording already appears in the reference → +${pts}.`); }
    const sat = sameFormatOthers(ref, library);
    if (sat >= RULES.saturationAt) { score -= RULES.saturationPenalty; reasons.push(`The format appears in ${sat} other saved references (crowded) → −${RULES.saturationPenalty}.`); }
    const comp = competitorsMentioned(ref, brand);
    if (comp.length) { score -= RULES.competitorPenalty; reasons.push(`Mentions a competitor (${comp.join(', ')}) → −${RULES.competitorPenalty}.`); }
    return { score: clamp(score), reasons };
  }

  function feasibility(ref) {
    const p = ref.production || {}, foot = Array.isArray(p.footage) ? p.footage : [], reasons = [];
    if (!foot.length && !p.complexity) return { score: 50, reasons: ['Footage needs and editing complexity not specified → neutral 50.'] };
    let pen = 0;
    for (const f of foot) if (f in RULES.footage) { pen += RULES.footage[f]; reasons.push(`Needs ${f.replace('_', ' ')} → −${RULES.footage[f]}.`); }
    if (p.complexity in RULES.complexity) { pen += RULES.complexity[p.complexity]; reasons.push(`Editing complexity "${p.complexity}" → −${RULES.complexity[p.complexity]}.`); }
    if (!reasons.length) reasons.push('No production costs listed.');
    return { score: clamp(100 - pen), reasons };
  }

  function evidence(ref) {
    const m = ref.metrics || {}, parts = [
      ['description (30+ characters)', 25, str(ref.description).trim().length >= 30, 'Describe what happens in the video.'],
      ['transcript', 15, str(ref.transcript).trim().length >= 20, 'Paste a transcript.'],
      ['caption', 10, str(ref.caption).trim().length >= 5, 'Add the caption.'],
      ['screenshot', 15, !!(ref.screenshots && ref.screenshots.length), 'Attach a screenshot.'],
      ['view count', 15, isNum(m.views) && m.views > 0, 'Enter the view count you saw.'],
      ['observation date', 10, !!ref.observedAt, 'Enter the date you saw it.'],
      ['source link', 5, !!str(ref.url).trim(), 'Add the link.'],
      ['independent verification (with a note on how)', 5, !!(ref.verified && ref.verified.claimed && str(ref.verified.note).trim().length >= 5), 'If you checked the numbers independently, say how.'],
    ];
    const raw = parts.filter(p => p[2]).reduce((a, p) => a + p[1], 0), mult = RULES.confidence[ref.confidence] ?? RULES.confidence.medium;
    const reasons = [`Evidence supplied: ${parts.filter(p => p[2]).map(p => `${p[0]} (+${p[1]})`).join(', ') || 'none'} = ${raw}.`, `Source confidence "${ref.confidence || 'medium'}" (set by you) × ${mult} → ${Math.round(raw * mult)}.`];
    return { score: Math.round(raw * mult), reasons, suggestions: parts.filter(p => !p[2]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(p => p[3]) };
  }

  function scoreReference(ref, brand, library = [], now = new Date()) {
    const b = brand || {}, lib = library.length ? library : [ref];
    const parts = { relevance: relevance(ref, b), demand: demand(ref, lib, now), originality: originality(ref, b, lib), feasibility: feasibility(ref), evidence: evidence(ref) };
    const criteria = Object.keys(WEIGHTS).map(k => ({ key: k, label: CRITERIA_LABELS[k], weight: WEIGHTS[k], score: parts[k].score, points: Math.round(parts[k].score * WEIGHTS[k] * 10) / 10, reasons: parts[k].reasons }));
    const total = Math.round(criteria.reduce((a, c) => a + c.score * c.weight, 0));
    const bt = brandTerms(b), missing = [], blockers = restrictionConflicts(ref, b).map(r => `Matches your content restriction "${r}". This is a keyword check: if it is a false alarm, reword the description or the restriction.`);
    if (!b.name) missing.push('Choose or create a brand profile.');
    else { if (!bt.offer.size) missing.push('Brand profile: add your industry, products or content pillars.'); if (!bt.audience.size) missing.push('Brand profile: add your audience, interests or problems.'); }
    if (parts.evidence.score < RULES.minEvidence) missing.push(...parts.evidence.suggestions);
    const s = k => parts[k].score; let decision, why;
    const weakest = criteria.slice().sort((a, c) => a.score - c.score).slice(0, 2).map(c => `${c.label.toLowerCase()} (${c.score})`).join(' and ');
    if (blockers.length) { decision = 'SKIP'; why = 'It conflicts with a content restriction in the brand profile.'; }
    else if (missing.length) { decision = 'NEED_MORE_INFORMATION'; why = 'There is not enough information for a responsible recommendation. Scores below are provisional.'; }
    else if (total >= RULES.create.total && s('relevance') >= RULES.create.relevance && s('originality') >= RULES.create.originality) { decision = 'CREATE'; why = 'Strong fit for the brand with a distinct angle.'; }
    else if (total >= RULES.adapt.total && s('relevance') >= RULES.adapt.relevance) { decision = 'ADAPT'; why = `The format has potential but needs changes. Weakest areas: ${weakest}.`; }
    else { decision = 'SKIP'; why = s('relevance') < RULES.adapt.relevance ? 'Too little connection to this brand\'s offer or audience. Doing nothing is a valid result.' : `Overall fit is low. Weakest areas: ${weakest}. Doing nothing is a valid result.`; }
    return { decision, label: LABELS[decision], why, total, criteria, missing, blockers, competitors: competitorsMentioned(ref, b),
      note: 'Rule-based fit score. It does not predict views, engagement, sales or virality.' };
  }

  return { WEIGHTS, RULES, LABELS, tokenize, normalizeFormat, detectPlatform, validateReference, scoreReference, restrictionConflicts, competitorsMentioned };
});
