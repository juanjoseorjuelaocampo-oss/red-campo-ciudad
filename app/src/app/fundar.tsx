import { router } from 'expo-router';
import { useState } from 'react';
import { CIUDAD, Mapa, enZona } from '../mapa.tsx';
import type { Lugar } from '../reglas.ts';
import { Boton, Campo, Pantalla, T } from '../ui.tsx';

/** El nombre y la zona de una comunidad nueva. La crea `registrar`, junto con la cuenta de quien la funda. */
export default function Fundar() {
  const [nombre, setNombre] = useState(''), [lugar, setLugar] = useState<Lugar>(), [lejos, setLejos] = useState(false);
  const bien = !!nombre.trim() && !!lugar;
  return (
    <Pantalla titulo="Crea tu comunidad" volver="Atrás"
      mapa={(abajo, arriba) => <Mapa abajo={abajo} arriba={arriba} leyenda="Dónde queda la comunidad" onPunto={(l) => { setLejos(!enZona(l)); if (enZona(l)) setLugar(l); }}
        puntos={[CIUDAD, ...(lugar ? [{ lugar, icono: 'gente' as const, nombre: nombre.trim() || 'Aquí' }] : [])]} />}
      pie={<Boton apagado={!bien} onPress={() => router.push({ pathname: '/nueva', params: { funda: nombre.trim(), lat: String(lugar!.lat), lon: String(lugar!.lon) } })}>Continuar</Boton>}>
      <T t={18} p={lugar ? 500 : 700}>{lejos ? 'Por ahora solo sirve cerca de Buga.' : lugar ? 'Listo. Si quedó mal, toca otra vez.' : 'Toca en el mapa la zona donde queda.'}</T>
      <Campo titulo="Nombre, como la vereda" value={nombre} onChangeText={setNombre} maxLength={40} />
      <T>Tú quedas de líder: ayudas cuando algo sale mal. Cualquiera se puede unir y todos ven el nombre y la zona.</T>
    </Pantalla>
  );
}
