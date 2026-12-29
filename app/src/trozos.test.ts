import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_PAQUETE } from './paquete.ts';
import { TROZO, armador, partir } from './trozos.ts';

const armar = (t: string[]) => { const a = armador(); return t.map(a).filter((x) => x !== undefined); };

test('ida y vuelta, en desorden y con repetidos', () => {
  const texto = 'a'.repeat(TROZO - 1) + '😀' + 'ñ'.repeat(TROZO * 2);
  const t = partir(texto);
  assert.equal(t.length, 4);
  assert.ok(t.every((x) => !/[\ud800-\udbff]$/.test(x)));
  assert.deepEqual(armar([...t].reverse()), [texto]);
  assert.deepEqual(armar([t[0], t[0], ...t.slice(1), t[1]]), [texto]);
  assert.deepEqual(armar(t.slice(1)), []);
});

test('el tope completo pasa', () => {
  const texto = 'x'.repeat(MAX_PAQUETE);
  assert.equal(armar(partir(texto))[0]?.length, MAX_PAQUETE);
  assert.throws(() => partir(texto + 'x'));
});

test('rechaza lo que no cuadra', () => {
  for (const malo of ['hola', '1/1:a', '0/0:a', '0/9999:a', '0/1:', `0/1:${'a'.repeat(TROZO + 1)}`]) assert.throws(() => armador()(malo), Error, malo.slice(0, 20));
  const a = armador(); a('0/3:a');
  assert.throws(() => a('1/2:b'));
  const g = armador(), lleno = 'x'.repeat(TROZO);
  assert.throws(() => { for (let i = 0; i < 501; i++) g(`${i}/501:${lleno}`); });
});
