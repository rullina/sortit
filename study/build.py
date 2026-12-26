"""Build a standalone, offline desktop study from cached or upstream files."""
import base64,hashlib,html,json,mimetypes,pathlib,re,subprocess,sys,os
P=pathlib.Path
os.chdir(P(__file__).resolve().parent)
def data(path):
    p=P(path)
    return 'data:'+mimetypes.guess_type(p.name)[0]+';base64,'+base64.b64encode(p.read_bytes()).decode()
def digest(path):
    return hashlib.sha256(P(path).read_bytes()).hexdigest()
assets=json.loads(P('assets.json').read_text())
pins=json.loads(P('pins.json').read_text())
links=json.loads(P('links.json').read_text())
P('cache').mkdir(exist_ok=True)
for name,url in assets.items():
    dest=P('cache',name)
    if not dest.exists():
        subprocess.run(['curl','--proto','=https','--proto-redir','=https','-fsSL','--max-time','75',url,'-o',str(dest)],check=True)
    if digest(dest)!=pins[name]:
        raise SystemExit('Upstream asset changed. Inspect and verify before updating pins.json: '+name)
if not P('hero.png').exists():
    subprocess.run(['node','room.js'],check=True)
    subprocess.run(['blender','-b','--factory-startup','--python-exit-code','1','--python','render.py'],check=True)
def link(m):
    return '<a class="source" target="_blank" rel="noreferrer" href="'+html.escape(links[m[1]])+'">'+m[2]+'</a>'
s=re.sub(r'@([a-z0-9]+)\[([^\]]+)\]',link,P('template.html').read_text())
for name in assets:
    if name.endswith(('.jpg','.png')):
        s=s.replace('@@'+name,data('cache/'+name))
v={'font':data('cache/face.ttf'),'hero':data('hero.png'),'licenses':html.escape(P('cache/license').read_text()+'\n'+P('cache/OFL.txt').read_text()),'three':P('cache/three.js').read_text(),'studio':P('room.js').read_text().split("if(typeof module")[0],'demo':P('demo.js').read_text(),'packing':P('packing.js').read_text()}
for key,val in v.items():
    s=s.replace('@@'+key,val)
P('Sortit.html').write_text(s,encoding='utf8')
print(len(s),digest('Sortit.html'))
