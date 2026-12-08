import { useCallback, useEffect, useState } from 'react';
import { BRAND_FIELDS, emptyForm, formToValues, recordToForm, validateBrand, type BrandForm } from '../lib/brand';
import type { StoredRecord } from '../lib/db';
import { useStore } from '../lib/store-context';
import BackupPanel from './BackupPanel';
import styles from './page.module.css';

type Banner = { kind: 'good' | 'bad'; text: string } | null;

export default function BrandProfile() {
  const store = useStore();
  const [brands, setBrands] = useState<StoredRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<BrandForm>(emptyForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<Banner>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(
    async (selectId?: string | null) => {
      try {
        const [list, active] = await Promise.all([store.getAll('brands'), store.getSetting<string | null>('activeBrandId')]);
        setBrands(list);
        setActiveId(active ?? null);
        const pick = list.find((b) => b.id === (selectId ?? active)) ?? list[0];
        setSelectedId(pick?.id ?? null);
        setForm(pick ? recordToForm(pick) : emptyForm());
        setErrors({});
      } catch (e) {
        setBanner({ kind: 'bad', text: `Could not read brands: ${e instanceof Error ? e.message : 'unknown error'}` });
      } finally {
        setLoaded(true);
      }
    },
    [store],
  );

  useEffect(() => {
    void load();
  }, [load]);

  function select(id: string) {
    const rec = brands.find((b) => b.id === id);
    if (!rec) return;
    setSelectedId(id);
    setForm(recordToForm(rec));
    setErrors({});
    setBanner(null);
    setConfirmDelete(false);
  }

  function startNew() {
    setSelectedId(null);
    setForm(emptyForm());
    setErrors({});
    setBanner(null);
    setConfirmDelete(false);
  }

  async function save() {
    const found = validateBrand(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setBanner({ kind: 'bad', text: 'Please fix the highlighted fields.' });
      return;
    }
    try {
      const existing = selectedId ? brands.find((b) => b.id === selectedId) : undefined;
      const saved = await store.put('brands', { ...(existing ?? {}), ...formToValues(form) });
      if (!activeId) await store.setSetting('activeBrandId', saved.id);
      await load(saved.id);
      setBanner({ kind: 'good', text: `Saved "${saved.name as string}".` });
    } catch (e) {
      setBanner({ kind: 'bad', text: `Save failed: ${e instanceof Error ? e.message : 'unknown error'}` });
    }
  }

  async function makeActive() {
    if (!selectedId) return;
    await store.setSetting('activeBrandId', selectedId);
    setActiveId(selectedId);
    setBanner({ kind: 'good', text: 'This brand is now the active brand.' });
  }

  async function remove() {
    if (!selectedId) return;
    await store.remove('brands', selectedId);
    if (activeId === selectedId) await store.setSetting('activeBrandId', null);
    setConfirmDelete(false);
    await load();
    setBanner({ kind: 'good', text: 'Brand deleted.' });
  }

  return (
    <>
      <header className={styles.header}>
        <h1>Brand Profile</h1>
        <p>Everything Editora recommends is checked against this profile. It never invents company information, so only add facts that are true.</p>
      </header>

      {banner && (
        <div className={`${styles.notice} ${banner.kind === 'good' ? styles.good : styles.bad}`} role={banner.kind === 'bad' ? 'alert' : 'status'}>
          {banner.text}
        </div>
      )}

      {!loaded ? (
        <p className={styles.empty}>Loading…</p>
      ) : (
        <div className={styles.split}>
          <div>
            {brands.length === 0 ? (
              <p className={styles.empty}>No brands yet. Fill in the form and save your first one.</p>
            ) : (
              <ul className={styles.brandList} aria-label="Your brands">
                {brands.map((b) => (
                  <li key={b.id}>
                    <button className={styles.brandItem} aria-current={b.id === selectedId} onClick={() => select(b.id)}>
                      <span>{String(b.name)}</span>
                      {b.id === activeId && <span className={`${styles.pill} ${styles.ok}`}>Active</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button className={styles.btnPlain} onClick={startNew}>
              + New brand
            </button>
          </div>

          <form className={`${styles.card} ${styles.form}`} onSubmit={(e) => e.preventDefault()} aria-label="Brand form">
            {BRAND_FIELDS.map((f) => {
              const id = `brand-${f.key}`;
              const Input = f.kind === 'text' ? 'input' : 'textarea';
              return (
                <div key={f.key} className={styles.field}>
                  <label htmlFor={id}>
                    {f.label}
                    {f.required && ' *'}
                  </label>
                  {f.help && <small>{f.help}</small>}
                  <Input
                    id={id}
                    value={form[f.key] ?? ''}
                    aria-invalid={errors[f.key] ? true : undefined}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  />
                  {errors[f.key] && <div className={styles.errorText}>{errors[f.key]}</div>}
                </div>
              );
            })}
            <div className={styles.actions}>
              <button type="button" className={styles.btnMain} onClick={save}>
                {selectedId ? 'Save changes' : 'Save brand'}
              </button>
              {selectedId && selectedId !== activeId && (
                <button type="button" className={styles.btnPlain} onClick={makeActive}>
                  Make active brand
                </button>
              )}
              {selectedId && !confirmDelete && (
                <button type="button" className={styles.btnPlain} onClick={() => setConfirmDelete(true)}>
                  Delete
                </button>
              )}
              {selectedId && confirmDelete && (
                <>
                  <button type="button" className={styles.btnDanger} onClick={remove}>
                    Yes, delete this brand
                  </button>
                  <button type="button" className={styles.btnPlain} onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      )}

      <BackupPanel onRestored={() => void load()} />
    </>
  );
}
