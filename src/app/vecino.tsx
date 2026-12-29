import { useEffect, useRef, useState } from 'react';
// Sin extensión: así el navegador toma las versiones .web.
import { abrirArchivo, mandarArchivo } from '../archivo';
import { buscar, hayCerca, type Paso, type Vecino } from '../cerca';
import { useDatos } from '../datos.tsx';
import { Boton, Caja, Ir, Pantalla, T } from '../ui.tsx';

const NO_ABRIO = 'No se pudo abrir ese archivo.';

export default function PasarDatos() {
  const datos = useDatos(), { yo, mias, estado, llevo, sinSenal } = datos;
  const ahora = useRef(datos);
  ahora.current = datos;
  const [paso, setPaso] = useState<Paso>(), [motivo, setMotivo] = useState<string>();
  const [vecinos, setVecinos] = useState<Vecino[]>([]);
  const [nota, setNota] = useState<string>();
  const busqueda = useRef<ReturnType<typeof buscar>>(undefined);
  useEffect(() => () => busqueda.current?.cerrar(), []);
  const cerca = hayCerca(), nombre = yo?.nombre ?? estado.personas[mias[0]]?.nombre ?? 'Vecino';
  const enEso = paso === 'buscando' || paso === 'conectando' || paso === 'pasando';

  const empezar = () => {
    let recibido: Promise<unknown> | undefined;
    busqueda.current?.cerrar();
    setVecinos([]); setNota(undefined); setMotivo(undefined);
    busqueda.current = buscar(nombre, () => ahora.current.armarPaquete(), {
      vecinos: setVecinos,
      llego: (texto) => { recibido = ahora.current.recibirPaquete(texto).catch(() => undefined); },
      paso: async (p, m) => {
        // «Listo» solo si de verdad quedó guardado.
        if (p === 'listo' && !await recibido) p = 'fallo';
        setMotivo(m); setPaso(p);
      },
    });
  };
  const mandar = async () => {
    setNota(undefined);
    try { await mandarArchivo(await datos.armarPaquete()); } catch { setNota('No se pudo mandar el archivo.'); }
  };
  const abrir = async () => {
    setNota(undefined);
    try {
      const texto = await abrirArchivo();
      if (texto === undefined) return;
      const r = await ahora.current.recibirPaquete(texto);
      // Si no se pudo, el motivo ya sale abajo.
      if (r) setNota(r.novedades ? 'Listo. Llegó lo tuyo.' : 'Listo. Quedó guardado.');
    } catch { setNota(NO_ABRIO); }
  };

  return (
    <Pantalla titulo="Pasar datos a un vecino" volver="Atrás"
      pie={cerca && !enEso ? <Boton onPress={empezar}>{paso ? 'Buscar otra vez' : 'Buscar un vecino'}</Boton> : undefined}>
      {cerca && !paso ? <T t={18}>Los dos tocan «Buscar un vecino».</T> : null}
      {paso === 'buscando' ? <>
        <T t={18} p={700} accessibilityLiveRegion="polite">Buscando…</T>
        <T>Te ven como {nombre}. Toca el nombre del otro.</T>
        {vecinos.map((v) => <Ir key={v.id} titulo={v.nombre} sub={v.invita ? 'Quiere pasarte datos. Tócalo para aceptar.' : undefined} onPress={() => busqueda.current?.tocar(v.id)} />)}
      </> : null}
      {paso === 'conectando' ? <><T t={18} p={700} accessibilityLiveRegion="polite">Conectando…</T><T>El otro debe tocar tu nombre: {nombre}.</T></> : null}
      {paso === 'pasando' ? <><T t={18} p={700} accessibilityLiveRegion="polite">Pasando…</T><T>No se alejen.</T></> : null}
      {paso === 'listo' ? <Caja aviso><T t={18} p={700} accessibilityRole="alert">Listo. Ya se pasaron los datos.</T></Caja> : null}
      {paso === 'fallo' ? <Caja aviso><T t={18} p={700} accessibilityRole="alert">{motivo ?? 'No se pudo pasar. Acérquense y prueben otra vez.'}</T></Caja> : null}
      {nota ? <Caja aviso><T p={700} accessibilityRole="alert">{nota}</T></Caja> : null}
      {llevo > 0 ? <T>Llevas lo de {llevo === 1 ? '1 persona' : `${llevo} personas`}. {sinSenal ? 'Se envía solo cuando tengas señal.' : llevo === 1 ? 'Pásale lo suyo cuando la veas.' : 'Pásales lo suyo cuando las veas.'}</T> : null}
      <Boton suave={cerca} onPress={mandar}>Mandar en un archivo</Boton>
      <Boton suave onPress={abrir}>Abrir un archivo</Boton>
    </Pantalla>
  );
}
