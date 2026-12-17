import Excel from 'exceljs';
import { execFileSync } from 'node:child_process';
import { writeFileSync, renameSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const host = 'https://www.ssp.sp.gov.br/';
const curl = (...args) => execFileSync('curl', ['-fsS','--max-time','600',...args], {encoding:'utf8'});
const catalog = JSON.parse(curl(host+'assets/estatistica/transparencia/spDados160_516.json').trim());
const latest = catalog.data.flatMap(x=>x.lista).filter(x=>/SPDadosCriminais_\d{4}\.xlsx$/i.test(x.arquivo))
  .sort((a,b)=>b.periodo-a.periodo)[0];
const url = host + latest.arquivo;
const dir = mkdtempSync(join(tmpdir(),'ssp-'));
const file = process.argv[2] || join(dir,'dados.xlsx');
try {
  if (!process.argv[2]) curl(url,'-o',file);
  const book = new Excel.stream.xlsx.WorkbookReader(file);
  let month = 0;
  const reports = new Map();
  for await (const sheet of book) {
    if (/^Campos/i.test(sheet.name)) continue;
    console.log(sheet.name);
    for await (const row of sheet) {
      const v = row.values;
      if (row.number === 1) {
        if (v[21] !== 'NOME_MUNICIPIO_CIRCUNSCRICAO' || v[24] !== 'NATUREZA_APURADA' || v[16] !== 'LATITUDE') throw Error('Formato SSP alterado');
        continue;
      }
      if (v[21] !== 'S.PAULO' || +v[26] !== +latest.periodo || !(+v[25]>=month && +v[25]<=12)) continue;
      const lat = +v[16], lng = +v[17];
      if (!(lat>-24.02 && lat<-23.34 && lng>-46.84 && lng<-46.35)) continue;
      if (!(v[8]>30000 && v[8]<60000 && typeof v[9]==='number' && v[9]>=0 && v[9]<1)) continue;
      const hour = Math.floor(v[9]*24+1e-7);
      const nature = String(v[24]);
      const category = nature.startsWith('ROUBO') ? 'Robbery' : nature.startsWith('FURTO') ?
        (nature.includes('VEÍCULO') ? 'Vehicle theft' : 'Theft') : nature==='LESÃO CORPORAL DOLOSA' ? 'Assault' : 'Other';
      if (+v[25]>month) { month=+v[25]; reports.clear(); }
      const key = [v[3],v[5],v[6]].join('|');
      if (!reports.has(key)) reports.set(key,{
        id:reports.size+1, lat:+lat.toFixed(3), lng:+lng.toFixed(3), category,
        neighborhood:v[13] && v[13]!=='NULL' ? v[13] : 'São Paulo',
        recordedAt:new Date((Math.floor(v[8])-25569)*86400000).toISOString().slice(0,10),
        period:hour<6 || hour>=21?'night':hour<12?'morning':hour<17?'afternoon':'evening'
      });
    }
  }
  if (!month || reports.size<100) throw Error('Dados insuficientes');
  console.log(month,latest.periodo,reports.size);
  writeFileSync('src/data/ssp.json.tmp',JSON.stringify({url,month:month+'/'+latest.periodo,occurrences:[...reports.values()]}));
  renameSync('src/data/ssp.json.tmp','src/data/ssp.json');
} finally {
  if (!process.argv[2]) unlinkSync(file);
  rmdirSync(dir);
}