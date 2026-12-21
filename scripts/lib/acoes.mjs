// Inventário das ações da interface: as tratadas em 14-eventos.js (case 'x') e as que alguma tela emite (data-acao="x"
// literal, ou o nome entre aspas noutro arquivo, para os botões montados por função). Usado por acoes.test.mjs para
// garantir que nenhuma ação alcançável antes de um redesenho deixe de ser alcançável depois.
import fs from 'node:fs';
import path from 'node:path';
export function inventario(raiz) {
  const dir = path.join(raiz, 'src/js');
  const arqs = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
  const ev = fs.readFileSync(path.join(dir, '14-eventos.js'), 'utf8');
  const tratadas = new Set([...ev.matchAll(/case '([\w-]+)'/g)].map((m) => m[1]));
  const fora = arqs.filter((f) => f !== '14-eventos.js').map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + fs.readFileSync(path.join(raiz, 'src/app.html'), 'utf8');
  const literal = new Set([...(fora + ev).matchAll(/data-acao=\\?["']([\w-]+)/g)].map((m) => m[1]));
  const citadas = new Set([...fora.matchAll(/'([\w-]+)'/g)].map((m) => m[1]));
  const alcancaveis = [...tratadas].filter((a) => literal.has(a) || citadas.has(a)).sort();
  return { tratadas: [...tratadas].sort(), alcancaveis, semEmissor: [...tratadas].filter((a) => !alcancaveis.includes(a)).sort() };
}
