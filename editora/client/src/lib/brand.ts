import type { StoredRecord } from './db';

export type FieldKind = 'text' | 'long' | 'list';
export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  help?: string;
}

/** The 15 brand fields from the product specification. */
export const BRAND_FIELDS: FieldDef[] = [
  { key: 'name', label: 'Brand name', kind: 'text', required: true },
  { key: 'industry', label: 'Industry and niche', kind: 'text' },
  { key: 'products', label: 'Products or services', kind: 'long' },
  { key: 'audience', label: 'Target audience', kind: 'long' },
  { key: 'market', label: 'Target geographical market', kind: 'text' },
  { key: 'audienceProblems', label: 'Audience problems', kind: 'list', help: 'One per line' },
  { key: 'audienceInterests', label: 'Audience interests', kind: 'list', help: 'One per line' },
  { key: 'voice', label: 'Brand voice', kind: 'long' },
  { key: 'personality', label: 'Brand personality', kind: 'long' },
  { key: 'languages', label: 'Preferred languages', kind: 'list', help: 'One per line' },
  { key: 'contentPillars', label: 'Existing content pillars', kind: 'list', help: 'One per line' },
  { key: 'objective', label: 'Main business objective', kind: 'long' },
  { key: 'restrictions', label: 'Content restrictions', kind: 'list', help: 'Things the brand must never say or show. One per line' },
  { key: 'approvedClaims', label: 'Approved factual claims', kind: 'list', help: 'Only facts you confirm are true. Editora will never invent claims. One per line' },
  { key: 'competitors', label: 'Competitor references', kind: 'list', help: 'One per line' },
];

/** What the form edits: every field is plain text (list fields are one item per line). */
export type BrandForm = Record<string, string>;

export const emptyForm = (): BrandForm => Object.fromEntries(BRAND_FIELDS.map((f) => [f.key, '']));

export function splitLines(text: string): string[] {
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const item = line.trim();
    if (item) seen.add(item);
  }
  return [...seen];
}

/** Form -> clean values to store (trimmed; lists split and de-duplicated). */
export function formToValues(form: BrandForm): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const f of BRAND_FIELDS) {
    const raw = form[f.key] ?? '';
    out[f.key] = f.kind === 'list' ? splitLines(raw) : raw.trim();
  }
  return out;
}

/** Stored record -> form. Tolerates missing or wrongly-typed fields (e.g. from an older backup). */
export function recordToForm(record: StoredRecord): BrandForm {
  const form = emptyForm();
  for (const f of BRAND_FIELDS) {
    const v = record[f.key];
    if (f.kind === 'list') form[f.key] = Array.isArray(v) ? v.filter((x) => typeof x === 'string').join('\n') : '';
    else form[f.key] = typeof v === 'string' ? v : '';
  }
  return form;
}

export function validateBrand(form: BrandForm): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = (form.name ?? '').trim();
  if (!name) errors.name = 'Brand name is required.';
  else if (name.length > 120) errors.name = 'Brand name must be 120 characters or fewer.';
  for (const f of BRAND_FIELDS) {
    if ((form[f.key] ?? '').length > 5000) errors[f.key] = `${f.label} is too long (5000 characters maximum).`;
  }
  return errors;
}
