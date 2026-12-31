import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { useYo } from '../datos.tsx';
import { noVa, terminado, type Estado, type Pedido } from '../reglas.ts';
import { Boton, Ir, Pantalla, Vacio, elDia } from '../ui.tsx';

/** Del más nuevo al más viejo. */
export const pedidosMios = (e: Estado, id: string) => Object.values(e.pedidos).filter((p) => p.comprador === id && p.estado !== 'cancelado').reverse();
/** Ya no necesita nada: se cerró, o el viaje no salió. */
export const esViejo = (e: Estado, p: Pedido) => terminado(e, p) || (p.estado === 'pedido' && !p.tiene && noVa(e, p.salida, Date.now()));

export function VerPedido({ p }: { p: Pedido }) {
  const viejo = esViejo(useYo().estado, p);
  return <Ir icono={viejo ? 'listo' : p.estado === 'recibido' ? 'plata' : 'caja'} titulo={`Tu pedido del ${elDia(p.salida)}`} sub={viejo ? (p.estado === 'pedido' ? 'No salió' : 'Completo') : { pedido: 'Ver cómo va', entregado: 'Revisa lo que llegó', recibido: 'Ver pagos', cancelado: '' }[p.estado]} onPress={() => router.push({ pathname: '/mio', params: { id: p.id } })} />;
}

export default function Pedidos() {
  const { estado, yo, id } = useYo();
  if (yo?.rol !== 'comprador') return <Redirect href="/" />;
  const mios = pedidosMios(estado, id);
  return <Pantalla titulo="Tus pedidos" volver="Atrás">
    {mios.length ? <View>{mios.map((p) => <VerPedido key={p.id} p={p} />)}</View> : <Vacio dibujo="basket" texto="Todavía no has pedido nada."><Boton onPress={() => router.dismissTo('/compra')}>Ver la cosecha</Boton></Vacio>}
  </Pantalla>;
}
