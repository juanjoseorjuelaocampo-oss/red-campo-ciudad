import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { buscar, catalogo, DIBUJO } from '../catalogo.ts';
import { useDia, useYo } from '../datos.tsx';
import { verFoto } from '../fotos.ts';
import { alertas, cuentas, enFecha, entrega, nombreFinca, quedan, CIFRAS } from '../reglas.ts';
import { Boton, C, Caja, Dias, Entre, Fichas, Ir, Pantalla, T, comoDia, diaCorto, elCierre, elDia, plata, van } from '../ui.tsx';

export default function Compra() {
  const { estado, yo, id, carrito } = useYo();
  const { dias, dia: salida, elegirDia } = useDia();
  const [grupo, setGrupo] = useState('Todo');
  if (yo?.rol !== 'comprador') return <Redirect href="/" />;
  const v = cuentas(estado, salida);
  const hay = Object.values(estado.ofertas).filter((o) => o.finca !== id && entrega(estado, o.finca, salida) && enFecha(o, salida) && quedan(estado, o.id, salida) > 0).map((o) => ({ ...o, g: buscar(o.producto)?.grupo }));
  const pronto = Object.values(estado.ofertas).filter((o) => o.finca !== id && o.desde && o.desde > salida && quedan(estado, o.id, o.desde) > 0).sort((a, b) => (a.desde! < b.desde! ? -1 : 1)).slice(0, 5);
  const grupos = catalogo.filter((g) => hay.some((o) => o.g?.id === g.id)).map((g) => g.n);
  const mios = Object.values(estado.pedidos).filter((p) => p.comprador === id && p.estado !== 'cancelado').reverse();
  const total = Object.entries(carrito).reduce((s, [o, q]) => s + (estado.ofertas[o]?.precio ?? 0) * q, 0);
  return (
    <Pantalla titulo={`Cosecha para el ${diaCorto(salida)}`} sub={`Pide hasta el ${elCierre(salida)}`} volver={yo.roles.length > 1 ? 'Cambiar' : 'Cambiar de persona'} fondo={C.amarillo}
      pie={total ? <Boton onPress={() => router.push('/pedido')}>{`Ver pedido, ${plata(total)}`}</Boton> : null}>
      {alertas(estado, id, Date.now()).map((a) => <Caja key={a.pedido + a.oferta} aviso><T t={18} p={800}>{a.recibido ? `No consumas: ${a.nombre}` : `Pararon la venta de ${a.nombre}`}</T>
        <T>{a.recibido ? 'Puede hacer daño. Guarda una muestra y habla con la finca antes de pagar. Si te sientes mal, busca atención médica.' : a.danino ? 'Puede hacer daño. No lo recibas ni lo pagues.' : 'No te va a llegar y no lo pagas.'}</T></Caja>)}
      {mios.length ? <View>{mios.map((p) => <Ir key={p.id} titulo={`Tu pedido del ${elDia(p.salida)}`} sub={{ pedido: 'Ver cómo va', entregado: 'Revisa lo que llegó', recibido: 'Ver pagos', cancelado: '' }[p.estado]} onPress={() => router.push({ pathname: '/mio', params: { id: p.id } })} />)}</View> : null}
      {dias.length > 1 ? <Dias opciones={dias.map(comoDia)} valor={[salida]} onCambio={elegirDia} /> : null}
      <Caja><T p={700}>{v.lleno ? 'Este viaje ya se llenó. Escoge otro día.' : v.sale ? `El viaje ya alcanza. El envío va en ${plata(v.envio)}` : `${van(v.n)}. El viaje sale con ${v.minimo}`}</T>
        <T>{`Entre más pedidos, menos pagas de envío. Máximo ${plata(CIFRAS.envioMaximo)}.`}</T></Caja>
      {grupos.length > 1 ? <Fichas titulo="Qué buscas" opciones={['Todo', ...grupos]} valor={grupo} onCambio={setGrupo} /> : null}
      <View>{hay.filter((o) => grupo === 'Todo' || o.g?.n === grupo).map((o) => <Ir key={o.id} titulo={[o.producto, o.variedad].filter(Boolean).join(', ')}
        sub={`${plata(o.precio)} por ${o.medida.replace(/^por /, '')}. ${nombreFinca(estado, o.finca)}. Quedan ${quedan(estado, o.id, salida)}${carrito[o.id] ? `. Llevas ${carrito[o.id]}` : ''}`}
        antes={o.foto ? <Image source={{ uri: verFoto(o.foto) }} style={{ width: 56, height: 56, borderRadius: 12 }} /> : <T t={30}>{DIBUJO[o.g?.id ?? '']}</T>}
        onPress={() => router.push({ pathname: '/oferta', params: { id: o.id } })} />)}</View>
      {hay.length ? null : <T t={18}>Todavía no hay cosecha para ese día. Vuelve a mirar en unos días.</T>}
      {pronto.length ? <Caja><T t={18} p={800}>Viene pronto</T>{pronto.map((o) => <Entre key={o.id} a={[o.producto, o.variedad].filter(Boolean).join(', ')} b={`Desde el ${elDia(o.desde!)}`} />)}</Caja> : null}
    </Pantalla>
  );
}
