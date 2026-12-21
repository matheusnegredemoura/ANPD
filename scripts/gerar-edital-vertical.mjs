// Gera dados/edital-vertical.json: cada item numerado do conteúdo programático do cargo 3 (Edital nº 1 – ANPD, item
// 17.2.2 e cargo 3), com o texto do edital (scripts/lib/edital.mjs) e o mapa feito à mão para o material do painel
// (scripts/lib/edital-mapa.mjs). Rode depois de mexer no mapa: node scripts/gerar-edital-vertical.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISCIPLINAS_EDITAL, lerEdital } from './lib/edital.mjs';
import { MAPA } from './lib/edital-mapa.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const itens = lerEdital();
const chaves = new Set(itens.map((i) => i.disc + ' ' + i.num));
for (const k of Object.keys(MAPA)) if (!chaves.has(k)) throw new Error('mapa com item que não existe no edital: ' + k);
const saida = {
  fonte: 'Edital nº 1 – ANPD, de 18/12/2026 (DOU de 21/12/2026): conhecimentos básicos (item 17.2.2) e específicos do cargo 3, qualquer formação',
  disciplinas: DISCIPLINAS_EDITAL,
  itens: itens.map((i) => {
    const m = MAPA[i.disc + ' ' + i.num] || {};
    const o = { disc: i.disc, num: i.num, texto: i.texto, blocos: m.b || [], subtemas: m.s || [], normas: m.n || [] };
    if (m.t) o.termos = m.t;
    if (m.obs) o.obs = m.obs;
    return o;
  }),
};
writeFileSync(join(RAIZ, 'dados', 'edital-vertical.json'), JSON.stringify(saida, null, 1) + '\n');
console.log(saida.itens.length + ' itens gravados em dados/edital-vertical.json');
