const fs=require('fs');const g=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
for(const f of g.features){const gm=f.geometry;const polys=gm.type==='Polygon'?[gm.coordinates]:gm.coordinates;
const holes=polys.reduce((s,p)=>s+p.length-1,0);
if(holes||['서울','부산','광주','인천','수원시','창원시'].includes(f.properties.name))console.log(f.properties.name,'조각',polys.length,'구멍',holes);}
