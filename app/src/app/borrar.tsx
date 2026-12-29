import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useDatos } from '../datos.tsx';
import { porCerrar } from '../reglas.ts';
import { Boton, Caja, Casilla, Pantalla, T, elDia } from '../ui.tsx';

export default function Borrar() {
  const { estado, yo: p, hacer } = useDatos(), [entiende, setEntiende] = useState(false);
  if (!p) return <Redirect href="/" />;
  // Recién borrada: `borrar` ya va de vuelta al inicio.
  if (p.borrada) return null;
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
