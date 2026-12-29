import { useState, type ReactNode } from 'react';
import { Image } from 'react-native';
import { nuevoId } from './datos.tsx';
import { tomarFoto, verFoto } from './fotos.ts';
import { QUE_PASO, type Item, type Malo } from './reglas.ts';
import { Boton, Caja, Entre, Fichas, MasMenos, T, cuanto, plata } from './ui.tsx';

/** Lo que cuenta el comprador de un producto que llegó mal. */
export function Contar({ item, malo, onCambio }: { item: Item; malo: Malo; onCambio: (m: Partial<Malo>) => void }) {
  const [aviso, setAviso] = useState('');
  const tomar = async () => { const id = nuevoId(), r = await tomarFoto(id); setAviso(r.aviso ?? ''); if (r.ok) onCambio({ foto: id }); };
  return <Caja>
    <Fichas titulo="¿Qué pasó?" opciones={QUE_PASO} valor={malo.que} onCambio={(que) => onCambio({ que })} />
    {item.cantidad > 1 ? <MasMenos valor={malo.cantidad} texto={cuanto(malo.cantidad, item.medida)} onCambio={(n) => onCambio({ cantidad: Math.max(1, n) })} max={item.cantidad} /> : null}
    {malo.foto ? <Foto key={malo.foto} id={malo.foto} /> : null}
    <Boton suave icono="foto" onPress={tomar}>{malo.foto ? 'Tomar otra foto' : 'Tomar una foto'}</Boton>
    {aviso ? <T p={700}>{aviso}</T> : malo.foto ? null : <T>Con foto se resuelve más fácil. Que no salgan personas.</T>}
  </Caja>;
}

function Foto({ id }: { id: string }) {
  const [falta, setFalta] = useState(false);
  return falta ? <T>La foto llega cuando haya buena señal.</T>
    : <Image source={{ uri: verFoto(id) }} onError={() => setFalta(true)} accessibilityLabel="Foto de lo que llegó mal" style={{ width: '100%', height: 200, borderRadius: 16 }} />;
}

/** El reclamo como lo ven la finca, el transportador y el promotor. */
export function Reclamo({ quien, item, children }: { quien: string; item: Item; children?: ReactNode }) {
  const r = item.reclamo!;
  return <Caja aviso icono="ojo" titulo={`A ${quien} algo le llegó mal`}>
    <Entre a={`${item.nombre}, ${cuanto(r.cantidad, item.medida)}`} b={plata(item.precio * r.cantidad)} fuerte /><T>{`${r.que}.`}</T>
    {r.foto ? <Foto id={r.foto} /> : <T>No mandó foto.</T>}{children}</Caja>;
}
