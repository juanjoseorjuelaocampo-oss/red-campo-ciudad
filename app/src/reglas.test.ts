import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DANINO, danos, debe, devuelve, noVa, ofrecido, porCerrar, alcanza, alertas, calcular, corte, costo, cuentas, envio, minimo, nombreFinca, pedidosDe, proximos, quedan, repetir, salidaAbierta, salidasAbiertas, semanaEn, sugerido, tachar, totalFinca, totalProducto, vacio, type Causa, type Datos, type Hecho, type Malo } from './reglas.ts';

const S = '2027-01-09', ABIERTO = corte(S) - 1000 * 60 * 60, CERRADO = corte(S) + 1000;
function libreta() {
  const hechos: Hecho[] = []; let reloj = ABIERTO;
  const intenta = (autor: string, datos: Datos, id = `h${hechos.length}`) => {
    const r = calcular([...hechos, { id, ts: ++reloj, autor, datos }]);
    if (!r.rechazados.length) hechos.push({ id, ts: reloj, autor, datos });
    return r.rechazados[0]?.motivo;
  };
  const haz = (autor: string, datos: Datos, id?: string) => assert.equal(intenta(autor, datos, id), undefined);
  const persona = (id: string, rol: 'comprador' | 'campesino' | 'transportador' | 'promotor') => haz(id, { tipo: 'persona', nombre: id, celular: '', rol, condiciones: 1 }, id);
  return { hechos, intenta, haz, persona, estado: () => calcular(hechos).estado, cerrar: () => { reloj = CERRADO; } };
}
const oferta = (id: string, cantidad = 100): Datos => ({ tipo: 'oferta', id, producto: id, variedad: '', medida: 'kilo', precio: 2200, cantidad, dura: 'Normal' });
const pedido = (items: [string, number][], codigo = '1234'): Datos => ({ tipo: 'pedido', salida: S, direccion: 'Casa', codigo, items: items.map(([oferta, cantidad]) => ({ oferta, cantidad })) });
function lista() {
  const l = libreta();
  l.persona('rosa', 'campesino'); l.persona('luis', 'campesino'); l.persona('julian', 'transportador');
  l.haz('rosa', oferta('platano')); l.haz('luis', oferta('yuca'));
  for (let i = 0; i < 10; i++) { l.persona(`c${i}`, 'comprador'); l.haz(`c${i}`, pedido([['platano', 5], ['yuca', 1]]), `p${i}`); }
  return l;
}

test('el envío es el del plan y siempre cubre el viaje', () => {
  assert.deepEqual([9, 10, 12, 14, 16, 20].map((n) => envio(n)), [12300, 11000, 9200, 7900, 7200, 6100]);
  assert.equal(minimo(), 10);
  assert.equal(alcanza(0), false);
  for (let n = 1; n < 60; n++) assert.ok(envio(n) * n >= costo(n));
});

test('el sábado abierto cambia el jueves a las 6 p. m.', () => {
  const e = vacio();
  assert.equal(salidaAbierta(e, Date.parse('2027-01-07T17:59:00-05:00')), '2027-01-09');
  assert.equal(salidaAbierta(e, Date.parse('2027-01-07T18:00:00-05:00')), '2027-01-16');
  assert.equal(salidaAbierta(e, Date.parse('2027-01-09T23:30:00-05:00')), '2027-01-16');
  assert.equal(salidaAbierta(e, Date.parse('2026-12-28T20:00:00-05:00')), '2027-01-02');
});

test('no se vende más de lo que hay, y cancelar lo devuelve', () => {
  const l = libreta();
  l.persona('rosa', 'campesino'); l.persona('ana', 'comprador'); l.haz('rosa', oferta('platano', 6));
  l.haz('ana', pedido([['platano', 4]]), 'p1');
  assert.match(l.intenta('ana', pedido([['platano', 3]]))!, /Quedan 2/);
  l.haz('ana', { tipo: 'cancelar', pedido: 'p1' });
  assert.equal(quedan(l.estado(), 'platano', S), 6);
  assert.ok(l.intenta('ana', pedido([['platano', -1]])));
  assert.ok(l.intenta('ana', pedido([['platano', 1.5]])));
});

test('repetir trae solo lo que hay, sin pasar de lo que queda ni saltarse un aviso', () => {
  const l = libreta(), OTRA = '2027-01-16';
  l.persona('rosa', 'campesino'); l.persona('ana', 'comprador'); l.persona('luz', 'comprador');
  for (const o of ['platano', 'yuca', 'lulo', 'mora']) l.haz('rosa', oferta(o, 10));
  l.haz('ana', pedido([['platano', 4], ['yuca', 1], ['lulo', 1], ['mora', 1]]), 'p1');
  l.cerrar();
  l.haz('luz', { ...pedido([['platano', 7]]), salida: OTRA } as Datos);
  l.haz('rosa', { ...oferta('yuca'), cantidad: 0 } as Datos);
  l.haz('rosa', { ...oferta('lulo', 10), hasta: S } as Datos);
  l.haz('rosa', { ...oferta('mora', 10), permiso: false } as Datos);
  const e = l.estado();
  assert.deepEqual(repetir(e, e.pedidos.p1, OTRA), [{ oferta: 'platano', cantidad: 3 }]);
});

test('el precio queda fijo al pedir', () => {
  const l = libreta();
  l.persona('rosa', 'campesino'); l.persona('ana', 'comprador'); l.haz('rosa', oferta('platano'));
  l.haz('ana', pedido([['platano', 2]]), 'p1');
  l.haz('rosa', { ...oferta('platano'), precio: 9000 } as Datos);
  assert.equal(totalProducto(l.estado().pedidos.p1), 4400);
});

test('viaje completo: recoger, entregar, revisar y cobrar', () => {
  const l = lista();
  l.haz('julian', { tipo: 'tomar', salida: S });
  assert.match(l.intenta('julian', { tipo: 'recoger', salida: S, finca: 'rosa', rechazados: [] })!, /abiertos/);
  l.cerrar();
  assert.match(l.intenta('c0', pedido([['yuca', 1]]))!, /cerraron/);
  assert.ok(l.intenta('c0', { tipo: 'cancelar', pedido: 'p0' }));
  l.haz('julian', { tipo: 'recoger', salida: S, finca: 'rosa', rechazados: [] });
  assert.match(l.intenta('julian', { tipo: 'entregar', pedido: 'p0', codigo: '1234' })!, /Falta recoger/);
  l.haz('julian', { tipo: 'recoger', salida: S, finca: 'luis', rechazados: ['yuca'] });
  assert.match(l.intenta('julian', { tipo: 'entregar', pedido: 'p0', codigo: '0000' })!, /código/);
  assert.ok(l.intenta('c0', { tipo: 'recibir', pedido: 'p0', malos: [] }));
  l.haz('julian', { tipo: 'entregar', pedido: 'p0', codigo: '1234' });
  l.haz('c0', { tipo: 'recibir', pedido: 'p0', malos: [] });
  const p = () => l.estado().pedidos.p0;
  assert.equal(totalFinca(p(), 'rosa'), 11000);
  assert.equal(totalFinca(p(), 'luis'), 0);
  l.haz('c0', { tipo: 'pagar', pedido: 'p0', a: 'rosa' });
  assert.equal(p().pagos.rosa, 'dicho');
  assert.ok(l.intenta('luis', { tipo: 'cobrar', pedido: 'p1', llego: true }));
  l.haz('rosa', { tipo: 'cobrar', pedido: 'p0', llego: false });
  l.haz('c0', { tipo: 'pagar', pedido: 'p0', a: 'rosa' });
  l.haz('rosa', { tipo: 'cobrar', pedido: 'p0', llego: true });
  assert.equal(p().pagos.rosa, 'llego');
  assert.ok(l.intenta('rosa', { tipo: 'cobrar', pedido: 'p0', llego: false }));
  l.haz('julian', { tipo: 'cobrar', pedido: 'p0', llego: true });
  assert.equal(p().envio, 'llego');
});

test('con menos pedidos del mínimo el viaje no sale', () => {
  const l = lista();
  l.haz('c9', { tipo: 'cancelar', pedido: 'p9' });
  l.haz('julian', { tipo: 'tomar', salida: S, valor: 90000 });
  l.cerrar();
  assert.match(l.intenta('julian', { tipo: 'recoger', salida: S, finca: 'rosa', rechazados: [] })!, /no sale/);
  assert.ok(l.intenta('c0', { tipo: 'pagar', pedido: 'p0', a: 'envio' }));
});

test('nadie hace lo que le toca a otro', () => {
  const l = lista();
  l.persona('otro', 'transportador');
  l.haz('julian', { tipo: 'tomar', salida: S });
  assert.ok(l.intenta('otro', { tipo: 'tomar', salida: S }));
  assert.ok(l.intenta('c0', oferta('mora')));
  assert.ok(l.intenta('luis', oferta('platano')));
  assert.ok(l.intenta('c1', { tipo: 'cancelar', pedido: 'p0' }));
  l.cerrar();
  assert.ok(l.intenta('otro', { tipo: 'recoger', salida: S, finca: 'rosa', rechazados: [] }));
});

test('parar un producto antes del cierre lo saca de los pedidos', () => {
  const l = lista();
  l.persona('pia', 'promotor'); l.persona('ana', 'comprador');
  l.haz('ana', pedido([['yuca', 1]]), 'solo');
  assert.ok(l.intenta('rosa', { tipo: 'parar', oferta: 'yuca', motivo: DANINO }));
  assert.ok(l.intenta('pia', { tipo: 'parar', oferta: 'yuca', motivo: 'porque sí' }));
  l.haz('luis', { tipo: 'parar', oferta: 'yuca', motivo: DANINO });
  assert.equal(l.estado().pedidos.solo.estado, 'cancelado');
  assert.equal(l.estado().pedidos.p0.estado, 'pedido');
  assert.equal(totalFinca(l.estado().pedidos.p0, 'luis'), 0);
  assert.equal(alertas(l.estado(), 'ana', ABIERTO).length, 1);
  assert.match(l.intenta('ana', pedido([['yuca', 1]]))!, /Ya no alcanza/);
  l.haz('luis', oferta('yuca'));
  assert.equal(quedan(l.estado(), 'yuca', S), 0);
  assert.ok(l.intenta('luis', { tipo: 'seguir', oferta: 'yuca' }));
  l.haz('pia', { tipo: 'seguir', oferta: 'yuca' });
  assert.ok(quedan(l.estado(), 'yuca', S) > 0);
});

test('parar con el viaje en marcha: no se recoge, no se paga y se avisa a quien ya lo tiene', () => {
  const l = lista();
  l.persona('pia', 'promotor');
  l.haz('julian', { tipo: 'tomar', salida: S }); l.cerrar();
  l.haz('julian', { tipo: 'recoger', salida: S, finca: 'rosa', rechazados: [] });
  l.haz('pia', { tipo: 'parar', oferta: 'yuca', motivo: DANINO });
  l.haz('julian', { tipo: 'entregar', pedido: 'p0', codigo: '1234' });
  l.haz('pia', { tipo: 'parar', oferta: 'platano', motivo: DANINO });
  assert.deepEqual(alertas(l.estado(), 'c0', CERRADO).map((a) => [a.oferta, a.recibido]), [['platano', true], ['yuca', false]]);
  assert.deepEqual(alertas(l.estado(), 'c0', CERRADO + 30 * 86400000), []);
  assert.equal(totalFinca(l.estado().pedidos.p0, 'rosa'), 11000);
  assert.equal(pedidosDe(l.estado(), S).length, 10);
});

test('un día entre semana se abre cuando alguien dice que baja, y con menos plata sale con menos pedidos', () => {
  const MARTES = '2027-01-12', l = libreta();
  l.persona('rosa', 'campesino'); l.persona('ana', 'comprador'); l.persona('julian', 'transportador');
  l.haz('rosa', oferta('platano', 6));
  const martes = (n: number): Datos => ({ ...pedido([['platano', n]]), salida: MARTES } as Datos);
  assert.match(l.intenta('ana', martes(1))!, /Todavía no/);
  assert.ok(l.intenta('julian', { tipo: 'tomar', salida: MARTES, valor: 95000 }));
  assert.ok(l.intenta('julian', { tipo: 'tomar', salida: '2027-03-02', valor: 30000 }));
  l.haz('julian', { tipo: 'tomar', salida: MARTES, valor: 30000 });
  assert.deepEqual(salidasAbiertas(l.estado(), ABIERTO), [S, MARTES]);
  assert.deepEqual([cuentas(l.estado(), MARTES).minimo, cuentas(l.estado(), S).minimo], [5, 5]);
  l.haz('ana', martes(4), 'p1');
  // La cosecha es de la semana: el martes 12 y el sábado 16 gastan de lo mismo; el sábado 9 es otra semana.
  assert.deepEqual([S, MARTES, '2027-01-16'].map((d) => quedan(l.estado(), 'platano', d)), [6, 2, 2]);
  l.haz('rosa', { tipo: 'dias', dias: [6] });
  assert.match(l.intenta('ana', martes(1))!, /no entrega ese día/);
  l.haz('ana', { tipo: 'cancelar', pedido: 'p1' });
  l.haz('julian', { tipo: 'soltar', salida: MARTES });
  assert.deepEqual(salidasAbiertas(l.estado(), ABIERTO), [S]);
});

test('los días para bajar dejan tiempo de pedir y de cortar', () => {
  const d = proximos(Date.parse('2026-12-28T17:59:00-05:00'));
  assert.deepEqual([d.length, d[0]], [7, '2026-12-30']);
  assert.equal(proximos(Date.parse('2026-12-28T18:00:00-05:00'))[0], '2026-12-31');
});

test('el orden en que llegan los hechos no cambia el resultado', () => {
  const l = lista();
  assert.deepEqual(calcular([...l.hechos].reverse()), calcular(l.hechos));
});

test('una sola persona puede vender, llevar y comprar', () => {
  const l = lista();
  assert.match(l.intenta('rosa', { tipo: 'tomar', salida: S })!, /transportador/);
  l.haz('rosa', { tipo: 'papel', rol: 'transportador', nombre: 'Rosa Díaz', condiciones: 1 });
  l.haz('rosa', { tipo: 'papel', rol: 'comprador', condiciones: 1 });
  assert.match(l.intenta('rosa', { tipo: 'papel', rol: 'promotor', condiciones: 1 })!, /nombrar/);
  assert.match(l.intenta('rosa', pedido([['platano', 1]]))!, /tu propia finca/);
  assert.deepEqual([nombreFinca(l.estado(), 'rosa'), l.estado().personas.rosa.nombre], ['rosa', 'Rosa Díaz']);
  l.haz('rosa', { tipo: 'tomar', salida: S }); l.cerrar();
  for (const finca of ['rosa', 'luis']) l.haz('rosa', { tipo: 'recoger', salida: S, finca, rechazados: [] });
  l.haz('rosa', { tipo: 'camino', salida: S, puntos: 'abc' });
  l.haz('rosa', { tipo: 'entregar', pedido: 'p0', codigo: '1234' }); l.haz('c0', { tipo: 'recibir', pedido: 'p0', malos: [] });
  l.haz('rosa', { tipo: 'cobrar', pedido: 'p0', llego: true, de: 'envio' });
  assert.deepEqual([l.estado().pedidos.p0.envio, l.estado().pedidos.p0.pagos.rosa], ['llego', 'falta']);
  l.haz('rosa', { tipo: 'cobrar', pedido: 'p0', llego: true, de: 'producto' });
  assert.equal(l.estado().pedidos.p0.pagos.rosa, 'llego');
});

test('el perfil se corrige, sin nombres vacíos, y al borrar no queda rastro', () => {
  const l = lista(), p = () => { const { nombre, celular, finca } = l.estado().personas.rosa; return [nombre, celular, finca, nombreFinca(l.estado(), 'rosa')]; };
  assert.match(l.intenta('rosa', { tipo: 'perfil', nombre: '  ', celular: '1' })!, /nombre/);
  // Nació como finca: su nombre es el de la finca hasta que diga el suyo.
  assert.ok(l.intenta('rosa', { tipo: 'perfil', nombre: 'El Mirador', celular: '1', finca: 'Otra' }));
  l.haz('rosa', { tipo: 'perfil', nombre: ' El Mirador ', celular: '300-A' });
  assert.deepEqual(p(), ['El Mirador', '300-A', undefined, 'El Mirador']);
  l.haz('rosa', { tipo: 'papel', rol: 'comprador', nombre: 'Rosa Díaz', condiciones: 1 });
  for (const finca of [undefined, ' ']) assert.match(l.intenta('rosa', { tipo: 'perfil', nombre: 'Rosa', celular: '', finca })!, /finca/);
  l.haz('rosa', { tipo: 'perfil', nombre: 'Rosa Ruiz', celular: '300-B', finca: 'La Loma' });
  assert.deepEqual(p(), ['Rosa Ruiz', '300-B', 'La Loma', 'La Loma']);
  l.haz('rosa', { tipo: 'borrar' });
  const queda = tachar(l.hechos, 'rosa');
  for (const x of ['Mirador', 'Rosa', 'Loma', '300-']) assert.ok(!JSON.stringify(queda).includes(x), x);
  assert.deepEqual(calcular(queda), calcular(l.hechos));
  assert.ok(l.intenta('rosa', { tipo: 'perfil', nombre: 'Rosa', celular: '' }));
});

test('el precio sugerido sube con los kilómetros y no pasa del máximo', () => {
  const e = vacio();
  assert.deepEqual([0, 10, 20.3, 200].map((km) => sugerido(km, e)), [30000, 45000, 61000, 90000]);
  // Dos viajes no bastan. Con tres se corrige por el de la mitad, y uno raro no lo daña.
  const viaje = (id: string, valor: number, km?: number) => { e.salidas[id] = { id, cerrada: true, transportador: 'j', valor, km, recogidas: ['f'] }; };
  viaje('2027-01-02', 54000, 10); viaje('2027-01-05', 54000, 10); viaje('2027-01-06', 90000);
  assert.equal(sugerido(10, e), 45000);
  viaje('2027-01-07', 1000, 10);
  assert.deepEqual([sugerido(10, e), sugerido(20, e), sugerido(100, e)], [54000, 72000, 90000]);
});

test('solo se pide lo que está en cosecha ese día', () => {
  const l = libreta();
  l.persona('rosa', 'campesino'); l.persona('ana', 'comprador');
  const con = (desde?: string, hasta?: string) => ({ ...oferta('platano'), desde, hasta }) as Datos;
  assert.match(l.intenta('rosa', con('2027-01-10', '2027-01-09'))!, /antes de empezar/);
  l.haz('rosa', con('2027-01-10'));
  assert.match(l.intenta('ana', pedido([['platano', 1]]))!, /no hay cosecha/);
  l.haz('rosa', con(undefined, '2027-01-08'));
  assert.match(l.intenta('ana', pedido([['platano', 1]]))!, /no hay cosecha/);
  l.haz('rosa', con(S, S)); l.haz('ana', pedido([['platano', 1]]));
  assert.deepEqual(semanaEn(Date.parse('2026-12-28T12:00:00-05:00'), 1), { desde: '2027-01-03', hasta: '2027-01-09' });
});

/** Un viaje ya entregado, con lo que diga cada comprador. */
function entregado(malos: Record<string, Malo[]>) {
  const l = lista();
  l.persona('pia', 'promotor'); l.haz('julian', { tipo: 'tomar', salida: S }); l.cerrar();
  for (const finca of ['rosa', 'luis']) l.haz('julian', { tipo: 'recoger', salida: S, finca, rechazados: [] });
  for (const [c, m] of Object.entries(malos)) { const pedido = `p${c.slice(1)}`; l.haz('julian', { tipo: 'entregar', pedido, codigo: '1234' }); l.haz(c, { tipo: 'recibir', pedido, malos: m }); }
  return l;
}
const mal = (oferta: string, cantidad: number): Malo => ({ oferta, cantidad, que: 'Está dañado' });

test('reclamo: se paga lo bueno, lo malo se revisa y cada uno solo acepta lo suyo', () => {
  const l = entregado({ c0: [mal('platano', 2)] }), p = () => l.estado().pedidos.p0;
  const di = (causa: Causa): Datos => ({ tipo: 'responder', pedido: 'p0', oferta: 'platano', causa });
  assert.equal(totalFinca(p(), 'rosa'), 6600);
  assert.match(l.intenta('rosa', di('viaje'))!, /líder/); assert.match(l.intenta('julian', di('finca'))!, /líder/);
  assert.ok(l.intenta('luis', di('finca'))); assert.ok(l.intenta('c0', di('comprador')));
  l.haz('c0', { tipo: 'pagar', pedido: 'p0', a: 'rosa' });
  // Llegó bien: el comprador debe lo que faltaba, no todo otra vez.
  assert.match(l.intenta('pia', di('comprador'))!, /confirmar/);
  l.haz('rosa', { tipo: 'cobrar', pedido: 'p0', llego: true });
  l.haz('pia', di('comprador'));
  assert.deepEqual([totalFinca(p(), 'rosa'), debe(p(), 'rosa'), p().pagos.rosa], [11000, 4400, 'falta']);
  assert.match(l.intenta('pia', di('viaje'))!, /resuelto/);
  l.haz('rosa', { tipo: 'cobrar', pedido: 'p0', llego: true });
  assert.equal(debe(p(), 'rosa'), 0);
  assert.deepEqual(danos(l.estado(), S), {});
});

test('no se reclama más de lo pedido ni sin decir qué pasó', () => {
  const l = lista();
  l.haz('julian', { tipo: 'tomar', salida: S }); l.cerrar();
  for (const finca of ['rosa', 'luis']) l.haz('julian', { tipo: 'recoger', salida: S, finca, rechazados: finca === 'luis' ? ['yuca'] : [] });
  l.haz('julian', { tipo: 'entregar', pedido: 'p0', codigo: '1234' });
  for (const m of [mal('platano', 6), mal('platano', 0), mal('yuca', 1), mal('otra', 1), { ...mal('platano', 1), que: 'porque sí' }]) assert.ok(l.intenta('c0', { tipo: 'recibir', pedido: 'p0', malos: [m] }));
});

test('lo dañado en el viaje lo paga el transportador, con tope y repartido', () => {
  const l = entregado(Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`c${i}`, [mal('platano', 5), mal('yuca', 1)]])));
  const acepta = (n: number, oferta: string) => l.haz('julian', { tipo: 'responder', pedido: `p${n}`, oferta, causa: 'viaje' });
  acepta(0, 'platano');
  assert.deepEqual(danos(l.estado(), S), { rosa: 11000 });
  assert.ok(l.intenta('rosa', { tipo: 'repuesto', salida: S, valor: 11001 })); assert.ok(l.intenta('luis', { tipo: 'repuesto', salida: S, valor: 1 }));
  l.haz('rosa', { tipo: 'repuesto', salida: S, valor: 11000 });
  assert.deepEqual(danos(l.estado(), S), {});
  for (let i = 1; i < 10; i++) acepta(i, 'platano');
  for (let i = 0; i < 10; i++) acepta(i, 'yuca');
  // Se perdieron 132.000 y gana 90.000: paga 45.000 en total, contando lo que ya pagó.
  const d = danos(l.estado(), S);
  assert.deepEqual(d, { rosa: Math.floor(99000 * 34000 / 121000), luis: Math.floor(22000 * 34000 / 121000) });
  for (const f of ['rosa', 'luis']) l.haz(f, { tipo: 'repuesto', salida: S, valor: danos(l.estado(), S)[f] });
  assert.ok(Object.values(l.estado().salidas[S].repuesto!).reduce((a, b) => a + b, 0) <= 45000);
});

test('lo que se ofrece por un viaje sin dueño sube con los pedidos y siempre alcanza a pagarse', () => {
  assert.deepEqual([1, 5, 6, 9, 10, 40].map(ofrecido), [30000, 40000, 52000, 88000, 90000, 90000]);
  for (let n = 5; n < 60; n++) assert.ok(alcanza(n, ofrecido(n)), String(n));
  assert.ok(!alcanza(4, ofrecido(4)));
});

test('quien no puede ir suelta el viaje: otro lo lleva al mismo precio y recibe lo ya cobrado', () => {
  const l = lista(); l.persona('otro', 'transportador'); l.persona('tercero', 'transportador');
  l.haz('julian', { tipo: 'tomar', salida: S, valor: 80000 }); l.cerrar();
  l.haz('julian', { tipo: 'cobrar', pedido: 'p0', llego: true, de: 'envio' });
  assert.ok(l.intenta('otro', { tipo: 'soltar', salida: S }));
  l.haz('julian', { tipo: 'soltar', salida: S });
  const p = () => l.estado().pedidos.p0;
  assert.deepEqual([p().envio, p().tiene, cuentas(l.estado(), S).valor], ['dicho', 'julian', 80000]);
  assert.match(l.intenta('c1', { tipo: 'pagar', pedido: 'p1', a: 'envio' })!, /seguro/);
  assert.equal(porCerrar(l.estado(), 'julian', CERRADO).length, 1);
  l.haz('otro', { tipo: 'tomar', salida: S });
  assert.equal(cuentas(l.estado(), S).valor, 80000);
  assert.ok(l.intenta('julian', { tipo: 'recoger', salida: S, finca: 'rosa', rechazados: [] }));
  l.haz('otro', { tipo: 'cobrar', pedido: 'p0', llego: true, de: 'envio' });
  assert.deepEqual([p().envio, p().tiene], ['llego', undefined]);
  l.haz('otro', { tipo: 'recoger', salida: S, finca: 'rosa', rechazados: [] });
  assert.match(l.intenta('otro', { tipo: 'soltar', salida: S })!, /empezó a recoger/);
});

test('si nadie lo lleva, ese día no va y el envío pagado se devuelve', () => {
  const l = lista(), DESPUES = Date.parse('2027-01-10T08:00:00-05:00');
  l.haz('julian', { tipo: 'tomar', salida: S }); l.cerrar();
  l.haz('julian', { tipo: 'cobrar', pedido: 'p0', llego: true, de: 'envio' }); l.haz('julian', { tipo: 'soltar', salida: S });
  assert.deepEqual([noVa(l.estado(), S, CERRADO), noVa(l.estado(), S, DESPUES)], [false, true]);
  assert.match(l.intenta('c0', { tipo: 'devuelto', pedido: 'p0', de: 'envio' })!, /no hay que/);
  assert.deepEqual([porCerrar(l.estado(), 'julian', DESPUES).length, porCerrar(l.estado(), 'c1', DESPUES).length], [1, 0]);
  l.hechos.push({ id: 'dev', ts: DESPUES, autor: 'c0', datos: { tipo: 'devuelto', pedido: 'p0', de: 'envio' } });
  assert.equal(l.estado().pedidos.p0.tiene, undefined);
  assert.match(calcular([...l.hechos, { id: 'x', ts: DESPUES + 1, autor: 'julian', datos: { tipo: 'tomar', salida: S } }]).rechazados[0].motivo, /no se alcanza/);
});

test('cupo y precio: no entra más de lo que cabe, y solo se puede bajar', () => {
  const l = libreta();
  l.persona('rosa', 'campesino'); l.persona('julian', 'transportador'); l.persona('ana', 'comprador'); l.haz('rosa', oferta('platano'));
  assert.match(l.intenta('julian', { tipo: 'tomar', salida: S, valor: 90000, cupo: 6 })!, /hacen falta 10/);
  l.haz('julian', { tipo: 'tomar', salida: S, valor: 50000, cupo: 6 });
  for (let i = 0; i < 6; i++) l.haz('ana', pedido([['platano', 1]]), `q${i}`);
  assert.match(l.intenta('ana', pedido([['platano', 1]]))!, /se llenó/);
  assert.ok(l.intenta('julian', { tipo: 'tomar', salida: S, valor: 60000 }));
  l.haz('julian', { tipo: 'tomar', salida: S, valor: 40000 });
  assert.equal(cuentas(l.estado(), S).envio, 10000);
  l.cerrar(); assert.ok(l.intenta('julian', { tipo: 'tomar', salida: S, valor: 30000 }));
});

test('lo que se ve al otro día: se cuenta en un día y la finca devuelve lo ya pagado', () => {
  const l = entregado({ c0: [], c1: [] }), p = () => l.estado().pedidos.p0;
  l.haz('c0', { tipo: 'pagar', pedido: 'p0', a: 'rosa' });
  // Reclama antes de que la finca confirme: cuenta lo que de verdad pagó.
  l.haz('c0', { tipo: 'reclamar', pedido: 'p0', malo: mal('platano', 2) });
  assert.ok(l.intenta('c0', { tipo: 'reclamar', pedido: 'p0', malo: mal('platano', 1) }));
  l.haz('rosa', { tipo: 'cobrar', pedido: 'p0', llego: true });
  assert.deepEqual([p().pagado.rosa, devuelve(p(), 'rosa')], [11000, 0]);
  assert.ok(l.intenta('c0', { tipo: 'devuelto', pedido: 'p0', de: 'rosa' }));
  l.haz('rosa', { tipo: 'responder', pedido: 'p0', oferta: 'platano', causa: 'finca' });
  assert.equal(devuelve(p(), 'rosa'), 4400);
  l.haz('c0', { tipo: 'devuelto', pedido: 'p0', de: 'rosa' });
  assert.equal(debe(p(), 'rosa'), 0);
  const tarde: Hecho = { id: 'z', ts: CERRADO + 2 * 86400000, autor: 'c1', datos: { tipo: 'reclamar', pedido: 'p1', malo: mal('platano', 1) } };
  assert.match(calcular([...l.hechos, tarde]).rechazados[0].motivo, /Ya pasó/);
});

test('un reclamo de la familia del promotor lo decide otro', () => {
  const l = entregado({ c0: [mal('platano', 1)] }); l.persona('leo', 'promotor');
  const di: Datos = { tipo: 'responder', pedido: 'p0', oferta: 'platano', causa: 'finca' };
  assert.ok(l.intenta('julian', { tipo: 'pasar', pedido: 'p0', oferta: 'platano' }));
  l.haz('pia', { tipo: 'pasar', pedido: 'p0', oferta: 'platano' });
  assert.match(l.intenta('pia', di)!, /familia/);
  l.haz('leo', di);
});

test('los líderes nombran, sacan y no deciden lo suyo', () => {
  const l = libreta(), funda: Datos = { tipo: 'persona', nombre: 'pia', celular: '', rol: 'promotor', condiciones: 1, comunidad: { nombre: 'La Loma', lat: 3.9, lon: -76.2 } }, lider: Datos = { tipo: 'papel', rol: 'promotor', condiciones: 1 };
  l.haz('pia', funda, 'pia');
  assert.match(l.intenta('otra', funda, 'otra')!, /ya existe/);
  for (const [id, rol] of [['rosa', 'campesino'], ['julian', 'transportador'], ['ana', 'comprador']] as const) l.persona(id, rol);
  l.haz('rosa', oferta('platano'));
  assert.ok(l.intenta('ana', { tipo: 'nombrar', persona: 'ana', si: true }));
  // Nombrar solo ofrece: hasta aceptar, no puede nada.
  l.haz('pia', { tipo: 'nombrar', persona: 'rosa', si: true });
  assert.ok(l.intenta('rosa', { tipo: 'nombrar', persona: 'ana', si: true }));
  l.haz('rosa', lider);
  // Solo quien fundó quita líderes, y a un líder no se le saca.
  assert.ok(l.intenta('rosa', { tipo: 'nombrar', persona: 'pia', si: false }));
  assert.match(l.intenta('rosa', { tipo: 'sacar', persona: 'pia', si: true })!, /líder/);
  l.haz('rosa', { tipo: 'parar', oferta: 'platano', motivo: DANINO });
  assert.match(l.intenta('rosa', { tipo: 'seguir', oferta: 'platano' })!, /otro líder/);
  l.haz('pia', { tipo: 'seguir', oferta: 'platano' });
  l.haz('ana', pedido([['platano', 1]]), 'p');
  l.haz('pia', { tipo: 'nombrar', persona: 'rosa', si: false });
  assert.deepEqual(l.estado().personas.rosa.roles, ['campesino']);
  l.haz('pia', { tipo: 'sacar', persona: 'rosa', si: true }); l.haz('pia', { tipo: 'sacar', persona: 'ana', si: true });
  // Al que lleva se le suelta el viaje que todavía recibe pedidos.
  l.haz('julian', { tipo: 'tomar', salida: S }); l.haz('pia', { tipo: 'sacar', persona: 'julian', si: true });
  assert.equal(l.estado().salidas[S].transportador, undefined);
  l.haz('pia', { tipo: 'sacar', persona: 'julian', si: false });
  assert.equal(l.estado().ofertas.platano.cantidad, 0);
  assert.match(l.intenta('rosa', oferta('platano'))!, /te sacó/);
  // Lo que ya estaba andando se puede terminar.
  l.haz('ana', { tipo: 'cancelar', pedido: 'p' });
  l.haz('pia', { tipo: 'sacar', persona: 'rosa', si: false }); l.haz('rosa', oferta('platano'));
  // Si se va el único líder, no entra cualquiera a mirar los datos: solo quien lleva un mes.
  l.haz('pia', { tipo: 'borrar' });
  assert.match(l.intenta('julian', lider)!, /nombrar/);
  const mes = [...l.hechos, { id: 'tarde', ts: l.hechos[0].ts + 32 * 86400000, autor: 'julian', datos: lider }], r = calcular(mes);
  assert.deepEqual([r.rechazados.length, r.estado.comunidad?.fundador], [0, 'julian']);
});

test('un líder metido en el reclamo no lo decide', () => {
  const l = entregado({ c0: [mal('platano', 1)] }), di = (causa: 'viaje' | 'finca'): Datos => ({ tipo: 'responder', pedido: 'p0', oferta: 'platano', causa });
  l.haz('pia', { tipo: 'nombrar', persona: 'rosa', si: true }); l.haz('rosa', { tipo: 'papel', rol: 'promotor', condiciones: 1 });
  assert.match(l.intenta('rosa', di('viaje'))!, /otro líder/);
  l.haz('rosa', di('finca'));
});
