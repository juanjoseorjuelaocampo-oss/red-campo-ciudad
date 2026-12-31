import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { trazo } from '../caminos.ts';
import { CIUDAD, Mapa, enZona, type Punto } from '../mapa.tsx';
import { useYo } from '../datos.tsx';
import { SERVIDOR } from '../red.ts';
import { Contar } from '../reclamo.tsx';
import { alertas, cuentas, debe, devuelve, estaCerrada, fincasDe, noVa, nombreFinca, puedeReclamar, totalFinca, type Item, type Malo, type Pago } from '../reglas.ts';
import { Barra, Boton, C, Caja, Casilla, Contacto, Entre, Hecho, Ir, Pantalla, Pasos, T, cuanto, elCierre, elDia, plata } from '../ui.tsx';

const PAGO: Record<Pago, string> = { falta: 'Falta pagar', dicho: 'Dijiste que pagaste. Falta que confirme', llego: 'Confirmó que recibió la plata', 'no llego': 'Dice que no le ha llegado. Revisa tu Nequi' };

const REVISION = { finca: 'Ya se revisó. No lo pagas', viaje: 'Ya se revisó. No lo pagas', comprador: 'Se revisó y sí lo pagas' };

export default function MiPedido() {
  const { id: pedido, nuevo } = useLocalSearchParams<{ id: string; nuevo?: string }>();
  const { estado, yo, id, hacer, porEnviar, viene } = useYo();
  const [malos, setMalos] = useState<Malo[]>([]), [despues, setDespues] = useState<Malo>();
  const p = estado.pedidos[pedido];
  const carro = p && viene[p.salida]?.lugar && enZona(viene[p.salida].lugar!) ? viene[p.salida].lugar : undefined, casa = p?.lugar && enZona(p.lugar) ? p.lugar : undefined;
  const camino = useMemo(() => (carro && casa ? trazo([carro, casa], []) : []), [carro?.lat, carro?.lon, casa?.lat, casa?.lon]);
  if (!yo || p?.comprador !== id) return <Redirect href="/" />;
  const { n, minimo, envio, sale } = cuentas(estado, p.salida), s = estado.salidas[p.salida], ahora = Date.now(), cerrada = estaCerrada(estado, p.salida, ahora), cayo = noVa(estado, p.salida, ahora);
  const v = viene[p.salida], fincas = fincasDe(estado, p.salida), van1 = fincas.filter((f) => s?.recogidas.includes(f)).length, minutos = v ? Math.round((ahora - v.ts) / 60000) : 0;
  const quien = s?.transportador ? estado.personas[s.transportador].nombre : 'el transportador';
  const pagar = (a: string) => hacer({ tipo: 'pagar', pedido: p.id, a });
  const enRuta = p.items.some((i) => s?.recogidas.includes(i.finca));
  const espera = !!SERVIDOR && porEnviar.has(p.id);
  const titulo = espera ? 'Quedó guardado' : p.estado === 'cancelado' ? (p.items.some((i) => i.estado === 'parado') ? 'Este pedido se canceló' : 'Cancelaste este pedido') : p.estado === 'entregado' ? 'Revisa antes de pagar' : p.estado === 'recibido' ? 'Paga lo que llegó bien'
    : !cerrada ? (SERVIDOR ? 'Pedido recibido' : 'Pedido guardado') : cayo ? 'Este viaje no sale' : !s?.transportador ? 'Buscando quién lo lleve' : enRuta ? 'Tu pedido ya va en camino' : 'El viaje sí sale';
  return (
    <Pantalla titulo={titulo} sub={`Pedido del ${elDia(p.salida)}`} volver="Cosecha" encima={nuevo && !espera && p.estado === 'pedido' && !cerrada ? <Hecho /> : undefined} mapa={carro && p.estado === 'pedido' && !cayo ? (abajo, arriba) => <Mapa abajo={abajo} arriba={arriba} leyenda={`Por dónde viene ${quien}`} linea={camino}
      puntos={[casa ? { lugar: casa, icono: 'casa', nombre: 'Tu casa' } : CIUDAD, { lugar: carro, icono: 'carro', color: C.amarillo, nombre: quien, movil: true } satisfies Punto]} /> : undefined} pie={
      p.estado === 'entregado' ? <Boton apagado={malos.some((m) => !m.que)} onPress={() => hacer({ tipo: 'recibir', pedido: p.id, malos })}>{malos.length ? 'Enviar y pagar lo demás' : 'Todo llegó bien'}</Boton>
        : p.estado === 'pedido' && !cerrada ? <Boton enlace onPress={() => hacer({ tipo: 'cancelar', pedido: p.id })}>Cancelar el pedido</Boton> : null}>
      {espera || p.estado === 'cancelado' || (p.estado === 'pedido' && cayo) ? null : <Pasos pasos={[['canasta', 'Pedido'], ['listo', 'Sale'], ['carro', 'En camino'], ['casa', 'Llegó']]} va={p.estado !== 'pedido' ? 3 : enRuta ? 2 : cerrada && s?.transportador ? 1 : 0} />}
      {espera ? <Caja aviso icono="pasar" titulo="Todavía no ha salido de este celular"><T>{`Se envía solo cuando haya señal. Tiene que llegar antes del ${elCierre(p.salida)}`}</T></Caja> : null}
      {p.estado === 'pedido' && !cerrada && !espera ? <Caja icono="carro" titulo={sale ? 'Ya alcanza para salir' : `${n} de ${minimo} pedidos`}>{sale ? null : <Barra va={n} de={minimo} nombre="Pedidos para que salga el viaje" />}<T>{`El ${elCierre(p.salida)} se sabe si sale y cuánto es el envío.`}</T></Caja> : null}
      {p.estado === 'pedido' && cayo && sale ? <T t={18}>Nadie lo pudo llevar ese día. No pagas nada.</T> : null}
      {p.estado === 'pedido' && cerrada && !cayo && !s?.transportador ? <T t={18}>Ya hay pedidos suficientes. Falta quien los baje. No pagues nada todavía.</T> : null}
      {p.tiene ? <Caja aviso>{cayo ? <><Entre a={`${estado.personas[p.tiene].nombre} te devuelve el envío`} b={plata(envio)} fuerte /><Contacto celular={estado.personas[p.tiene].celular} /><Boton onPress={() => hacer({ tipo: 'devuelto', pedido: p.id, de: 'envio' })}>Ya me lo devolvió</Boton></>
        : <T p={700}>{`Ya pagaste el envío. ${estado.personas[p.tiene].nombre} se lo pasa a quien haga el viaje.`}</T>}</Caja> : null}
      {p.estado === 'pedido' && cerrada && !cayo && van1 ? <Caja><T t={18} p={800}>{van1 < fincas.length ? `Recogiendo, ${van1} de ${cuanto(fincas.length, 'finca')}` : v?.faltan === 1 ? 'Solo falta la tuya' : v?.faltan ? `Le faltan ${v.faltan} entregas con la tuya` : 'Ya recogió todo'}</T>
        {carro ? <T>{minutos < 2 ? `${quien} está ahí ahora.` : `${quien} estaba ahí hace ${minutos} minutos.`}</T> : null}</Caja> : null}
      {p.estado === 'pedido' && cerrada && !sale ? <T t={18}>{`Llegaron ${n} pedidos y hacían falta ${minimo}. No pagas nada.`}</T> : null}
      {p.estado === 'pedido' && cerrada && !cayo && s?.transportador ? <Caja aviso><T t={48} p={800} style={{ textAlign: 'center', letterSpacing: 10 }}>{p.codigo}</T><T style={{ textAlign: 'center' }}>Dáselo a {quien} con el pedido en la mano.</T></Caja> : null}
      {alertas(estado, id, Date.now()).filter((a) => a.pedido === p.id).map((a) => <Caja key={a.pedido + a.oferta} aviso icono="ojo" titulo={a.recibido ? `No consumas: ${a.nombre}` : `Pararon la venta de ${a.nombre}`}>
        <T>{a.recibido ? 'Puede hacer daño. Guarda una muestra y habla con la finca antes de pagar. Si te sientes mal, busca atención médica.' : a.danino ? 'Puede hacer daño. No lo recibas ni lo pagues.' : 'No te va a llegar y no lo pagas.'}</T></Caja>)}
      <View style={{ gap: 12 }}>{p.items.map((i) => p.estado === 'entregado' && i.estado === 'bien'
        ? <Revisar key={i.oferta} i={i} malo={malos.find((m) => m.oferta === i.oferta)} poner={(m) => setMalos([...malos.filter((x) => x.oferta !== i.oferta), ...(m ? [m] : [])])} />
        : <Entre key={i.oferta} a={`${i.nombre}, ${cuanto(i.cantidad, i.medida)}${i.estado === 'parado' ? '. Pararon la venta, no lo pagas' : i.estado === 'rechazado' ? '. No se cargó, no lo pagas' : ''}`} b={i.estado === 'bien' ? plata(i.precio * i.cantidad) : '$0'} />)}
        {p.items.map((i) => i.reclamo ? <Caja key={i.oferta}><Entre a={`${i.reclamo.que}: ${cuanto(i.reclamo.cantidad, i.medida)} de ${i.nombre.toLowerCase()}`} b={i.reclamo.causa === 'comprador' ? '' : `−${plata(i.precio * i.reclamo.cantidad)}`} />
          <T p={700}>{i.reclamo.causa ? REVISION[i.reclamo.causa] : 'En revisión. Por ahora no lo pagas'}</T></Caja> : null)}</View>
      {p.estado === 'recibido' ? Object.keys(p.pagos).filter((f) => totalFinca(p, f) > 0).map((f) => <Caja key={f} icono="plata" titulo={nombreFinca(estado, f)} dato={plata(debe(p, f) || totalFinca(p, f))}>
        {estado.personas[f].celular ? <T>{`Nequi o efectivo. Celular ${estado.personas[f].celular}`}</T> : null}
        <T>{PAGO[p.pagos[f]]}</T>{p.pagos[f] === 'llego' || p.pagos[f] === 'dicho' ? null : <Boton onPress={() => pagar(f)}>Ya le pagué</Boton>}</Caja>) : null}
      {p.estado === 'recibido' ? Object.keys(p.pagos).filter((f) => devuelve(p, f)).map((f) => <Caja key={f} aviso><Entre a={`${nombreFinca(estado, f)} te devuelve`} b={plata(devuelve(p, f))} fuerte />
        <Contacto celular={estado.personas[f].celular} /><Boton onPress={() => hacer({ tipo: 'devuelto', pedido: p.id, de: f })}>Ya me lo devolvió</Boton></Caja>) : null}
      {puedeReclamar(p, ahora) && p.items.some((i) => i.estado === 'bien' && !i.reclamo) ? <View><T t={18} p={800}>¿Algo salió malo?</T>{p.items.filter((i) => i.estado === 'bien' && !i.reclamo).map((i) => despues?.oferta === i.oferta ? <View key={i.oferta} style={{ gap: 12 }}><T p={700}>{i.nombre}</T><Contar item={i} malo={despues} onCambio={(m) => setDespues({ ...despues, ...m })} />
        <Boton apagado={!despues.que} onPress={async () => { if (await hacer({ tipo: 'reclamar', pedido: p.id, malo: despues })) setDespues(undefined); }}>Enviar</Boton></View>
        : <Ir key={i.oferta} icono="ojo" titulo={i.nombre} onPress={() => setDespues({ oferta: i.oferta, cantidad: 1, que: '' })} />)}</View> : null}
      {cerrada && !cayo && s?.transportador && !p.tiene && p.estado !== 'cancelado' ? <Caja icono="carro" titulo="Envío" dato={plata(envio)}><T>{p.envio === 'falta' && p.nuevo && p.estado === 'pedido' ? 'Es tu primer pedido: lo pagas al recibir.' : PAGO[p.envio]}</T>
        {p.envio === 'llego' || p.envio === 'dicho' || (p.nuevo && p.estado === 'pedido') ? null : <Boton suave={p.estado === 'entregado'} onPress={() => pagar('envio')}>{`Ya le pagué a ${quien}`}</Boton>}</Caja> : null}
    </Pantalla>
  );
}

function Revisar({ i, malo, poner }: { i: Item; malo?: Malo; poner: (m?: Malo) => void }) {
  return <View style={{ gap: 12 }}><Casilla marcada={!!malo} onCambio={(v) => poner(v ? { oferta: i.oferta, cantidad: 1, que: '' } : undefined)}>{`Llegó mal: ${i.nombre}, ${cuanto(i.cantidad, i.medida)}`}</Casilla>
    {malo ? <Contar item={i} malo={malo} onCambio={(m) => poner({ ...malo, ...m })} /> : null}</View>;
}
