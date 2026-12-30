import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useDatos, useDia } from '../datos.tsx';
// Sin extensión: así el navegador toma la versión .web.
import { HAY_GOOGLE } from '../google';
import { Icono, type Dibujo } from '../icono.tsx';
import { SERVIDOR } from '../red.ts';
import { cuentas, nombreFinca, puedeLiderar, type Rol } from '../reglas.ts';
import { Boton, C, Caja, Ir, Pantalla, T, elDia, plata } from '../ui.tsx';

export const INICIO = { comprador: '/compra', campesino: '/finca', transportador: '/viaje', promotor: '/promotor' } as const;
const HACE: Record<Rol, string> = { comprador: 'Compra', campesino: 'Tiene una finca', transportador: 'Lleva la carga', promotor: 'Líder de la comunidad' };
/** El dibujo de cada papel, el mismo en todas partes. */
export const PAPEL: Record<Rol, Dibujo> = { comprador: 'canasta', campesino: 'mata', transportador: 'carro', promotor: 'gente' };
const COMO: [Dibujo, string][] = [['mata', 'La finca dice qué tiene'], ['canasta', 'Tú pides para un día'], ['carro', 'Llega con quien ya iba a bajar']];

export default function Inicio() {
  const { estado, mias, comunidad, entrar, conGoogle } = useDatos(), [espera, setEspera] = useState(false);
  const personas = mias.map((id) => estado.personas[id]).filter((p) => p && !p.nombre.startsWith('Ejemplo'));
  // Cada celular está en una comunidad. Primero se escoge, y después se crea o se abre la cuenta.
  const sin = !!SERVIDOR && !mias.length && !comunidad;
  const google = async () => {
    setEspera(true); const nueva = await conGoogle(); setEspera(false);
    if (nueva) router.push({ pathname: '/nueva', params: { google: '1', nombre: nueva.nombre } });
  };
  return (
    <Pantalla titulo={personas.length ? '¿Quién va a usar la app?' : 'Del campo a tu casa, con quien ya va a bajar'} sub={personas.length ? undefined : 'Funciona aunque no haya señal.'}
      pie={<>
        {HAY_GOOGLE && !sin ? <Boton suave={personas.length > 0} apagado={espera} onPress={google}>Entrar con Google</Boton> : null}
        <Boton suave={(HAY_GOOGLE && !sin) || personas.length > 0} onPress={() => router.push(sin ? '/comunidades' : '/nueva')}>{sin ? 'Buscar mi comunidad' : personas.length ? 'Agregar otra persona' : HAY_GOOGLE ? 'Entrar sin Google' : 'Empezar'}</Boton></>}>
      {personas.length ? null : <View style={{ gap: 18 }}>{COMO.map(([n, t]) => <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.cielo, alignItems: 'center', justifyContent: 'center' }}><Icono n={n} t={32} c={C.azul} /></View><T t={18} p={700} style={{ flex: 1 }}>{t}</T></View>)}</View>}
      <View>{personas.map((p) => {
        const ir = (rol: Rol) => { entrar(p.id, rol); router.push(INICIO[rol]); };
        if (p.borrada) return <T key={p.id} p={700} style={{ paddingVertical: 14 }}>Una cuenta se borra cuando haya señal.</T>;
        return <View key={p.id}>{p.roles.length > 1 ? <><T t={20} p={800} accessibilityRole="header" style={{ marginTop: 12 }}>{p.nombre}</T>
          {p.roles.map((r) => <Ir key={r} icono={PAPEL[r]} titulo={r === 'comprador' ? 'Comprar' : r === 'campesino' ? `Mi finca: ${nombreFinca(estado, p.id)}` : r === 'promotor' ? 'Ayudar como líder' : 'Llevar la carga'} onPress={() => ir(r)} />)}</>
          : <Ir icono={PAPEL[p.rol]} titulo={p.nombre} sub={HACE[p.rol]} onPress={() => ir(p.rol)} />}
          {p.nombrado && puedeLiderar(estado, p, Date.now()) ? <Caja aviso icono="gente" titulo={`${p.nombre}, te nombraron líder`}><T>Ayudas cuando algo sale mal en un viaje.</T><Boton onPress={() => router.push({ pathname: '/papel', params: { id: p.id, lider: '1' } })}>Ver de qué se trata</Boton></Caja> : null}</View>;
      })}</View>
      {SERVIDOR ? null : <T t={15}>Todo queda guardado en este celular. Todavía no se comparte con otros celulares.</T>}
      {/* Con una persona, esto está en su Cuenta. */}
      {personas.some((p) => !p.borrada) ? null : <View>
        {SERVIDOR && comunidad && !mias.length ? <Ir icono="gente" titulo={comunidad.nombre} sub="Cambiar de comunidad" onPress={() => router.push('/comunidades')} /> : null}
        {SERVIDOR ? <Ir icono="celular" titulo="Ya tenía cuenta en otro celular" onPress={() => router.push(sin ? { pathname: '/comunidades', params: { para: 'recuperar' } } : '/recuperar')} /> : null}
        <Ir icono="candado" titulo="Qué hacemos con tus datos" onPress={() => router.push('/privacidad')} /></View>}
      {__DEV__ && personas.length > 0 ? <Prueba /> : null}
    </Pantalla>
  );
}

/** Solo aparece mientras se construye la app: permite vivir la semana completa en unos minutos. */
function Prueba() {
  const { estado, mias, registrar, hacer, borrarTodo } = useDatos();
  const { dia: salida } = useDia(), { n, envio } = cuentas(estado, salida);
  const alguien = mias[0];
  const llenar = async () => {
    const oferta = Object.values(estado.ofertas).find((o) => o.cantidad > 0);
    for (let i = 0; oferta && i < 9; i++) {
      const id = await registrar({ tipo: 'persona', nombre: `Ejemplo ${i + 1}`, celular: '', rol: 'comprador', condiciones: 1 });
      if (!id || !await hacer({ tipo: 'pedido', salida, direccion: `Calle de ejemplo ${i + 1}`, codigo: '1234', items: [{ oferta: oferta.id, cantidad: 1 }] }, id)) return;
    }
  };
  return (
    <Caja>
      <T p={800} t={18}>Para probar</T>
      <T t={15}>{`Pedidos para el ${elDia(salida)}: ${n}${n ? `. Envío: ${plata(envio)}` : ''}`}</T>
      <Boton suave onPress={llenar}>Agregar 9 pedidos de ejemplo</Boton>
      <Boton suave onPress={() => hacer({ tipo: 'cerrar', salida }, alguien)}>Cerrar los pedidos ya</Boton>
      <Boton suave onPress={borrarTodo}>Borrar lo de este celular</Boton>
    </Caja>
  );
}
