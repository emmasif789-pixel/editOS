import datetime, json
from playwright.sync_api import sync_playwright
today=datetime.date.today(); recent=(today-datetime.timedelta(days=7)).isoformat()
logs=[]
def counts(pg): return pg.evaluate("[EditoraStudio.state.brands.length, EditoraStudio.state.refs.length]")
def cards(pg): return pg.evaluate("[...document.querySelectorAll('#libList [data-ref]')].map(c=>[c.querySelector('b').textContent.slice(0,22), c.querySelector('.badge').textContent, c.querySelector('.tag.rule').textContent.replace(/\\D+/g,' ').trim()])")
def nav(pg,s): pg.click(f'#nav button[data-s={s}]')
def fill_ref(pg, **kw):
    for k,v in kw.items(): pg.fill('#'+k, v)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(accept_downloads=True, viewport={'width':1300,'height':1000}); pg=ctx.new_page()
    pg.on('pageerror', lambda e: logs.append("PAGEERROR "+str(e)[:200])); pg.on('console', lambda m: logs.append("console.error "+m.text[:140]) if m.type=='error' else None)
    URL='http://127.0.0.1:8080/studio.html'; pg.goto(URL); pg.wait_for_selector('#b_name')
    # --- brand
    pg.click('#brandSave'); print("empty brand ->", pg.inner_text('#be_name'))
    for k,v in dict(b_name='Lahore Roast Co', b_industry='Specialty coffee', b_products='Single-origin beans, cold brew, brewing gear', b_audience='Home brewers and coffee lovers in Lahore',
        b_audienceInterests='latte art\nbrewing tips\ncafe culture', b_audienceProblems='bitter coffee at home', b_contentPillars='brewing education', b_restrictions='alcohol', b_competitors='Starbucks').items(): pg.fill('#'+k,v)
    pg.click('#brandSave'); pg.wait_for_timeout(500); print("brand:", pg.inner_text('#msg'), "| header select:", pg.inner_text('#brandSelect'))
    # --- references
    nav(pg,'inbox'); pg.click('#refSave'); print("empty reference ->", pg.inner_text('#e_r_description'))
    pg.fill('#r_url','javascript:alert(1)'); pg.fill('#r_description','x'); pg.click('#refSave'); print("bad link ->", pg.inner_text('#e_r_url'))
    pg.fill('#r_url','https://www.instagram.com/reel/abc/'); print("platform:", pg.inner_text('#r_platform'))
    pg.fill('#r_m_views','100'); pg.fill('#r_m_likes','900'); pg.click('#refSave'); print("likes>>views ->", pg.inner_text('#e_r_m_views')[:40])
    pg.fill('#r_m_views','250000'); pg.fill('#r_m_likes','20000'); pg.fill('#r_m_comments','500'); pg.fill('#r_m_shares','1000'); pg.fill('#r_m_saves','3000')
    pg.click('#refForm details summary')
    fill_ref(pg, r_observedAt=recent, r_description='Overhead shot of a barista pouring latte art with only the sound of milk and brewing equipment, ending on the cup rotating.', r_caption='Latte art satisfying coffee',
        r_twist='Show the same pour with our Lahore single-origin beans and explain why the crema differs, as a short brewing lesson', c_topic='latte art', c_format='Overhead ASMR pour')
    pg.check('input[value=own_phone]'); pg.select_option('#r_complexity','simple'); pg.set_input_files('#r_files','/tmp/t/logo.png')
    pg.click('#refSave'); pg.wait_for_timeout(600); print("ref 1:", pg.inner_text('#msg'))
    fill_ref(pg, r_url='https://www.tiktok.com/@someone/video/1'); pg.click('#refSave'); pg.wait_for_timeout(400)
    fill_ref(pg, r_description='A bartender finishes an alcohol cocktail with a flaming garnish for a fun night out.', r_observedAt=recent); pg.click('#refSave'); pg.wait_for_timeout(500)
    print("saved (brands, refs):", counts(pg))
    # --- decisions
    nav(pg,'library'); pg.wait_for_timeout(300); print("DECISIONS:"); [print("  ",c) for c in cards(pg)]
    pg.locator('#libList [data-ref]').first.locator('details summary').click(); rows=pg.locator('#libList [data-ref]').first.locator('table tr').count()
    print("scoring table rows (header+5):", rows, "| weights:", pg.locator('#libList [data-ref]').first.locator('table td:nth-child(2)').all_inner_texts())
    pg.locator('#libList [data-ref]').first.locator('select').select_option('approved'); pg.wait_for_timeout(400)
    # --- persistence
    pg.reload(); pg.wait_for_selector('#b_name', state='attached'); pg.wait_for_timeout(500); nav(pg,'library'); print("after reload:", counts(pg), [c[1] for c in cards(pg)], "| approved kept:", pg.locator('#libList [data-ref]').first.locator('select').input_value())
    # --- edit (not duplicate)
    nav(pg,'inbox'); pg.locator('#refList .panel', has_text='tiktok').first.locator('button', has_text='Edit').click(); print("edit loads link:", pg.input_value('#r_url'))
    pg.fill('#r_description','A barista explains how to dial in espresso for home brewers with brewing tips.'); pg.click('#refSave'); pg.wait_for_timeout(500); print("after edit (brands, refs):", counts(pg))
    # --- backup & restore into a brand-new browser profile
    nav(pg,'backup')
    with pg.expect_download() as d: pg.click('#exportBtn')
    d.value.save_as('/tmp/t/studio-backup.json'); print("export:", pg.inner_text('#msg'))
    ctx2=b.new_context(viewport={'width':1300,'height':1000}); p2=ctx2.new_page(); p2.on('pageerror', lambda e: logs.append("PAGEERROR2 "+str(e)[:200]))
    p2.goto(URL); p2.wait_for_selector('#b_name'); print("fresh browser starts empty:", counts(p2))
    nav(p2,'backup'); open('/tmp/t/bad.json','w').write('{"app":"other"}'); p2.set_input_files('#importFile','/tmp/t/bad.json'); p2.wait_for_timeout(300); print("bad file ->", p2.inner_text('#msg'))
    p2.set_input_files('#importFile','/tmp/t/studio-backup.json'); p2.wait_for_timeout(1200); print("restore:", p2.inner_text('#msg'))
    nav(p2,'library'); print("restored decisions:", [c[1] for c in cards(p2)], "| active brand:", p2.input_value('#brandSelect') != '')
    # --- delete with confirmation
    nav(p2,'inbox'); btn=p2.locator('#refList .panel').first.locator('button', has_text='Delete'); btn.click(); print("first click keeps it:", counts(p2)[1]); btn.click(); p2.wait_for_timeout(500); print("after confirmed delete:", counts(p2))
    print("problems:", logs or "none"); b.close()
