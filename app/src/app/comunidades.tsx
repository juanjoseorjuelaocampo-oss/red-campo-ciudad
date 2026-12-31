import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useDatos } from '../datos.tsx';
import { verComunidades } from '../red.ts';
import { distancia, type Lugar } from '../reglas.ts';
import { Boton, Ir, Pantalla, T, Vacio, cuanto } from '../ui.tsx';

/** Se entra a la que uno quiera, sin que nadie lo apruebe. */
export default function Comunidades() {
  const { para } = useLocalSearchParams<{ para?: string }>();
  const { elegirComunidad } = useDatos();
  const [lista, setLista] = useState<Awaited<ReturnType<typeof verComunidades>>>(), [falla, setFalla] = useState(false);
  const [aqui, setAqui] = useState<Lugar>(), [nota, setNota] = useState(''), [buscando, setBuscando] = useState(false);
  const traer = useCallback(() => { setFalla(false); verComunidades().then(setLista, () => setFalla(true)); }, []);
  useEffect(traer, [traer]);
  const cerca = async () => {
    setBuscando(true); setNota('');
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) return setNota('Falta el permiso de ubicación. También la puedes buscar por el nombre.');
      // Basta con saber más o menos dónde está: la posición guardada sirve y llega enseguida.
      const p = (await Location.getLastKnownPositionAsync({ maxAge: 3600000 })) ?? (await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }), new Promise<never>((_, no) => setTimeout(no, 20000))]));
      setAqui({ lat: p.coords.latitude, lon: p.coords.longitude });
    } catch { setNota('No pudimos saber dónde estás. Búscala por el nombre.'); } finally { setBuscando(false); }
  };
  const orden = lista?.map((c) => ({ ...c, km: aqui && Math.round(distancia(aqui, c)) })).sort((a, b) => (a.km ?? 0) - (b.km ?? 0) || b.personas - a.personas);
  const unirse = async (c: { id: string; nombre: string }) => { if (await elegirComunidad({ id: c.id, nombre: c.nombre })) router.replace(para === 'recuperar' ? '/recuperar' : '/nueva'); };
  return (
    <Pantalla titulo={para === 'recuperar' ? '¿En qué comunidad estabas?' : 'Únete a tu comunidad'} sub={para === 'recuperar' ? undefined : 'Son los vecinos que se venden y se llevan entre ellos.'} volver="Atrás"
      pie={para === 'recuperar' || !lista ? undefined : <Boton suave={lista.length > 0} icono="mas" onPress={() => router.push('/fundar')}>Crear una comunidad</Boton>}>
      {falla ? <><T t={18} accessibilityRole="alert">Para ver las comunidades hace falta señal.</T><Boton onPress={traer}>Intentar otra vez</Boton></> : !lista ? <T t={18}>Buscando…</T> : null}
      {orden?.length && !aqui ? <Boton suave icono="punto" apagado={buscando} onPress={cerca}>{buscando ? 'Buscando…' : 'Ver la más cercana'}</Boton> : null}
      {nota ? <T p={700} accessibilityRole="alert">{nota}</T> : null}
      <View>{orden?.map((c) => <Ir key={c.id} icono="gente" titulo={c.nombre} sub={`${c.km === undefined ? '' : c.km < 1 ? 'Aquí cerca. ' : `A ${c.km} km. `}${cuanto(c.personas, 'persona')}`} onPress={() => unirse(c)} />)}</View>
      {para === 'recuperar' ? <Ir icono="celular" titulo="No tenía comunidad" sub="La cuenta es de la primera versión de la app" onPress={() => router.replace('/recuperar')} /> : null}
      {lista && !lista.length && para !== 'recuperar' ? <Vacio dibujo="seedling" texto="Todavía no hay ninguna. Crea la primera e invita a tus vecinos." /> : null}
    </Pantalla>
  );
}
