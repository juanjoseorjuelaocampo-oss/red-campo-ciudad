import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordatorios } from './recordatorios.ts';
import { calcular, corte, type Datos, type Hecho } from './reglas.ts';

const S = '2027-01-09', ANTES = corte(S) - 3600000;
test('a cada quien se le recuerda lo suyo, y nada que ya pasó', () => {
  let n = 0; const hechos: Hecho[] = [], haz = (autor: string, datos: Datos, id = `h${n}`) => hechos.push({ id, ts: ANTES + n++, autor, datos });
  for (const [id, rol] of [['rosa', 'campesino'], ['luis', 'campesino'], ['julian', 'transportador'], ['ana', 'comprador'], ['beto', 'comprador']] as const) haz('', { tipo: 'persona', nombre: id, celular: '', rol, condiciones: 1 }, id);
  for (const f of ['rosa', 'luis']) haz(f, { tipo: 'oferta', id: `o-${f}`, producto: 'x', variedad: '', medida: 'kilo', precio: 1000, cantidad: 90, dura: '' });
  haz('julian', { tipo: 'tomar', salida: S, valor: 30000 });
  for (let i = 0; i < 5; i++) haz('ana', { tipo: 'pedido', salida: S, direccion: 'a', codigo: '1234', items: [{ oferta: 'o-rosa', cantidad: 1 }] });
  const { estado, rechazados } = calcular(hechos); assert.deepEqual(rechazados, []);
  const de = (id: string, ts = ANTES + 1000) => recordatorios(estado, [id], ts).map((r) => [new Date(r.ts - 5 * 3600000).toISOString().slice(5, 16), r.texto]);
  assert.deepEqual(de('ana'), [['01-07T18:05', 'Mira si sale tu pedido del sábado 9.'], ['01-09T07:00', 'Hoy llega tu pedido. Ten a la mano el código.']]);
  assert.deepEqual(de('rosa'), [['01-07T18:05', 'Mira si vendiste algo para el sábado 9.'], ['01-08T16:00', 'Mañana pasan por lo que vendiste. Mira qué alistar.']]);
  assert.deepEqual(de('luis').length, 1);
  assert.deepEqual(de('julian').map((x) => x[0]), ['01-07T18:05', '01-09T05:00']);
  assert.deepEqual([de('beto'), de('ana', Date.parse(`${S}T08:00:00-05:00`))], [[], []]);
});
