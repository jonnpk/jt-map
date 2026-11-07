const fs=require('fs');const g=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
console.log('features',g.features.length,'keys',Object.keys(g.features[0].properties));
const sido={};const sgg={};
for(const f of g.features){const p=f.properties;sido[p.sido+' '+p.sidonm]=(sido[p.sido+' '+p.sidonm]||0)+1;
const k=p.sido+'|'+p.sidonm+'|'+p.sgg+'|'+p.sggnm;sgg[k]=(sgg[k]||0)+1;}
console.log(sido);
const bySido={};for(const k of Object.keys(sgg).sort()){const [a,b,c,d]=k.split('|');(bySido[b]=bySido[b]||[]).push(c+':'+d);}
for(const s in bySido)console.log('\n'+s+' ('+bySido[s].length+')\n '+bySido[s].join(', '));
console.log('\n광주 관련:');const seen=new Set();for(const f of g.features){const p=f.properties;if(/광주/.test(p.adm_nm)){const k=p.sido+' '+p.sidonm+' / '+p.sgg+' '+p.sggnm;if(!seen.has(k)){seen.add(k);console.log(' ',k,' 예:',p.adm_nm,p.adm_cd2);}}}
