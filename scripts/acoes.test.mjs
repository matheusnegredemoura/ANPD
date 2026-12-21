// Nenhuma função perdida: toda ação que a interface alcançava (lista em acoes-alcancaveis.json, tirada antes do fluxo
// guiado de 12/2026) continua tratada em 14-eventos.js e emitida por alguma tela. Ação nova entra na lista; ação que
// sai de propósito sai da lista no mesmo commit, com o motivo na mensagem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inventario } from './lib/acoes.mjs';
const base = JSON.parse(fs.readFileSync(new URL('./acoes-alcancaveis.json', import.meta.url), 'utf8'));
const agora = inventario(new URL('..', import.meta.url).pathname);
test('toda ação alcançável antes continua tratada e emitida', () => {
  const perdidas = base.filter((a) => !agora.alcancaveis.includes(a));
  assert.deepEqual(perdidas, [], 'ações que deixaram de ser alcançáveis: ' + perdidas.join(', '));
});
test('toda ação tratada tem quem a emita', () => {
  assert.deepEqual(agora.semEmissor, [], 'ações tratadas sem botão: ' + agora.semEmissor.join(', '));
});
