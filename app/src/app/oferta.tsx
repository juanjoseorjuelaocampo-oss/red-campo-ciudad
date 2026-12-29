import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image } from 'react-native';
import { useDia, useYo } from '../datos.tsx';
import { verFoto } from '../fotos.ts';
import { enFecha, nombreFinca, quedan } from '../reglas.ts';
import { Boton, Caja, MasMenos, Pantalla, T, cuanto, elDia, plata } from '../ui.tsx';

export default function VerOferta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { estado, yo, id: mio, carrito, ponerEnCarrito } = useYo();
  const { dia } = useDia();
  const [q, setQ] = useState(carrito[id] ?? 1);
  const o = estado.ofertas[id];
  if (yo?.rol !== 'comprador' || !o || o.finca === mio) return <Redirect href="/" />;
  const max = enFecha(o, dia) ? quedan(estado, id, dia) : 0;
  const poner = (n: number) => { ponerEnCarrito(id, n); router.back(); };
  return (
    <Pantalla titulo={o.producto} sub={o.variedad} volver="Cosecha" pie={<>
      <MasMenos valor={q} texto={cuanto(q, o.medida)} onCambio={setQ} max={max} />
      <Boton icono="canasta" apagado={q < 1 || q > max} onPress={() => poner(q)}>{`Agregar, ${plata(o.precio * q)}`}</Boton>
      {carrito[id] ? <Boton enlace onPress={() => poner(0)}>Quitar del pedido</Boton> : null}</>}>
      {o.foto ? <Image source={{ uri: verFoto(o.foto) }} accessibilityLabel={`Foto de ${o.producto}`} style={{ width: '100%', height: 240, borderRadius: 16 }} /> : <T>Todavía no tiene foto.</T>}
      <T t={22} p={800}>{`${plata(o.precio)} por ${o.medida.replace(/^por /, '')}`}</T>
      <T t={18}>{nombreFinca(estado, o.finca)}</T>
      {o.permiso !== undefined ? <Caja aviso={!o.permiso} icono={o.permiso ? 'listo' : 'ojo'} titulo={o.permiso ? 'La finca dice que tiene permiso sanitario' : 'Todavía no tiene permiso sanitario'}><T>Lo dijo la finca. La app no revisa los permisos ni la calidad.</T></Caja> : null}
      {o.frio ? <Caja aviso={o.frio !== 'Con hielo'} icono={o.frio === 'Con hielo' ? 'listo' : 'ojo'} titulo={o.frio === 'Con hielo' ? 'Viaja con hielo' : 'No viaja frío'}><T>{o.frio === 'Con hielo' ? 'Si no te llega frío, no lo recibas ni lo pagues.' : 'La finca no tiene cómo mandarlo frío. Se puede dañar en el camino.'}</T></Caja> : null}
      {o.sacrificio ? <Caja aviso={o.sacrificio !== 'Planta autorizada'} icono={o.sacrificio === 'Planta autorizada' ? 'listo' : 'ojo'} titulo={o.sacrificio === 'Planta autorizada' ? 'La finca dice que se sacrificó en planta autorizada' : 'No se sacrificó en una planta autorizada'} /> : null}
      <T>{`Aguanta: ${o.dura.toLowerCase()}, según la finca.`}</T>
      <T>{`Quedan ${max}.${o.hasta ? ` Hay hasta el ${elDia(o.hasta)}.` : ''}`}</T>
    </Pantalla>
  );
}
