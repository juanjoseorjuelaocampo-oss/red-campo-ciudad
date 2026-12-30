import * as Location from 'expo-location';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { useYo } from '../datos.tsx';
import { CIUDAD, Mapa, enZona } from '../mapa.tsx';
import type { Lugar } from '../reglas.ts';
import { Boton, Pantalla, T } from '../ui.tsx';

const SIN_SITIO = 'No pudimos saber dónde estás. Prende la ubicación del celular, sal a un sitio abierto e intenta otra vez.';

export default function Ubicar() {
  const { estado, yo, hacer } = useYo();
  const [buscando, setBuscando] = useState(false), [nota, setNota] = useState(''), [metros, setMetros] = useState<number>(), [nuevo, setNuevo] = useState<Lugar>();
  if (yo?.rol !== 'campesino') return <Redirect href="/" />;
  // Tocar no guarda: un toque sin querer no puede mover la finca.
  const guardar = async (l: Lugar) => { setNota(''); if (await hacer({ tipo: 'ubicar', ...l })) { setMetros(0); setNuevo(undefined); } };
  const lugar = nuevo ?? yo.lugar;
  const tomar = async () => {
    setBuscando(true); setNota(''); setMetros(undefined);
    let plazo: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) return setNota('Falta el permiso de ubicación. Actívalo en los ajustes del celular e intenta otra vez.');
      // maximumAge: en el navegador, sin esto puede devolver una posición vieja de otro sitio.
      const opciones = { accuracy: Location.Accuracy.High, maximumAge: 0 };
      const { coords } = await Promise.race([Location.getCurrentPositionAsync(opciones), new Promise<never>((_, no) => { plazo = setTimeout(no, 40000); })]);
      const m = Math.round(coords.accuracy ?? Infinity);
      if (!(m <= 200)) return setNota('La señal llegó muy imprecisa. Sal a un sitio abierto e intenta otra vez.');
      if (await hacer({ tipo: 'ubicar', lat: coords.latitude, lon: coords.longitude })) setMetros(m);
    } catch { setNota(SIN_SITIO); } finally { clearTimeout(plazo); setBuscando(false); }
  };
  return (
    <Pantalla titulo="¿Dónde queda la finca?" volver="Tu finca" mapa={(abajo, arriba) => <Mapa key={metros || 'toque'} abajo={abajo} arriba={arriba} leyenda="Dónde queda tu finca" caminos={Object.values(estado.caminos)} onPunto={setNuevo}
      puntos={[CIUDAD, ...(lugar && enZona(lugar) ? [{ lugar, icono: 'mata' as const, nombre: 'Tu finca' }] : [])]} />} pie={nuevo ? <Boton icono="listo" onPress={() => guardar(nuevo)}>Aquí es</Boton> : <Boton icono="punto" apagado={buscando} onPress={tomar}>{buscando ? 'Buscando…' : 'Estoy en la finca'}</Boton>}>
      <T t={18}>Tócala en el mapa, o usa el botón cuando estés allá.</T>
      <T>El punto exacto solo lo ve quien va a recoger. Los líderes y los demás transportadores ven la zona.</T>
      {nuevo ? null : nota ? <T t={18} p={700} accessibilityRole="alert">{nota}</T>
        : metros !== undefined ? <T t={18} p={700} accessibilityLiveRegion="polite">{metros ? `Guardado. El punto puede estar corrido unos ${metros} metros.` : 'Guardado.'}</T>
        : yo.lugar ? <T t={18} p={700}>Ya está guardado. Si quedó mal, márcala otra vez.</T> : null}
    </Pantalla>
  );
}
