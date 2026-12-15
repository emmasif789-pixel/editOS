import datetime, json, re
from playwright.sync_api import sync_playwright
recent=(datetime.date.today()-datetime.timedelta(days=7)).isoformat(); logs=[]
BASE='http://127.0.0.1:8080/'
def st(pg,expr): return pg.evaluate(expr)
def nav(pg,s): pg.click(f'#nav button[data-s={s}]')
def add_ref(pg, **kw):
    pg.click('#refClear'); pg.evaluate("document.querySelector('#refForm details').open=true")
    for k,v in kw.items():
        if k=='files': pg.set_input_files('#r_files',v)
        elif k=='footage': pg.check(f'input[value={v}]')
        elif k=='complexity': pg.select_option('#r_complexity',v)
        else: pg.fill('#'+k,v)
    pg.click('#refSave'); pg.wait_for_timeout(500)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(accept_downloads=True, viewport={'width':1300,'height':1000}); pg=ctx.new_page()
    pg.on('pageerror', lambda e: logs.append("PAGEERROR "+str(e)[:200])); pg.on('console', lambda m: logs.append("console.error "+m.text[:140]) if m.type=='error' else None)
    # --- upgrade check: build an OLD (version 1) database with a brand in it, then open the new Studio
    pg.goto(BASE+'editor.html')
    pg.evaluate("""()=>new Promise((res,rej)=>{const r=indexedDB.open('editora-studio',1);r.onupgradeneeded=()=>{const d=r.result;['brands','refs','files'].forEach(n=>d.createObjectStore(n,{keyPath:'id'}));d.createObjectStore('settings',{keyPath:'key'});};
      r.onsuccess=()=>{const d=r.result,tx=d.transaction('brands','readwrite');tx.objectStore('brands').put({id:'brand_old',name:'Lahore Roast Co',industry:'Specialty coffee',products:'Single-origin beans, cold brew, brewing gear',audience:'Home brewers and coffee lovers in Lahore',objective:'Grow a community of home brewers',
        audienceInterests:['latte art','brewing tips'],audienceProblems:['bitter coffee at home'],contentPillars:['brewing education'],restrictions:['alcohol'],competitors:['Starbucks'],approvedClaims:['Roasted in Lahore'],languages:['English'],createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z'});tx.oncomplete=()=>{d.close();res()};};r.onerror=()=>rej(r.error)})""")
    pg.goto(BASE+'studio.html'); pg.wait_for_selector('#b_name', state='attached'); pg.wait_for_timeout(600)
    print("old v1 data survives upgrade -> brands:", st(pg,"EditoraStudio.state.brands.map(b=>b.name)"), "| stores:", st(pg,"""new Promise(r=>{const q=indexedDB.open('editora-studio');q.onsuccess=()=>{const n=[...q.result.objectStoreNames];q.result.close();r(n)}})"""), "| version:", st(pg,"""new Promise(r=>{const q=indexedDB.open('editora-studio');q.onsuccess=()=>{const v=q.result.version;q.result.close();r(v)}})"""))
    # --- four references
    nav(pg,'inbox')
    add_ref(pg, r_url='https://www.instagram.com/reel/abc/', r_observedAt=recent, r_description='Overhead shot of a barista pouring latte art with only the sound of milk and brewing equipment, ending on the cup rotating.', r_caption='Latte art satisfying coffee',
        r_m_views='250000', r_m_likes='20000', r_m_comments='500', r_m_shares='1000', r_m_saves='3000', r_twist='Show the same pour with our Lahore single-origin beans and explain why the crema differs, as a short brewing lesson', files='/tmp/t/logo.png', footage='own_phone', complexity='simple', c_topic='latte art', c_format='Overhead ASMR pour')
    add_ref(pg, r_url='https://www.instagram.com/reel/def/', r_observedAt=recent, r_description='Overhead shot of a barista pouring latte art coffee for home brewers, with brewing tips and equipment sounds, ending on the cup.', r_m_views='250000', r_m_likes='20000', r_m_comments='500', r_m_shares='1000', r_m_saves='3000', files='/tmp/t/logo.png', footage='own_phone', complexity='simple')
    add_ref(pg, r_url='https://www.tiktok.com/@someone/video/1')
    add_ref(pg, r_description='A bartender finishes an alcohol cocktail with a flaming garnish for a fun night out.', r_observedAt=recent)
    nav(pg,'library'); pg.wait_for_timeout(300)
    cards=st(pg,"[...document.querySelectorAll('#libList [data-ref]')].map(c=>[c.querySelector('.badge').textContent, !!c.querySelector('button.main')])"); print("decisions + has 'Develop' button:", cards)
    # --- develop from the CREATE card
    create=pg.locator('#libList [data-ref]').filter(has=pg.locator('.badge',has_text='Create')).first
    create.get_by_role('button',name='Develop concepts').click(); pg.wait_for_timeout(600)
    print("create ->", pg.inner_text('#msg'), "| briefs on screen:", pg.locator('#briefList .brief').count())
    print(" styles:", st(pg,"[...document.querySelectorAll('#briefList .brief')].map(c=>c.querySelector('.tag').textContent)"))
    print(" hooks distinct:", st(pg,"new Set([...document.querySelectorAll('#briefList .brief input[aria-label=Hook]')].map(i=>i.value)).size"))
    # --- approval gate
    howto=pg.locator('#briefList .brief').filter(has_text='3-step how-to').first
    howto.get_by_role('button',name='Approve for production').click(); pg.wait_for_timeout(300); print("approve with gaps ->", pg.inner_text('#msg'))
    howto=pg.locator('#briefList .brief').filter(has_text='3-step how-to').first; fields=howto.locator('textarea, input[type=text]')
    for i in range(fields.count()):
        v=fields.nth(i).input_value()
        if '[' in v: fields.nth(i).fill(re.sub(r'\[[^\]]+\]','use fresh beans',v))
    print("status after filling:", howto.locator('.bstatus').inner_text())
    howto.get_by_role('button',name='Approve for production').click(); pg.wait_for_timeout(400); print("approve ->", pg.inner_text('#msg'))
    # --- persistence
    pg.reload(); pg.wait_for_selector('#b_name', state='attached'); pg.wait_for_timeout(500)
    print("after reload: briefs", st(pg,"EditoraStudio.state.briefs.length"), "| approved", st(pg,"EditoraStudio.state.briefs.filter(b=>b.approved).map(b=>b.framework.name)"), "| filled text kept:", st(pg,"EditoraStudio.state.briefs.some(b=>b.scenes.some(s=>s.line.includes('use fresh beans')))"))
    nav(pg,'briefs'); howto=pg.locator('#briefList .brief').filter(has_text='3-step how-to').first
    howto.locator('input[aria-label=Hook]').fill('3 things about latte art you can try today'); howto.get_by_role('button',name='Save edits').click(); pg.wait_for_timeout(400)
    print("edit after approval ->", pg.inner_text('#msg'), "| approved now:", st(pg,"EditoraStudio.state.briefs.filter(b=>b.approved).length"))
    pg.locator('#briefList .brief').filter(has_text='3-step how-to').first.get_by_role('button',name='Approve for production').click(); pg.wait_for_timeout(300)
    # --- develop again (autonomous) keeps approved, replaces the rest
    nav(pg,'library'); create=pg.locator('#libList [data-ref]').filter(has=pg.locator('.badge',has_text='Create')).first
    create.get_by_label('Creative mode').select_option('autonomous'); create.get_by_role('button',name='Develop concepts again').click(); pg.wait_for_timeout(600); print("again ->", pg.inner_text('#msg'))
    print(" modes:", st(pg,"EditoraStudio.state.briefs.map(b=>b.framework.id+':'+b.mode+(b.approved?':APPROVED':''))"))
    # --- ADAPT card
    nav(pg,'library'); adapt=pg.locator('#libList [data-ref]').filter(has=pg.locator('.badge',has_text='Adapt')).first; adapt.get_by_role('button',name='Develop concepts').click(); pg.wait_for_timeout(500)
    print("adapt concepts:", st(pg,"EditoraStudio.state.briefs.filter(b=>b.refId!==EditoraStudio.state.briefs[0].refId).length"))
    # --- delete (two clicks) + backup/restore
    n0=st(pg,"EditoraStudio.state.briefs.length"); btn=pg.locator('#briefList .brief').last.get_by_role('button',name='Delete'); btn.click(); n1=st(pg,"EditoraStudio.state.briefs.length"); btn.click(); pg.wait_for_timeout(400); print("delete: before",n0,"after 1st click",n1,"after 2nd",st(pg,"EditoraStudio.state.briefs.length"))
    nav(pg,'backup'); 
    with pg.expect_download() as d: pg.click('#exportBtn')
    d.value.save_as('/tmp/t/p1-backup.json'); data=json.load(open('/tmp/t/p1-backup.json')); print("backup has briefs:", len(data['briefs']), "| approved:", sum(1 for z in data['briefs'] if z['approved']))
    ctx2=b.new_context(viewport={'width':1300,'height':1000}); p2=ctx2.new_page(); p2.on('pageerror', lambda e: logs.append("PAGEERROR2 "+str(e)[:200])); p2.goto(BASE+'studio.html'); p2.wait_for_selector('#b_name', state='attached')
    nav(p2,'backup'); p2.set_input_files('#importFile','/tmp/t/p1-backup.json'); p2.wait_for_timeout(1200); print("restore fresh browser:", p2.inner_text('#msg'), "| briefs:", p2.evaluate("EditoraStudio.state.briefs.length"), "| approved kept:", p2.evaluate("EditoraStudio.state.briefs.filter(b=>b.approved).length"))
    del data['briefs']; json.dump(data,open('/tmp/t/old-format.json','w')); ctx3=b.new_context(); p3=ctx3.new_page(); p3.goto(BASE+'studio.html'); p3.wait_for_selector('#b_name', state='attached'); nav(p3,'backup'); p3.set_input_files('#importFile','/tmp/t/old-format.json'); p3.wait_for_timeout(1000); print("old-format backup (no briefs):", p3.inner_text('#msg'))
    print("problems:", logs or "none"); b.close()
