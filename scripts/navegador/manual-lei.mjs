// Manual de Redação na Lei seca, no celular (390x844), claro e escuro: o número do item vem em etiqueta e o nome do
// subitem é o título; os exemplos (marcação "@exemplo" da fonte) saem em bloco próprio; o quadro de pronomes de
// tratamento mostra um campo por linha; o texto fica à esquerda, sem estourar a largura. Lei com artigos não muda.
import { APP, abrirNavegador, placar, vigiarErros, foto } from './comum.mjs';
import { carregarLei } from '../lib/leis.mjs';
import { fileURLToPath } from 'node:url';

const { conferir, fim } = placar();
// A marcação não entra no texto, e aponta para linhas que existem
const manual = carregarLei(fileURLToPath(new URL('../..', import.meta.url)), 'mrpr');
conferir('a marcação de exemplo não entra no texto do Manual', !manual.artigos.some((a) => /@exemplo/.test(a.texto)));
conferir('as linhas marcadas existem', manual.artigos.every((a) => (a.ex || []).every((i) => i > 0 && i < a.texto.split('\n').length)));
const fechos = manual.artigos.find((a) => a.id === '5.1.7');
conferir('5.1.7: os dois fechos são os exemplos', JSON.stringify(fechos.ex.map((i) => fechos.texto.split('\n')[i])) === '["Respeitosamente,","Atenciosamente,"]', JSON.stringify(fechos.ex));

const browser = await abrirNavegador();
const erros = [];
for (const tema of ['light', 'dark']) {
  const nome = tema === 'light' ? 'claro' : 'escuro';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: tema });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForSelector('.aba');
  await p.click('.aba[data-vista="lei"]');
  const abrir = async (lei, rotulo) => {
    await p.selectOption('[data-acao="sel-lei"]', lei);
    await p.locator('#vista-lei .art-btn[aria-label="' + rotulo + '"]').first().click();
    await p.waitForSelector('.art-cartao .texto-lei');
  };
  const medir = () => p.evaluate(() => {
    const cs = (el) => getComputedStyle(el), lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const contraste = (el) => { let f = el; while (f && /rgba\(0, 0, 0, 0\)|transparent/.test(cs(f).backgroundColor)) f = f.parentElement; const a = lum(cs(el).color), b = lum(f ? cs(f).backgroundColor : 'rgb(255,255,255)'); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const t = document.querySelector('.art-cartao .texto-lei'), h = document.querySelector('.art-cartao h2');
    const ex = [...t.querySelectorAll('p.exemplo')], qd = [...t.querySelectorAll('p.quadro')];
    return {
      num: h.querySelector('.item-num')?.textContent, pai: h.querySelector('.item-pai')?.textContent, nome: h.querySelector('.item-nome')?.textContent,
      exemplos: ex.map((e) => e.textContent), exFundo: ex[0] ? cs(ex[0]).backgroundColor !== cs(t.querySelector('p:not(.exemplo)')).backgroundColor : null,
      exContraste: ex[0] ? contraste(ex[0]) : null, quadros: qd.length, campos: qd.map((q) => q.querySelectorAll('.q-campo').length), quebras: qd.map((q) => q.querySelectorAll('br').length),
      campoContraste: qd[0] ? contraste(qd[0].querySelector('.q-campo')) : null, numContraste: h.querySelector('.item-num') ? contraste(h.querySelector('.item-num')) : null,
      alinhamentos: [...new Set([...t.querySelectorAll('p')].map((x) => cs(x).textAlign))], manual: t.classList.contains('manual'),
      estouro: document.documentElement.scrollWidth - innerWidth, largos: [...t.querySelectorAll('p')].filter((x) => x.scrollWidth > x.clientWidth + 1).length,
    };
  });

  await abrir('mrpr', '5.1.7 Partes do documento no padrão ofício · Fechos para comunicações');
  let m = await medir();
  conferir(nome + ': número do item em etiqueta, item-pai em linha menor e subitem como título', m.num === '5.1.7' && m.pai === 'Partes do documento no padrão ofício' && m.nome === 'Fechos para comunicações', JSON.stringify([m.num, m.pai, m.nome]));
  conferir(nome + ': os dois fechos em bloco de exemplo, com fundo próprio e contraste', m.exemplos.join('|') === 'Respeitosamente,|Atenciosamente,' && m.exFundo && m.exContraste >= 7, JSON.stringify([m.exemplos, m.exFundo, m.exContraste]));
  conferir(nome + ': etiqueta do número legível', m.numContraste >= 4.5, String(m.numContraste));
  conferir(nome + ': texto à esquerda, sem estouro', m.manual && m.alinhamentos.join() === 'left' && m.estouro <= 0 && m.largos === 0, JSON.stringify([m.alinhamentos, m.estouro, m.largos]));
  await p.screenshot({ path: foto('manual-lei-' + nome + '-fechos.png') });

  await p.click('[data-acao="voltar-lei"]');
  await abrir('mrpr', '4.1 Pronomes de tratamento');
  m = await medir();
  conferir(nome + ': 13 linhas do quadro, cada uma com 5 campos, um por linha', m.quadros === 13 && m.campos.every((n) => n === 5) && m.quebras.every((n) => n === 4), JSON.stringify([m.quadros, m.campos, m.quebras]));
  conferir(nome + ': rótulo dos campos legível, sem estouro', m.campoContraste >= 4.5 && m.estouro <= 0 && m.largos === 0, JSON.stringify([m.campoContraste, m.estouro, m.largos]));
  conferir(nome + ': item sem item-pai tem só número e nome', m.num === '4.1' && m.pai == null && m.nome === 'Pronomes de tratamento', JSON.stringify([m.num, m.pai, m.nome]));
  await p.screenshot({ path: foto('manual-lei-' + nome + '-quadro.png') });

  // Lei com artigos: nada de etiqueta, de exemplo nem de classe de manual
  await p.click('[data-acao="voltar-lei"]');
  await abrir('lgpd', 'Art. 7º');
  m = await medir();
  conferir(nome + ': artigo de lei continua como era', m.num == null && !m.manual && m.exemplos.length === 0 && m.quadros === 0 && m.alinhamentos.includes('justify'), JSON.stringify([m.num, m.manual, m.alinhamentos]));
  await ctx.close();
}
conferir('sem erros de script', erros.length === 0, erros.join(' | '));
await browser.close();
fim();
