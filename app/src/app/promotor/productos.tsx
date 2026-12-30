import { Redirect, router } from 'expo-router';
import { useYo } from '../../datos.tsx';
import { nombreFinca } from '../../reglas.ts';
import { Boton, Caja, Pantalla, T } from '../../ui.tsx';

export default function Productos() {
  const { estado, yo, hacer } = useYo();
  if (yo?.rol !== 'promotor') return <Redirect href="/" />;
  const malos: Record<string, number> = {};
  for (const i of Object.values(estado.pedidos).flatMap((p) => p.items)) if (i.reclamo && i.reclamo.causa !== 'comprador') malos[i.oferta] = (malos[i.oferta] ?? 0) + 1;
  // Primero los que ya tienen reclamos.
  const lista = Object.values(estado.ofertas).sort((a, b) => (malos[b.id] ?? 0) - (malos[a.id] ?? 0));
  return (
    <Pantalla titulo="Productos" volver="Atrás">
      {lista.map((o) => <Caja key={o.id} aviso={!!o.parada}>
        <T t={18} p={800}>{[o.producto, o.variedad].filter(Boolean).join(', ')}</T><T>{nombreFinca(estado, o.finca)}</T>
        {malos[o.id] ? <T p={700}>{malos[o.id] === 1 ? '1 persona dijo que le llegó mal' : `${malos[o.id]} personas dijeron que les llegó mal`}</T> : null}
        {o.parada ? <><T p={700}>{`Parado. ${o.parada}.`}</T>{o.finca === yo.id ? <T>Lo tuyo lo vuelve a abrir otro líder.</T> : <Boton suave onPress={() => hacer({ tipo: 'seguir', oferta: o.id })}>Volver a abrir la venta</Boton>}</>
          : <Boton suave onPress={() => router.push({ pathname: '/parar', params: { oferta: o.id } })}>Parar este producto</Boton>}</Caja>)}
      {lista.length ? null : <T t={18}>Todavía nadie ofrece nada.</T>}
    </Pantalla>
  );
}
