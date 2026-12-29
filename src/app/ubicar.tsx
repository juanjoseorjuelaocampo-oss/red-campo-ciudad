import * as Location from 'expo-location';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { useYo } from '../datos.tsx';
import { CIUDAD, Mapa, enZona } from '../mapa.tsx';
import { Boton, Pantalla, T } from '../ui.tsx';

const SIN_SITIO = 'No pudimos saber dónde estás. Prende la ubicación del celular, sal a un sitio abierto e intenta otra vez.';

export default function Ubicar() {
  const { estado, yo, hacer } = useYo();
  const [buscando, setBuscando] = useState(false), [nota, setNota] = useState(''), [metros, setMetros] = useState<number>();
  if (yo?.rol !== 'campesino') return <Redirect href="/" />;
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
    <Pantalla titulo="¿Dónde queda la finca?" volver="Tu finca" pie={<Boton apagado={buscando} onPress={tomar}>{buscando ? 'Buscando…' : 'Estoy en la finca'}</Boton>}>
      <T t={18}>Toca el botón cuando estés allá. Funciona sin internet.</T>
      <T>Solo la ven quien lleva la carga y el promotor.</T>
      {nota ? <T t={18} p={700} accessibilityRole="alert">{nota}</T>
        : metros !== undefined ? <T t={18} p={700} accessibilityLiveRegion="polite">{`Guardado. El punto puede estar corrido unos ${metros} metros.`}</T>
        : yo.lugar ? <T t={18} p={700}>Ya está guardado. Si quedó mal, tómalo otra vez.</T> : null}
      {yo.lugar && enZona(yo.lugar) ? <Mapa leyenda="Dónde queda tu finca" caminos={Object.values(estado.caminos)} puntos={[CIUDAD, { lugar: yo.lugar }]} /> : null}
    </Pantalla>
  );
}
