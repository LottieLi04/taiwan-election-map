import json,collections as co
from pathlib import Path
def read(k):return json.loads(Path('d/'+k+'.json').read_text())
nat=read('nat');results=co.defaultdict(dict)
def total(rows):return list(map(sum,zip(*rows)))
for code in nat['code'].values():
 cf=read(code)
 for year,pref in [('Y2016','A'),('Y2024','')]:
  ds=next(e['ds']for e in cf['el']if e['s']==year)
  groups=co.defaultdict(dict)
  for k,v in cf['v'].items():
   if year in v:groups[k.split('|')[0]][k]=ds[v[year][0]]
  for vs in groups.values():
   for k,i in list(vs.items()):
    vs[k.replace('[','').replace(']','').replace('舘','館')]=i
  for sl in nat['slots']:
   if not sl.get('event') or sl.get('code',code)!=code:continue
   s=sl['id'];data=read('ballots/'+s)[code];z=next(iter(nat['res'][s].values())) if sl.get('code') else next(iter(nat['res'][s].values()))
   def put(i,v,p,reason):
    results[i][s]=dict(v=v,p=p,c=z['c'],scope=reason)
   if sl.get('code') and s not in ['D2020-3','B2020-64000','D2021-4','D2021-5','B2006-10020-1']:
    old=sl['year']<2020
    num={'D2015-1':4,'D2017-2':12,'D2021-6':2,'D2022-7':5,'B2010-66000-3':7}.get(s,int(s.split('-')[-1]))
    if old!=bool(pref):
     if code in ['10004','67000','10013'] or (code=='66000' and num in [2,7]):
      # Relate a former district only to districts sharing villages with it.
      election='Y2016' if old else 'Y2024'
      target=('A' if old else '')+cf['name']+str(num).zfill(2)
      original=next(e['ds'] for e in cf['el'] if e['s']==election)
      overlap={ds[v[year][0]] for v in cf['v'].values() if election in v and year in v and original[v[election][0]]==target}
      for i in overlap:put(i,z['v'],z.get('p'),'舊新選區部分重疊 · 列當時原選區全數')
      continue
    i=pref+cf['name']+str(num).zfill(2)
    assert i in ds,(s,i,ds)
    put(i,z['v'],z.get('p'),'原選區合計' if old==bool(pref) else '原選區合計 · 跨屆對照')
    continue
   for i in ds:
    if len(ds)==1 and not sl.get('code'):put(i,z['v'],z.get('p'),'全縣市');continue
    arr=[];profiles=[];partial=False
    for t,vs in groups.items():
     if i not in vs.values():continue
     if t not in data['t']:continue
     if len(set(vs.values()))==1:
      arr.append(data['t'][t]);profiles.append(data['tp'].get(t));continue
     sub=[k for k in data['v'] if k.startswith(t+'|')]
     if not sub or total([data['v'][k] for k in sub])!=data['t'][t]:
      partial=True;continue
     for k in sub:
      if vs.get(k)==i:arr.append(data['v'][k]);profiles.append(data['vp'].get(k))
    if not arr or partial:continue
    scope='選區內加總'
    if sl.get('code') and s not in ['B2020-64000','D2020-3']:scope='選區內部分地區'
    if any(k not in groups[k.split('|')[0]] for k in data['v'] if i in groups[k.split('|')[0]].values() and len(set(groups[k.split('|')[0]].values()))>1):
     scope='已對應村里 · 部分'
    put(i,total(arr),total(profiles) if all(profiles) else None,scope)
assert len(results)==146
assert results['台北市05']['D2022-7']['v']==[54813,43340,98153]
assert {s for v in results.values() for s in v}=={s['id'] for s in nat['slots'] if s.get('event')}
for votes in results.values():
 for record in votes.values():
  assert not record['p'] or record['v'][-1]==record['p'][1]-record['p'][2]
Path('d/district-events.json').write_text(json.dumps(results,ensure_ascii=False,separators=(',',':')))
