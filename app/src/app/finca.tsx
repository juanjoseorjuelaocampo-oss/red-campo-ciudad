import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { useYo } from '../datos.tsx';
import { CIUDAD, Mapa, enZona } from '../mapa.tsx';
import { Reclamo } from '../reclamo.tsx';
import { cuentas, danos, debe, devuelve, enFecha, estaCerrada, hoy, noVa, nombreFinca, pedidosDe, quedan, reclamosDe, salidasAbiertas, semana, totalFinca } from '../reglas.ts';
import { Boton, C, Caja, Cifras, Contacto, Entre, Ir, Juntos, Pantalla, Retrato, T, Vacio, cuanto, diaCorto, SEMANA, elDia, plata } from '../ui.tsx';

export default function Finca() {
  const { estado, yo, id, hacer, viene } = useYo();
  if (yo?.rol !== 'campesino') return <Redirect href="/" />;
  const ahora = Date.now(), semanas = [...new Set(salidasAbiertas(estado, ahora).map(semana))];
  const ofertas = Object.values(estado.ofertas).filter((o) => o.finca === id);
  const conPedidos = Object.values(estado.salidas).filter((s) => estaCerrada(estado, s.id, ahora) && !s.recogidas.includes(id) && (s.transportador && cuentas(estado, s.id).sale || Date.parse(s.id) > ahora - 86400000) && pedidosDe(estado, s.id).some((p) => p.pagos[id]));
  const cobros = Object.values(estado.pedidos).filter((p) => p.estado === 'recibido' && p.pagos[id] && totalFinca(p, id) > 0);
  const malos = reclamosDe(estado).filter(({ i, r }) => i.finca === id && !r.causa), reponen = Object.keys(estado.salidas).map((s) => ({ s, valor: danos(estado, s)[id] })).filter((x) => x.valor);
  const recibido = [...Object.values(estado.pedidos).map((p) => p.pagado[id]), ...Object.values(estado.salidas).map((s) => s.repuesto?.[id])].reduce<number>((s, x) => s + (x ?? 0), 0);
  const devolver = Object.values(estado.pedidos).filter((p) => p.estado === 'recibido' && p.pagos[id] && devuelve(p, id));
  const falta = cobros.filter((p) => p.pagos[id] !== 'llego');
  const cerca = conPedidos.map((s) => viene[s.id]).find((v) => v?.km !== undefined), mia = yo.lugar && enZona(yo.lugar) ? yo.lugar : undefined;
  const donde = <Ir icono="punto" titulo="Dónde queda la finca" sub={yo.lugar ? 'Ya está marcada' : 'Falta marcarla'} onPress={() => router.push('/ubicar')} />;
  return (
    <Pantalla titulo={nombreFinca(estado, id)} sub="Lo que ofreces cada semana" volver={yo.roles.length > 1 ? 'Cambiar' : 'Cambiar de persona'} cuenta fondo={C.azul}
      mapa={cerca && mia ? (abajo, arriba) => <Mapa abajo={abajo} arriba={arriba} leyenda="Por dónde vienen a recoger" caminos={[]} puntos={[{ lugar: mia, icono: 'mata', nombre: 'Tu finca' }, ...(cerca.lugar ? [{ lugar: cerca.lugar, icono: 'carro' as const, color: C.amarillo, movil: true }] : [CIUDAD])]} /> : undefined}
      pie={<Boton icono="mas" onPress={() => router.push('/ofrecer')}>{ofertas.length ? 'Ofrecer otro producto' : 'Ofrecer un producto'}</Boton>}>
      {conPedidos.map((s) => {
        const pedidos = pedidosDe(estado, s.id), { sale, minimo } = cuentas(estado, s.id), va = !noVa(estado, s.id, ahora), lleva = s.transportador && estado.personas[s.transportador], suma: Record<string, { q: number; t: string }> = {};
        for (const i of pedidos.flatMap((p) => p.items)) if (i.finca === id && i.estado !== 'parado') (suma[i.oferta] ??= { q: 0, t: `${i.nombre}|${i.medida}` }).q += i.cantidad;
        return <Caja key={s.id} aviso={va} icono={va ? 'caja' : 'ojo'} titulo={va ? 'Esto vendiste' : `No cortes para el ${elDia(s.id)}`}>
          {va ? <><T p={lleva ? 500 : 700}>{lleva ? `Alístalo para el ${elDia(s.id)}. Corta solo esto:` : `Es para el ${elDia(s.id)}. Espera para cortar: falta quien lo lleve.`}</T>{Object.entries(suma).map(([k, { q, t }]) => <Entre key={k} a={t.split('|')[0]} b={cuanto(q, t.split('|')[1])} fuerte />)}
            {viene[s.id]?.km !== undefined ? <T t={18} p={800}>{(viene[s.id].km ? `Viene a ${viene[s.id].km} km` : 'Ya casi llega') + (ahora - viene[s.id].ts > 10 * 60000 ? `, hace ${Math.round((ahora - viene[s.id].ts) / 60000)} minutos` : '')}</T> : null}{lleva ? <Contacto celular={lleva.celular} nombre={lleva.nombre} /> : null}</>
            : <T>{sale ? 'Nadie lo pudo llevar ese día.' : `El viaje no sale: hubo ${pedidos.length} pedidos y hacían falta ${minimo}.`}</T>}
        </Caja>;
      })}
      {malos.map(({ p, i }) => <Reclamo key={p.id + i.oferta} quien={estado.personas[p.comprador].nombre} item={i}>
        <Boton suave onPress={() => hacer({ tipo: 'responder', pedido: p.id, oferta: i.oferta, causa: 'finca' })}>Salió así de la finca</Boton><T>Si no fue así, lo revisa un líder.</T></Reclamo>)}
      {reponen.map(({ s, valor }) => { const t = estado.personas[estado.salidas[s].transportador!]; return <Caja key={s}><Entre a={`${t.nombre} te debe por lo dañado`} b={plata(valor)} fuerte /><T>{`Viaje del ${elDia(s)}.`}</T>
        <Contacto celular={t.celular} /><Boton onPress={() => hacer({ tipo: 'repuesto', salida: s, valor })}>Ya me llegó</Boton></Caja>; })}
      {devolver.map((p) => <Caja key={p.id} aviso><Entre a={`Devuélvele a ${estado.personas[p.comprador].nombre}`} b={plata(devuelve(p, id))} fuerte /><T>Ya te había pagado lo que salió malo. Se cierra cuando confirme.</T><Contacto celular={estado.personas[p.comprador].celular} /></Caja>)}
      {yo.lugar ? null : donde}
      {falta.length || recibido ? <Cifras datos={[[plata(falta.reduce((s, p) => s + debe(p, id), 0)), 'Por recibir'], [plata(recibido), 'Ya recibiste']]} /> : null}
      {falta.length ? <View style={{ gap: 12 }}>
        {falta.map((p) => <Caja key={p.id} icono="plata" titulo={estado.personas[p.comprador].nombre} dato={plata(debe(p, id))}>
          <T>{p.pagos[id] === 'dicho' ? 'Dice que ya te pagó. ¿Te llegó la plata?' : p.pagos[id] === 'no llego' ? 'Dijiste que no te había llegado.' : 'Todavía no dice que pagó.'}</T>
          <Juntos>{p.pagos[id] === 'dicho' ? <Boton suave onPress={() => hacer({ tipo: 'cobrar', pedido: p.id, llego: false, de: 'producto' })}>No ha llegado</Boton> : null}
            <Boton onPress={() => hacer({ tipo: 'cobrar', pedido: p.id, llego: true, de: 'producto' })}>Sí me llegó</Boton></Juntos>
        </Caja>)}
      </View> : null}
      {ofertas.length ? <View>{ofertas.map((o) => <Ir key={o.id} titulo={[o.producto, o.variedad].filter(Boolean).join(', ')} antes={<Retrato nombre={o.producto} t={32} />}
        sub={o.parada ? `Parado: ${o.parada[0].toLowerCase()}${o.parada.slice(1)}. Un líder puede volver a abrirlo` : !o.cantidad ? 'No lo estás ofreciendo' : o.hasta && o.hasta < hoy(ahora) ? 'Se acabó la cosecha' : !semanas.some((s) => enFecha(o, s)) ? `Lista desde el ${elDia(o.desde ?? hoy(ahora))}` : semanas.filter((s) => enFecha(o, s)).map((s) => `Quedan ${quedan(estado, o.id, s)} para el ${diaCorto(s)}`).join('. ')} dato={`${plata(o.precio)} ${o.medida}`}
        onPress={() => router.push({ pathname: '/ofrecer/producto', params: { oferta: o.id } })} />)}</View>
        : <Vacio dibujo="seedling" texto="Escoge de la lista lo que tienes. Solo cortas lo que ya esté vendido." />}
      <View><Ir icono="dia" titulo="Días que entregas" sub={yo.dias && yo.dias.length < 7 ? [...yo.dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => SEMANA[d]).join(', ') : 'Cualquier día que alguien baje'} onPress={() => router.push('/entrego')} />
        {yo.lugar ? donde : null}</View>
    </Pantalla>
  );
}
