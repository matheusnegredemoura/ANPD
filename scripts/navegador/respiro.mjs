// Respiro na explicação: o comentário longo do item chega em parágrafos curtos, com o veredito e as referências em
// negrito e a citação literal longa em bloco; o comentário curto fica num parágrafo só. O texto segue justificado,
// não estoura a largura do celular e os termos do glossário continuam tocáveis, nos dois temas.
import { abrirNavegador, placar, abrirRoteiro } from './comum.mjs';
import { abrirSemeado, banco, responderItem } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const simples = (q) => !q.al && q.ap == null;
const longo = banco().Q.find((q) => simples(q) && q.c.length > 600 && /^(Errado|Certo)\./.test(q.c));
const citado = banco().Q.find((q) => simples(q) && /“[^“”]{80,}”[.;:]?( [A-ZÀ-Ú“(]|$)/.test(q.c));
const curto = banco().Q.find((q) => simples(q) && q.c.length < 120);

for (const tema of ['claro', 'escuro']) {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, maisDia: true, largura: 390, altura: 844, tema });
  // A folha do item é a mesma da revisão de erros e do resultado (ação revisar-item)
  const abrir = async (id) => {
    await p.evaluate((q) => { const b = document.createElement('button'); b.dataset.acao = 'revisar-item'; b.dataset.q = q; b.dataset.r = 'X'; document.querySelector('#conteudo').appendChild(b); b.click(); b.remove(); }, id);
    await p.waitForSelector('#folha:not([hidden]) .explica .coment');
    return p.evaluate(() => {
      const c = document.querySelector('#folha .coment'), ps = [...c.querySelectorAll('p')], cs = getComputedStyle(ps[0]);
      return { ps: ps.length, maior: Math.max(...ps.map((x) => x.textContent.length)), ver: c.querySelector('strong.ver')?.textContent || '', fortes: c.querySelectorAll('strong').length, bloco: c.querySelector('blockquote')?.textContent || '', italico: c.querySelector('blockquote') ? getComputedStyle(c.querySelector('blockquote')).fontStyle : '',
        alinhado: cs.textAlign, fonte: parseFloat(cs.fontSize), entrelinha: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize), vao: ps[1] ? ps[1].getBoundingClientRect().top - ps[0].getBoundingClientRect().bottom : 0,
        sobra: document.documentElement.scrollWidth - innerWidth, folga: c.getBoundingClientRect().right <= innerWidth, texto: c.textContent, html: c.innerHTML, termos: document.querySelectorAll('#folha .explica .termo').length };
    });
  };
  const fechar = () => p.click('#folha [data-acao="fechar-folha"]');

  await passo(tema + ': comentário longo em parágrafos curtos, com veredito e referências em negrito', async () => {
    const m = await abrir(longo.id);
    conferir('mais de um parágrafo', m.ps >= 2, String(m.ps));
    conferir('nenhum parágrafo passa de 480 caracteres', m.maior <= 480, String(m.maior));
    conferir('veredito em negrito', /^(Errado|Certo)$/.test(m.ver), m.ver);
    conferir('negrito com parcimônia (até 5)', m.fortes >= 1 && m.fortes <= 5, String(m.fortes));
    conferir('texto igual ao do banco', m.texto.replace(/\s+/g, '') === longo.c.replace(/\s+/g, ''));
    conferir('justificado, com 16px ou mais e entrelinha de 1,5 ou mais', m.alinhado === 'justify' && m.fonte >= 16 && m.entrelinha >= 1.5, m.alinhado + ' ' + m.fonte + ' ' + m.entrelinha.toFixed(2));
    conferir('há espaço entre os parágrafos', m.vao >= 8, String(m.vao));
    conferir('não estoura a largura do celular', m.sobra <= 0 && m.folga, String(m.sobra));
    conferir('os termos do glossário continuam no comentário', m.termos >= 1, String(m.termos));
    await p.locator('#folha .coment .termo').first().click();
    await p.waitForSelector('#folha:not([hidden]) :is(.gloss-item, h2)');
    conferir('tocar no termo abre o glossário', !(await p.locator('#folha .coment').count()) && (await p.locator('#folha:not([hidden])').count()) === 1);
    await fechar();
  });
  await passo(tema + ': citação literal longa vira bloco em itálico', async () => {
    const m = await abrir(citado.id);
    conferir('bloco de citação com as aspas', /^“.{80,}”\.?$/.test(m.bloco), m.bloco.slice(0, 60));
    conferir('em itálico', m.italico === 'italic', m.italico);
    conferir('não estoura a largura do celular', m.sobra <= 0 && m.folga, String(m.sobra));
    await fechar();
  });
  await passo(tema + ': comentário curto fica como está', async () => {
    const m = await abrir(curto.id);
    conferir('um parágrafo só; em negrito, só o veredito', m.ps === 1 && m.fortes === (m.ver ? 1 : 0) && /^(Errado|Certo)$/.test(m.ver), m.ps + ' ' + m.fortes + ' ' + m.ver);
    conferir('texto igual ao do banco', m.texto === curto.c, m.texto.slice(0, 60));
    await fechar();
  });
  await passo(tema + ': na sessão, a explicação usa o mesmo formato', async () => {
    await abrirRoteiro(p);
    await p.click('#folha [data-acao="intercaladas"]');
    await p.waitForSelector('#sessao:not([hidden]) .item-num');
    for (let k = 0; k < 3; k++) {
      await responderItem(p, true); // o sorteio pode trazer múltipla escolha, que não tem o botão Certo
      conferir('item ' + (k + 1) + ': comentário no formato novo', (await p.locator('#sessao .explica .coment p').count()) >= 1);
      conferir('item ' + (k + 1) + ': sem estouro de largura', (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
      await p.click('#sessao [data-acao="proximo"]');
    }
  });
  conferir(tema + ': sem erros de console', erros.length === 0, erros.join(' | ').slice(0, 200));
  await ctx.close();
}
await browser.close();
fim();
