import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useYo } from '../../datos.tsx';
import { Reclamo } from '../../reclamo.tsx';
import { cuentas, debe, esLider, estaCerrada, fincasDe, noVa, interesado, nombreFinca, pedidosDe, reclamosDe, salidasAbiertas, type Causa, type Item, type Pedido } from '../../reglas.ts';
import { Boton, C, Caja, Cifras, Contacto, Entre, Fichas, Ir, Pantalla, Seguro, T, cuanto, elDia, mayus, plata, van } from '../../ui.tsx';

export default function Promotor() {
  const { estado, yo, hacer } = useYo();
  if (yo?.rol !== 'promotor') return <Redirect href="/" />;
  const ahora = Date.now(), abiertas = salidasAbiertas(estado, ahora), { personas } = estado;
  const conductores = Object.values(personas).filter((p) => p.roles.includes('transportador'));
  const cerradas = Object.keys(estado.salidas).filter((s) => estaCerrada(estado, s, ahora) && !noVa(estado, s, ahora) && pedidosDe(estado, s).some((p) => p.estado === 'pedido')).sort();
  // Solo es problema cuando ya hay pedidos para salir: antes, todavía puede tomarlo alguien solo.
  const sinQuien = [...cerradas, ...abiertas].filter((s) => cuentas(estado, s).sale && !estado.salidas[s]?.transportador);
  const pagos = Object.values(estado.pedidos).filter((p) => p.estado !== 'cancelado').flatMap((p) => {
    const t = estado.salidas[p.salida]?.transportador;
    return [...Object.entries(p.pagos).map(([a, pago]) => ({ a, de: 'producto', nombre: nombreFinca(estado, a), pago, valor: debe(p, a), p })), ...(t ? [{ a: t, de: 'envio', nombre: personas[t].nombre, pago: p.tiene && p.envio === 'dicho' ? 'falta' : p.envio, valor: cuentas(estado, p.salida).envio, p }] : [])].filter((x) => x.pago === 'no llego');
  });
  // No decide lo de su familia ni lo suyo.
  const deOtroLider = ({ p, i, r }: ReturnType<typeof reclamosDe>[number], id: string) => !!r.no?.includes(id) || interesado(estado, p, i, id), deOtro = (x: ReturnType<typeof reclamosDe>[number]) => deOtroLider(x, yo.id);
  const malos = reclamosDe(estado).filter(({ r }) => !r.causa), n = sinQuien.length + pagos.length + malos.filter((x) => !deOtro(x)).length;
  // Con el celular del líder: a la finca sin internet le entra un mensaje.
  const mensaje = (s: string, f: string) => {
    const suma: Record<string, [string, string, number]> = {};
    for (const i of pedidosDe(estado, s).flatMap((p) => p.items)) if (i.finca === f && i.estado === 'bien') (suma[i.oferta] ??= [i.nombre, i.medida, 0])[2] += i.cantidad;
    Linking.openURL(`sms:${personas[f].celular.replace(/[^\d+]/g, '')}?body=${encodeURIComponent(`Vendiste para el ${elDia(s)}: ${Object.values(suma).map(([a, m, q]) => `${a}, ${cuanto(q, m)}`).join('; ')}. ${personas[estado.salidas[s].transportador!].nombre} pasa a recogerlo.`)}`).catch(() => {});
  };
  return (
    <Pantalla titulo={n ? `${n} ${n === 1 ? 'cosa' : 'cosas'} por resolver` : 'Nada por resolver'} sub={n ? yo.nombre : 'Lo demás va bien y no necesita nada tuyo.'} volver={yo.roles.length > 1 ? 'Cambiar' : 'Cambiar de persona'} fondo={C.azul} cuenta>
      {sinQuien.map((s) => <Caja key={s} aviso icono="carro" titulo="Nadie ha tomado el viaje"><T>{`${mayus(elDia(s))}. ${van(pedidosDe(estado, s).length)}.`}</T>
        {conductores.length ? conductores.map((c) => <Contacto key={c.id} celular={c.celular} nombre={c.nombre} />) : <T>Todavía no hay transportadores en la app.</T>}</Caja>)}
      {malos.map((x) => { const { p, i } = x, otros = Object.values(personas).filter((y) => y.id !== yo.id && y.roles.includes('promotor') && !deOtroLider(x, y.id));
        return deOtro(x) ? <Caja key={p.id + i.oferta}><T p={700}>{`El reclamo de ${personas[p.comprador].nombre} lo decide otro líder`}</T>
          {otros.map((y) => <Contacto key={y.id} celular={y.celular} nombre={y.nombre} />)}
          {otros.length ? null : <T>Todavía no hay otro. En Personas, nombra líder a alguien de confianza.</T>}</Caja> : <Decidir key={p.id + i.oferta} p={p} i={i} />; })}
      {pagos.map(({ a, de, nombre, valor, p }) => <Caja key={p.id + a + de} aviso icono="plata" titulo="Un pago no coincide" dato={plata(valor)}>
        <T>{`${personas[p.comprador].nombre} dijo que pagó. ${nombre} dice que no le llegó. Pídeles a los dos el movimiento, con el saldo tapado.`}</T>
        <T>{`Se cierra cuando ${nombre} confirme. Mientras tanto, nadie queda como culpable.`}</T>
        <Contacto celular={personas[p.comprador].celular} nombre={personas[p.comprador].nombre} /><Contacto celular={personas[a].celular} nombre={nombre} /></Caja>)}
      {[...cerradas, ...abiertas].map((s) => {
        const pedidos = pedidosDe(estado, s), t = estado.salidas[s]?.transportador, fincas = fincasDe(estado, s);
        return <Caja key={s} icono="dia" titulo={mayus(elDia(s))}>
          <T>{estaCerrada(estado, s, ahora) ? 'El viaje sale.' : cuentas(estado, s).sale ? 'Ya alcanza para salir.' : `Faltan ${cuentas(estado, s).faltan} pedidos para que salga.`}</T>
          <Entre a="Transportador" b={t ? personas[t].nombre : 'Todavía no'} />
          <Cifras datos={[[String(pedidos.length), 'Pedidos'], [`${fincas.filter((f) => estado.salidas[s]?.recogidas.includes(f)).length} de ${fincas.length}`, 'Recogidas'], [`${pedidos.filter((p) => p.estado !== 'pedido').length} de ${pedidos.length}`, 'Entregas']]} />
          {t && estaCerrada(estado, s, ahora) ? fincas.filter((f) => personas[f].celular && !estado.salidas[s].recogidas.includes(f)).map((f) => <Boton key={f} suave icono="mensaje" onPress={() => mensaje(s, f)}>{`Mensaje a ${nombreFinca(estado, f)}`}</Boton>) : null}
          {t && pedidos.length && !estado.salidas[s].recogidas.length ? <Seguro pregunta={`¿${personas[t].nombre} no puede ir? Se busca a otro por el mismo precio.`} si="Buscar a otro" onSi={() => hacer({ tipo: 'soltar', salida: s })}>El transportador no puede ir</Seguro> : null}</Caja>;
      })}
      {Object.values(personas).filter(esLider).length === 1 ? <Caja icono="gente" titulo="Eres el único líder"><T>Si pierdes el celular, nadie te puede ayudar. En Personas, nombra a alguien de confianza.</T></Caja> : null}
      <View><Ir icono="gente" titulo="Personas" sub="Llamar, nombrar líderes o sacar a alguien" onPress={() => router.push('/promotor/personas')} />
        <Ir icono="mata" titulo="Productos" sub="Parar uno que llegue mal o pueda hacer daño" onPress={() => router.push('/promotor/productos')} /></View>
    </Pantalla>
  );
}

const CAUSAS: Record<string, Causa> = { 'De la finca': 'finca', 'Del viaje': 'viaje', 'Llegó bien': 'comprador' };
const SIGUE: Record<Causa, string> = { finca: 'La finca pierde esa parte.', viaje: 'El transportador se la paga a la finca.', comprador: 'El comprador la paga.' };
/** Solo hace falta si ni la finca ni el transportador aceptaron que fue suyo. */
function Decidir({ p, i }: { p: Pedido; i: Item }) {
  const { estado, hacer } = useYo(), { personas, salidas } = estado;
  const [de, setDe] = useState('');
  const t = salidas[p.salida]?.transportador, gente = [p.comprador, i.finca, ...(t && t !== i.finca ? [t] : [])];
  return <Reclamo quien={personas[p.comprador].nombre} item={i}>
    <T>El transportador lo cargó sin avisar de ningún daño.</T>
    {gente.map((x) => <Contacto key={x} celular={personas[x].celular} nombre={x === i.finca ? nombreFinca(estado, x) : personas[x].nombre} />)}
    <Fichas titulo="¿De quién fue?" opciones={Object.keys(CAUSAS)} valor={de} onCambio={setDe} />
    {de ? <><T>{`${SIGUE[CAUSAS[de]]} No se puede cambiar después.`}</T><Boton onPress={() => hacer({ tipo: 'responder', pedido: p.id, oferta: i.oferta, causa: CAUSAS[de] })}>Decidir</Boton></> : <Boton suave onPress={() => hacer({ tipo: 'pasar', pedido: p.id, oferta: i.oferta })}>Es de mi familia</Boton>}
  </Reclamo>;
}
