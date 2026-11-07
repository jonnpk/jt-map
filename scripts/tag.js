// 각 행정동에 "어느 지역으로 합쳐질지"(id, name, sido) 라벨을 붙인다.
const fs = require('fs');
const [,, inFile, outFile] = process.argv;
const g = JSON.parse(fs.readFileSync(inFile, 'utf8'));
const METRO = { '11':'서울', '26':'부산', '27':'대구', '28':'인천', '30':'대전', '31':'울산', '36':'세종' };
const GWANGJU_GU = new Set(['12210','12240','12270','12300','12330']); // 동구 서구 남구 북구 광산구
for (const f of g.features) {
  const p = f.properties; let id, name, sido = p.sidonm;
  if (METRO[p.sido]) { id = p.sido + '000'; name = METRO[p.sido]; }
  else if (GWANGJU_GU.has(p.sgg)) { id = '29000'; name = '광주'; }
  else {
    const m = p.sggnm.match(/^(.+?시)(.+구)$/);           // 예: 수원시장안구 → 수원시
    if (m) { id = p.sgg.slice(0, 4) + '0'; name = m[1]; }
    else   { id = p.sgg; name = p.sggnm; }
  }
  f.properties = { id, name, sido };
}
fs.writeFileSync(outFile, JSON.stringify(g));
