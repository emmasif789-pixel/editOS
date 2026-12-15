import base64, datetime, json, re, subprocess
from playwright.sync_api import sync_playwright
recent=(datetime.date.today()-datetime.timedelta(days=7)).isoformat(); BASE='http://127.0.0.1:8080/'; logs=[]
SEED="""async(recent)=>{
 const brand={id:'b1',name:'Lahore Roast Co',industry:'Specialty coffee',products:'Single-origin beans, cold brew, brewing gear',audience:'Home brewers and coffee lovers in Lahore',objective:'Grow a community of home brewers',audienceInterests:['latte art','brewing tips'],audienceProblems:['bitter coffee at home'],contentPillars:['brewing education'],restrictions:['alcohol'],competitors:['Starbucks'],approvedClaims:['Roasted in Lahore'],languages:['English'],createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z'};
 const ref={id:'r1',url:'https://www.instagram.com/reel/abc/',platform:'instagram',observedAt:recent,description:'Overhead shot of a barista pouring latte art with only the sound of milk and brewing equipment, ending on the cup rotating.',caption:'Latte art satisfying coffee',topic:'latte art',format:'Overhead ASMR pour',transcript:'',metrics:{views:250000,likes:20000,comments:500,shares:1000,saves:3000},screenshots:[{id:'f',name:'x',type:'image/png',size:1}],confidence:'medium',twist:'Show the same pour with our Lahore single-origin beans and explain why the crema differs, as a short brewing lesson',production:{footage:['own_phone'],complexity:'simple'},verified:{claimed:false,note:''},submittedAt:'2026-12-01T00:00:00Z',userDecision:'pending'};
 const res=StudioEngine.scoreReference(ref,brand,[ref],new Date()), out=StudioBrief.generate(ref,brand,res,{mode:'reference-led'});
 const fix=out.briefs.find(b=>b.framework.id==='problem-fix'), how=out.briefs.find(b=>b.framework.id==='how-to');
 const now='2026-12-02T00:00:00Z', put=(d,s,v)=>new Promise((r,j)=>{const t=d.transaction(s,'readwrite');t.objectStore(s).put(v);t.oncomplete=r;t.onerror=()=>j(t.error)});
 const d=await new Promise((r,j)=>{const q=indexedDB.open('editora-studio',2);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
 await put(d,'brands',brand);await put(d,'refs',ref);await put(d,'settings',{key:'activeBrandId',value:'b1'});
 await put(d,'briefs',{...fix,id:'brief_fix',refId:'r1',brandId:'b1',approved:true,createdAt:now,updatedAt:now});
 await put(d,'briefs',{...how,id:'brief_how',refId:'r1',brandId:'b1',approved:false,createdAt:now,updatedAt:now});
 d.close(); return {fixUnresolved:fix.unresolved, fixScenes:fix.scenes.map(s=>s.title+' '+s.dur+'s'), res:res.label};}"""
def grab(pg,path):
    d=pg.evaluate("""async()=>{const r=await fetch(document.getElementById('dl').href);const b=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)}""")
    open(path,'wb').write(base64.b64decode(d))
WHITE="""()=>{const c=document.getElementById('canvas'),x=c.getContext('2d'),H=c.height,W=c.width,d=x.getImageData(0,Math.floor(H*.78),W,Math.floor(H*.19)).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>235&&d[i+1]>235&&d[i+2]>235)n++;return n}"""
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(accept_downloads=True,viewport={'width':1300,'height':1000}); pg=ctx.new_page()
    pg.on('pageerror',lambda e:logs.append("PAGEERROR "+str(e)[:200])); pg.on('console',lambda m:logs.append("console.error "+m.text[:140]) if m.type=='error' else None)
    pg.goto(BASE+'studio.html'); pg.wait_for_selector('#b_name',state='attached'); print("seeded:",pg.evaluate(SEED,recent)); pg.reload(); pg.wait_for_selector('#b_name',state='attached')
    pg.click('#nav button[data-s=briefs]'); print("briefs:",pg.evaluate("EditoraStudio.state.briefs.map(b=>b.framework.id+(b.approved?' [approved]':' [not approved]'))"))
    pg.locator('#briefList .brief').filter(has_text='3-step how-to').get_by_role('button',name='Send to editor').click(); pg.wait_for_timeout(300); print("send unapproved ->",pg.inner_text('#msg'))
    pg.locator('#briefList .brief').filter(has_text='Problem → fix').get_by_role('button',name='Send to editor').click(); pg.wait_for_url('**/editor.html**'); pg.wait_for_selector('#planPanel',state='visible',timeout=10000); pg.wait_for_timeout(500)
    print("editor msg:",pg.inner_text('#msg'),"| url hash cleared:",'#' not in pg.url,"| format:",pg.input_value('#fmt'))
    print("scene rows:",pg.locator('#planBody [data-scene]').count(),"| scene-bound texts:",pg.evaluate("EditoraEditor.state.texts.filter(t=>t.scene!=null).map(t=>t.scene+':'+t.text.slice(0,18))"))
    print("handoff consumed (one-time):",pg.evaluate("localStorage.getItem('editora.handoff')===null"))
    for i,f in [(0,'A'),(1,'B'),(2,'C')]: pg.set_input_files(f'#scenefile{i}',f'/tmp/t/{f}.webm'); pg.wait_for_timeout(1200)
    print("after footage:",pg.inner_text('#timeLbl'),"| msg:",pg.inner_text('#msg')[:75]); print(" windows:",pg.evaluate("JSON.stringify(EditoraEditor.sceneWindows())"))
    print(" summary:",pg.locator('#planBody p.mut').first.inner_text()[:130]); print(" status tags:",pg.locator('#planBody .row .btns .tag').all_inner_texts()); print(" buttons:",pg.locator('#planBody .row .btns label.btn').all_inner_texts())
    pg.evaluate("document.getElementById('scrub').value=5000;document.getElementById('scrub').dispatchEvent(new Event('input',{bubbles:true}))"); pg.wait_for_timeout(700); w1=pg.evaluate(WHITE)
    pg.check('#planSubs'); pg.wait_for_timeout(700); w2=pg.evaluate(WHITE); print("subtitle toggle: white pixels in bottom band",w1,"->",w2,"(more = subtitles drawn)")
    pg.click('#exportBtn'); pg.wait_for_selector('#dl',timeout=70000); grab(pg,'/tmp/t/p2.webm'); print("export:",pg.inner_text('#status'))
    pg.wait_for_timeout(2500); pg.goto(BASE+'editor.html'); pg.wait_for_selector('#planPanel',state='visible',timeout=10000); pg.wait_for_timeout(800)
    print("after reload: rows",pg.locator('#planBody [data-scene]').count(),"| label",pg.inner_text('#timeLbl'),"| windows",pg.evaluate("JSON.stringify(EditoraEditor.sceneWindows())"),"| subs kept:",pg.evaluate("EditoraEditor.state.plan.subtitles"))
    pg.set_input_files('#scenefile1','/tmp/t/A.webm'); pg.wait_for_timeout(1200); print("replace scene 2 footage -> clips:",pg.evaluate("EditoraEditor.state.clips.map(c=>c.sceneIdx+':'+c.name+':'+(c.end-c.start).toFixed(1))"))
    pg.get_by_role('button',name='Remove plan').click(); pg.wait_for_timeout(500); print("remove plan -> panel hidden:",not pg.is_visible('#planPanel'),"| scene texts left:",pg.evaluate("EditoraEditor.state.texts.filter(t=>t.scene!=null).length"),"| clips kept:",pg.evaluate("EditoraEditor.state.clips.length"))
    # bad / missing handoffs
    pg.evaluate("localStorage.setItem('editora.handoff','{not json')"); pg.goto(BASE+'editor.html?x=1#from-studio'); pg.wait_for_timeout(1200); print("garbage handoff ->",pg.inner_text('#msg')[:90])
    pg.evaluate("localStorage.setItem('editora.handoff',JSON.stringify({v:1,brief:{id:'x',title:'t',hook:'h',cta:'c',format:{aspect:'9:16'},captions:[],editing:[],scenes:[{title:'a',dur:-5,line:'',onScreen:'',footage:'',shot:''}]}}))"); pg.goto(BASE+'editor.html?x=2#from-studio'); pg.wait_for_timeout(1200); print("bad scene handoff ->",pg.inner_text('#msg')[:90])
    pg.goto(BASE+'editor.html?x=3#from-studio'); pg.wait_for_timeout(1200); print("no handoff waiting ->",pg.inner_text('#msg')[:90]); print("problems:",logs or "none"); b.close()
subprocess.run("cd /tmp/t && rm -f q_*.png; for t in 1.5 5.0 11.0; do ffmpeg -v error -y -i p2.webm -ss $t -frames:v 1 q_$t.png; done; ffmpeg -i p2.webm -f null - 2>&1 | grep -oE 'time=[0-9:.]+' | tail -1 | sed 's/^/exported length: /'",shell=True)
from PIL import Image; import numpy as np
for t,expect in [('1.5','red bg, text in CENTRE (hook)'),('5.0','blue bg, text at BOTTOM only'),('11.0','green bg (scene 3), text at bottom')]:
    im=np.array(Image.open(f'/tmp/t/q_{t}.png').convert('RGB')).astype(int); H,W,_=im.shape; bg=tuple(int(v) for v in im[int(.3*H),int(.08*W)]); wh=lambda a,c:int(((im[int(a*H):int(c*H)]>235).all(axis=2)).sum())
    print(f" t={t}s bg={bg} centre-white={wh(.4,.6)} bottom-white={wh(.78,.97)}  <- expect {expect}")
