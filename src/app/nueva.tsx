import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useDatos } from '../datos.tsx';
import { SERVIDOR } from '../red.ts';
import type { Rol } from '../reglas.ts';
import { Boton, C, Campo, Casilla, Fichas, Pantalla, T } from '../ui.tsx';
import { INICIO } from './index.tsx';

/** Sube cuando cambie el texto: queda guardado qué versión aceptó cada quien. Borrador sin revisar por abogado, ver CLAUSULAS.md. */
export const CONDICIONES = 2;
export const ROLES: Record<string, Rol> = { 'Comprar': 'comprador', 'Vender lo de mi finca': 'campesino', 'Llevar la carga': 'transportador', 'Ser el promotor': 'promotor' };
const TEXTO: Record<Rol, { titulo: string; puntos: [string, string][] }> = {
  comprador: { titulo: 'Antes de comprar', puntos: [
    ['Le compras a la finca, no a la app', 'La finca responde por lo que vende.'],
    ['No certificamos los alimentos', 'Si un producto no tiene permiso sanitario, te lo mostramos antes de pedir.'],
    ['Revisa antes de pagar', 'Lo que llegue mal no lo pagas.'],
    ['Conservas todos tus derechos', 'Si reclamas, te damos los datos de quien te vendió.']] },
  campesino: { titulo: 'Antes de vender', puntos: [
    ['Respondes por lo que vendes', 'Tiene que estar en buen estado y ser lo que ofreciste.'],
    ['Los permisos te tocan a ti', 'Si la ley te pide uno, estar en la app no lo reemplaza.'],
    ['El comprador ve lo que declaras', 'También tu nombre. Si reclama, le damos tus datos.'],
    ['Si algo puede hacer daño, avisa ya', 'Paramos la venta y les avisamos a quienes compraron.']] },
  transportador: { titulo: 'Antes de tu primer viaje', puntos: [
    ['Tus papeles van al día', 'Licencia, SOAT, revisión técnico-mecánica y lo que pida la ley para llevar carga.'],
    ['Cuidas la carga', 'Desde que la recoges hasta que la entregas.'],
    ['Lo que se dañe lo pagas tú', 'Máximo la mitad de lo que ganas en ese viaje.'],
    ['Puedes decir que no al recoger', 'Si algo está dañado o mal empacado, avisa antes de cargarlo.']] },
  promotor: { titulo: 'Antes de ayudar en la vereda', puntos: [
    ['Ves los datos de la gente', 'Nombres, teléfonos y pagos. Úsalos solo para resolver un problema del viaje.'],
    ['No guardas la plata de nadie', 'El pago lo confirma quien lo recibe, no tú.'],
    ['Recuperas cuentas solo en persona', 'Nunca mandes el código por mensaje ni se lo des a otra persona.'],
    ['Paras un producto si puede hacer daño', 'Queda guardado que fuiste tú.']] },
};

/** Lo que se acepta antes de usar un papel, al crear la cuenta o al sumar otro (papel.tsx). */
export function Condiciones({ rol, ocupado, onAceptar, onAtras }: { rol: Rol; ocupado: boolean; onAceptar: () => void; onAtras: () => void }) {
  const [acepta, setAcepta] = useState(false), [datos, setDatos] = useState(false), texto = TEXTO[rol];
  return (
    <Pantalla titulo={texto.titulo} pie={<><Boton apagado={!acepta || !datos || ocupado} onPress={onAceptar}>Continuar</Boton><Boton suave onPress={onAtras}>Atrás</Boton></>}>
      {texto.puntos.map(([t, d]) => <View key={t}><T t={18} p={700}>{t}</T><T>{d}</T></View>)}
      <Casilla marcada={acepta} onCambio={setAcepta}>Leí y acepto</Casilla>
      <Casilla marcada={datos} onCambio={setDatos}>Autorizo que usen mis datos para hacer los viajes</Casilla>
      <Pressable accessibilityRole="link" onPress={() => router.push('/privacidad')} style={{ minHeight: 48, justifyContent: 'center' }}><T p={700} c={C.azul}>Qué hacen con mis datos</T></Pressable>
    </Pantalla>
  );
}

export default function Nueva() {
  const { registrar, entrar, invitacion } = useDatos();
  const [codigo, setCodigo] = useState(invitacion), [creando, setCreando] = useState(false);
  const [quiere, setQuiere] = useState('Comprar'), [nombre, setNombre] = useState(''), [celular, setCelular] = useState('');
  const [lee, setLee] = useState(false);
  const rol = ROLES[quiere];
  if (!lee) return (
    <Pantalla titulo="¿Cómo vas a usar la app?" volver="Atrás" pie={<Boton apagado={!nombre.trim() || (!!SERVIDOR && !codigo.trim())} onPress={() => setLee(true)}>Continuar</Boton>}>
      <Fichas titulo="Quiero" opciones={Object.keys(ROLES)} valor={quiere} onCambio={setQuiere} />
      <Campo titulo={rol === 'campesino' ? 'Nombre de la finca' : 'Tu nombre'} value={nombre} onChangeText={setNombre} maxLength={40} />
      <Campo titulo="Tu celular (opcional por ahora)" value={celular} onChangeText={setCelular} keyboardType="phone-pad" maxLength={15} placeholder="300 000 0000" />
      {SERVIDOR ? <Campo titulo="Código de invitación" value={codigo} onChangeText={setCodigo} autoCapitalize="none" autoCorrect={false} maxLength={40} placeholder={rol === 'promotor' ? undefined : 'Te lo da el promotor'} /> : null}
    </Pantalla>
  );
  const crear = async () => {
    setCreando(true);
    const id = await registrar({ tipo: 'persona', nombre, celular, rol, condiciones: CONDICIONES }, codigo);
    if (id) { entrar(id); router.replace(INICIO[rol]); } else setCreando(false);
  };
  return <Condiciones rol={rol} ocupado={creando} onAceptar={crear} onAtras={() => setLee(false)} />;
}
