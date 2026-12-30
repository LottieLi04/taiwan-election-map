// Run with Node.js. No dependencies or network access required.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const read = file => JSON.parse(fs.readFileSync(path.join(__dirname, '..', file)));
const nat = read('d/nat.json');
const expected = {
  P2020:17226, Q2020:17226, Y2020:17224,
  'R2021-17':17479, 'R2021-18':17479, 'R2021-19':17479, 'R2021-20':17479,
  L2022:17649, P2024:17795, Q2024:17795, Y2024:17795, 'R2025-21':17832, L2026:18248
};
const sum = xs => xs.reduce((a,b) => a+b, 0);
for (const [slot,count] of Object.entries(expected)) {
  const year = slot.slice(1,5);
  let total = 0, mapped = 0;
  for (const [name,code] of Object.entries(nat.code)) {
    const id = slot+'_'+code;
    const {c,v,r,checks,sources} = read('d/stations/'+id+'.json');
    const numbers = Object.keys(r).map(Number);
    const linked = new Set(Object.values(v).flat());
    const areas = new Set(Object.values(v).filter(ns=>ns.length===1).flat());
    for (const n of linked) assert.ok(r[n],id+' #'+n);
    for (const n of numbers) {
      const [district,votes,[electors,cast,invalid],place,lin] = r[n];
      const [type,ref] = checks[n];
      assert.ok(['a','b','g','o','u','v','x'].includes(type));
      assert.equal(type==='u', !lin,id+' #'+n);
      assert.ok(ref===-1 || sources[ref].startsWith('https://'),id);
      assert.equal(votes.length,c[district].length+1,id);
      assert.equal(sum(votes.slice(0,-1)),votes.at(-1),id);
      assert.equal(votes.at(-1),cast-invalid,id);
      assert.ok(cast<=electors && invalid>=0,id);
      if (!linked.has(n)) assert.ok(code==='10020' && r[n][5].includes('原住民'),id);
    }
    assert.equal(sum(numbers.map(n=>r[n][1].at(-1))), nat.res[slot][name].v.at(-1),id);
    if (code==='63000') {
      const g = read('g/stations/lin_63000.json');
      const records = g.objects.lin.geometries;
      assert.equal(records.length,9693);
      const assigned = new Map();
      for (const n of numbers) {
        const ids = new Set();
        for (const part of r[n][4].replaceAll('鄰','').split(/[、,]/)) {
          const m = part.match(/^(\d+)(?:[–-](\d+))?$/);
          if(m) for(let i=+m[1];i<=+(m[2]||m[1]);i++) ids.add(i);
        }
        assigned.set(n,ids);
      }
      areas.clear();
      let missing=0;
      for (const {properties:{k,l}} of records) {
        const ns=v[k==='萬華|糖廍' && slot==='L2026'?'萬華|糖部':k] || [];
        const matched=ns.length===1?ns:ns.filter(n=>l.some(i=>assigned.get(n).has(i)));
        if (!matched.length) missing++;
        for (const n of matched) areas.add(n);
        if (slot==='L2026' && k==='南港|新光' && l.includes(21)) assert.deepEqual(matched,[590,591]);
      }
      assert.equal(missing,{'2020':37,'2021':27,'2022':21,'2024':17,'2025':8,'2026':1}[year]);
      if (slot==='L2026') {
        const direct = read('g/stations/areas_63000_2026.json').objects.areas.geometries;
        assert.deepEqual(direct.map(f=>f.properties.n).sort((a,b)=>a-b),numbers.sort((a,b)=>a-b));
        assert.equal(areas.size,1790);
        assert.deepEqual(v['南港|新光'], [587,588,589,590,591]);
        assert.deepEqual([587,588,589,590,591].map(i=>r[i][4]),
          ['1–5鄰','6–10鄰','13、15–18鄰','11–12、14、19–20鄰','21–25鄰']);
        const [district,votes] = r[929];
        assert.equal(votes[c[district].findIndex(([name])=>name==='蔣萬安')],353);
      }
    }
    total += numbers.length;
    mapped += areas.size;
  }
  assert.equal(total,count,slot);
  console.log(slot,total,'stations,',mapped,'with polygons');
}
