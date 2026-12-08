import { describe, expect, it } from 'vitest';
import { BRAND_FIELDS, emptyForm, formToValues, recordToForm, splitLines, validateBrand } from './brand';

describe('brand model', () => {
  it('covers all 15 specified fields', () => expect(BRAND_FIELDS).toHaveLength(15));
  it('requires a name', () => expect(validateBrand(emptyForm()).name).toBeTruthy());
  it('rejects whitespace-only names', () => expect(validateBrand({ ...emptyForm(), name: '   ' }).name).toBeTruthy());
  it('accepts a valid brand', () => expect(validateBrand({ ...emptyForm(), name: 'Acme' })).toEqual({}));
  it('rejects overlong text', () => expect(validateBrand({ ...emptyForm(), name: 'A', voice: 'x'.repeat(5001) }).voice).toBeTruthy());
  it('splits list fields: trims, drops blanks, removes duplicates', () => {
    expect(splitLines(' a \n\nb\r\na\n  ')).toEqual(['a', 'b']);
  });
  it('turns a form into clean stored values', () => {
    const v = formToValues({ ...emptyForm(), name: '  Acme ', languages: 'English\nUrdu\n' });
    expect(v.name).toBe('Acme');
    expect(v.languages).toEqual(['English', 'Urdu']);
    expect(v.restrictions).toEqual([]);
  });
  it('survives damaged stored records', () => {
    const form = recordToForm({ id: '1', createdAt: '', updatedAt: '', name: 5, languages: 'oops', competitors: ['x', 3] });
    expect(form.name).toBe('');
    expect(form.languages).toBe('');
    expect(form.competitors).toBe('x');
  });
});
