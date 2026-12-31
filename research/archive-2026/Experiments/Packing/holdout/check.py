import json
from pathlib import Path
cases=json.loads(Path('cases.json').read_text())
proofs=json.loads(Path('proof.json').read_text())
assert len(cases)==len(proofs)==len(set(c['id'] for c in cases))==32
roots=children=0
def overlap(a,b,k,l):
    return max(0,min(a[k]+a[l],b[k]+b[l])-max(a[k],b[k]))
for c,p in zip(cases,proofs):
    assert c['id']==p['id']
    items={i['id']:i for i in c['items']}
    assert len(items)==len(c['items'])
    if p['kind']=='impossible': continue
    assert p['kind']=='solvable'
    out=p['out']
    W,D,H=c['innerMm']; w,d=c['openingMm']
    ox,oy=(W-w)/2,(D-d)/2
    assert out['status']=='candidate' and out['left']==[]
    assert out['massG']==sum(i['massG'] for i in items.values())<=c['limitG']
    assert sorted(i['id'] for i in out['plan']+out['nested'])==sorted(items.keys())
    assert sorted((i['id'],i['inside']) for i in out['nested'])==sorted((k,i['inside']) for k,i in items.items() if 'inside' in i)
    def group(item):
        sub=[i for i in items.values() if i.get('inside')==item['id']]
        if sub:
            assert all(all(v<=V for v,V in zip(k['sizeMm'],item['sizeMm'])) for k in sub)
            assert any(sum(k['sizeMm'][j] for k in sub)<=item['sizeMm'][j] for j in range(3))
        total=[item]+[child for it in sub for child in group(it)]
        if any(it.get('fragile') for it in total): assert item.get('protected')
        return total
    past=[]; uncovered=set()
    for q in out['plan']:
        i=items[q['id']]; assert 'inside' not in i
        g=group(i)
        if any(a.get('fragile') or a.get('first') for a in g): uncovered.add(q['id'])
        u,v,h=i['sizeMm']; size=[q[k] for k in 'wdh']
        assert size==[u,v,h] or (size==[v,u,h] and all(a['turn'] for a in g))
        assert all(type(q[k]) is int for k in 'xyzwdh')
        assert ox<=q['x']<=W-ox-q['w'] and oy<=q['y']<=D-oy-q['d'] and 0<=q['z']<=H-h
        support=0
        for b in past:
            area=overlap(q,b,'x','w')*overlap(q,b,'y','d')
            if area:
                assert b['id'] not in uncovered and b['z']+b['h']<=q['z']
                if b['z']+b['h']==q['z']: support+=area
        assert q['z']==0 or support==q['w']*q['d']
        past.append(q)
    roots+=len(past);children+=len(out['nested'])
print('Checked',len(cases),'pairs,',sum(p['kind']=='solvable' for p in proofs),'witnesses,',roots,'root placements and',children,'nested records.')
for c,p in zip(cases,proofs):
    if p['kind']=='impossible': print(c['id'],c['openingMm'],c['innerMm'][2],[(i['sizeMm'],i['turn']) for i in c['items']],sum(i['massG'] for i in c['items'])-c['limitG'],p['reason'])
