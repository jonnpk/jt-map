const fs=require('fs');const g=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const F=g.features;console.log('지역 수:',F.length);
const by={};for(const f of F){const p=f.properties;(by[p.sido]=by[p.sido]||[]).push(p);}
for(const s of Object.keys(by)){const a=by[s].sort((x,y)=>x.id.localeCompare(y.id));console.log(`\n[${s}] ${a.length}개\n  `+a.map(p=>`${p.name}(${p.id})`).join(', '));}
const ids=F.map(f=>f.properties.id);console.log('\nid 중복:',ids.length-new Set(ids).size);
console.log('속성 키:',[...new Set(F.flatMap(f=>Object.keys(f.properties)))]);
console.log('"구"로 끝나는 이름:',F.filter(f=>/구$/.test(f.properties.name)).map(f=>f.properties.name));
const metro=/광역시|특별시$|특별자치시/;
console.log('광역시·특별시 소속 군:',F.filter(f=>/군$/.test(f.properties.name)&&metro.test(f.properties.sido)).map(f=>f.properties.name));
for(const n of ['기장군','달성군','군위군','강화군','옹진군','울주군'])console.log(' ',n,F.some(f=>f.properties.name===n)?'남아있음!':'없음 (광역시에 포함됨)');
console.log('geometry 없는 지역:',F.filter(f=>!f.geometry).length);
