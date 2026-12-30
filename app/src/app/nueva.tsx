import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useDatos } from '../datos.tsx';
import { SERVIDOR } from '../red.ts';
import { Icono, type Dibujo } from '../icono.tsx';
import type { Rol } from '../reglas.ts';
import { Boton, C, Campo, Casilla, Cuadros, Pantalla, Preguntas, T, type Pregunta } from '../ui.tsx';
import { INICIO, PAPEL } from './index.tsx';

/** Sube cuando cambie el texto: queda guardado qué versión aceptó cada quien. Borrador sin revisar por abogado, ver CLAUSULAS.md. */
export const CONDICIONES = 4;
export const ROLES: Record<string, Rol> = { 'Comprar': 'comprador', 'Vender lo de mi finca': 'campesino', 'Llevar la carga': 'transportador', 'Ser el líder': 'promotor' };
const TEXTO: Record<Rol, { titulo: string; puntos: [Dibujo, string, string][] }> = {
  comprador: { titulo: 'Antes de comprar', puntos: [
    ['mata', 'Le compras a la finca, no a la app', 'La finca responde por lo que vende.'],
    ['ojo', 'No certificamos los alimentos', 'Si un producto no tiene permiso sanitario, te lo mostramos antes de pedir.'],
    ['listo', 'Revisa antes de pagar', 'Lo que llegue mal no lo pagas.'],
    ['candado', 'Conservas todos tus derechos', 'Si reclamas, te damos los datos de quien te vendió.']] },
  campesino: { titulo: 'Antes de vender', puntos: [
    ['mata', 'Respondes por lo que vendes', 'Tiene que estar en buen estado y ser lo que ofreciste.'],
    ['listo', 'Los permisos te tocan a ti', 'Si la ley te pide uno, estar en la app no lo reemplaza.'],
    ['gente', 'El comprador ve lo que declaras', 'También tu nombre. Si reclama, le damos tus datos.'],
    ['ojo', 'Si algo puede hacer daño, avisa ya', 'Paramos la venta y les avisamos a quienes compraron.']] },
  transportador: { titulo: 'Antes de tu primer viaje', puntos: [
    ['listo', 'Tus papeles van al día', 'Licencia, SOAT, revisión técnico-mecánica y lo que pida la ley para llevar carga.'],
    ['caja', 'Cuidas la carga', 'Desde que la recoges hasta que la entregas.'],
    ['plata', 'Lo que se dañe lo pagas tú', 'Máximo la mitad de lo que ganas en ese viaje.'],
    ['ojo', 'Puedes decir que no al recoger', 'Si algo está dañado o mal empacado, avisa antes de cargarlo.']] },
  promotor: { titulo: 'Antes de ser líder', puntos: [
    ['gente', 'Ves los datos de la gente', 'Nombres, teléfonos y pagos. Úsalos solo para resolver un problema del viaje.'],
    ['plata', 'No guardas la plata de nadie', 'El pago lo confirma quien lo recibe, no tú.'],
    ['candado', 'Recuperas cuentas solo en persona', 'Nunca mandes el código por mensaje ni se lo des a otra persona.'],
    ['ojo', 'Paras un producto si puede hacer daño', 'Queda guardado que fuiste tú.']] },
};

/** Lo que se acepta antes de usar un papel, al crear la cuenta o al sumar otro (papel.tsx). */
export function Condiciones({ rol, ocupado, onAceptar, onAtras }: { rol: Rol; ocupado: boolean; onAceptar: () => void; onAtras: () => void }) {
  const [acepta, setAcepta] = useState(false), [datos, setDatos] = useState(false), texto = TEXTO[rol];
  return (
    <Pantalla titulo={texto.titulo} onVolver={onAtras} pie={<><Boton apagado={!acepta || !datos || ocupado} onPress={onAceptar}>Continuar</Boton><Boton suave onPress={onAtras}>Atrás</Boton></>}>
      {texto.puntos.map(([n, t, d]) => <View key={t} style={{ flexDirection: 'row', gap: 14 }}><Icono n={n} t={28} c={C.azul} /><View style={{ flex: 1 }}><T t={18} p={700}>{t}</T><T c={C.gris}>{d}</T></View></View>)}
      <Casilla marcada={acepta} onCambio={setAcepta}>Leí y acepto</Casilla>
      <Casilla marcada={datos} onCambio={setDatos}>Autorizo que usen mis datos para hacer los viajes</Casilla>
      <Pressable accessibilityRole="link" onPress={() => router.push('/privacidad')} style={{ minHeight: 48, justifyContent: 'center' }}><T p={700} c={C.azul}>Qué hacen con mis datos</T></Pressable>
    </Pantalla>
  );
}

export default function Nueva() {
  const { registrar, entrar, comunidad } = useDatos();
  // `funda`, `lat` y `lon` llegan de fundar.tsx: quien crea la comunidad queda de líder.
  const { google, nombre: suNombre = '', funda, lat, lon } = useLocalSearchParams<{ google?: string; nombre?: string; funda?: string; lat?: string; lon?: string }>();
  const [creando, setCreando] = useState(false);
  const [quiere, setQuiere] = useState(funda ? 'Ser el líder' : ''), [nombre, setNombre] = useState(suNombre.slice(0, 40)), [celular, setCelular] = useState('');
  const [lee, setLee] = useState(false), [volvio, setVolvio] = useState(false);
  const rol: Rol | undefined = ROLES[quiere];
  const suyo = rol === 'campesino' ? '¿Cómo se llama la finca?' : '¿Cómo te llamas?';
  const lista: Pregunta[] = [
    ...(funda ? [] : [{ corto: 'Papel', icono: 'gente' as const, pregunta: '¿Qué vas a hacer?', toca: true, dato: quiere, ver: (sigue: () => void) => <Cuadros titulo="¿Qué vas a hacer?" opciones={Object.entries(ROLES).filter(([, r]) => !SERVIDOR || r !== 'promotor').map(([t, r]) => [PAPEL[r], t])} valor={quiere}
      onCambio={(v) => { setQuiere(v); if (google) setNombre(ROLES[v] === 'campesino' ? '' : suNombre.slice(0, 40)); sigue(); }} /> }]),
    { corto: 'Nombre', icono: 'gente', pregunta: suyo, dato: nombre.trim(), ver: () => <Campo solo titulo={suyo} value={nombre} onChangeText={setNombre} maxLength={40} /> },
    { corto: 'Celular', icono: 'llamar', pregunta: '¿Cuál es tu celular?', dato: celular || 'Sin celular', ver: () => <><Campo solo titulo="¿Cuál es tu celular?" value={celular} onChangeText={setCelular} keyboardType="phone-pad" maxLength={15} placeholder="300 000 0000" /><T>Si no quieres, déjalo vacío.</T></> },
  ];
  if (!lee || !rol) return <Preguntas lista={lista} empieza={volvio ? lista.at(-1)!.corto : undefined} titulo="" encima={funda || comunidad ? <T c={C.gris} p={700}>{funda ? `Vas a crear ${funda}` : `Te unes a ${comunidad!.nombre}`}</T> : undefined} onFin={() => setLee(true)} />;
  const crear = async () => {
    setCreando(true);
    const id = await registrar({ tipo: 'persona', nombre, celular, rol, condiciones: CONDICIONES, ...(funda && { comunidad: { nombre: funda, lat: Number(lat), lon: Number(lon) } }) }, !!google);
    if (id) { entrar(id); router.dismissTo('/'); router.push(INICIO[rol]); } else setCreando(false);
  };
  return <Condiciones rol={rol} ocupado={creando} onAceptar={crear} onAtras={() => { setVolvio(true); setLee(false); }} />;
}
