import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useDatos } from '../datos.tsx';
import { porCerrar } from '../reglas.ts';
import { Boton, Caja, Casilla, Ir, Pantalla, T, elDia } from '../ui.tsx';

export default function Borrar() {
  const { estado, mias, hacer } = useDatos(), [escogida, setEscogida] = useState<string>(), [entiende, setEntiende] = useState(false);
  const cuentas = mias.map((id) => estado.personas[id]).filter((p) => p && !p.borrada);
  const p = cuentas.length === 1 ? cuentas[0] : cuentas.find((x) => x.id === escogida);
  if (!cuentas.length) return <Redirect href="/" />;
  if (!p) return <Pantalla titulo="¿Cuál cuenta quieres borrar?" volver="Atrás"><View>{cuentas.map((x) => <Ir key={x.id} titulo={x.nombre} onPress={() => setEscogida(x.id)} />)}</View></Pantalla>;
  const dias = [...new Set(porCerrar(estado, p.id, Date.now()).map((x) => x.salida))].sort();
  if (dias.length) return <Pantalla titulo="Todavía no se puede borrar" sub={p.nombre} volver="Atrás">
    <Caja aviso><T t={18} p={800}>Te falta terminar</T>{dias.map((d) => <T key={d}>{`El viaje del ${elDia(d)}`}</T>)}</Caja>
    <T>Cancela lo que se pueda, o espera a que todo esté entregado y pagado. A los 30 días del viaje la puedes borrar de todas formas.</T></Pantalla>;
  const borrar = async () => { if (await hacer({ tipo: 'borrar' }, p.id)) router.dismissTo('/'); };
  return <Pantalla titulo={`Borrar la cuenta de ${p.nombre}`} volver="Atrás" pie={<Boton apagado={!entiende} onPress={borrar}>Borrar la cuenta</Boton>}>
    <T t={18}>Se borran tu nombre, celular, direcciones, ubicación y fotos.</T>
    <T>Quedan las cuentas de los viajes, sin tu nombre.</T>
    <Casilla marcada={entiende} onCambio={setEntiende}>Entiendo que no se puede recuperar</Casilla>
  </Pantalla>;
}
