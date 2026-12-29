// Pasar datos entre dos celulares Android que están al lado, sin internet (Nearby Connections).
import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';
import { armador, partir } from './trozos.ts';

export type Vecino = { id: string; nombre: string; /** Ya pidió pasarte datos: tocarlo es aceptar. */ invita: boolean };
export type Paso = 'buscando' | 'conectando' | 'pasando' | 'listo' | 'fallo';
export type Avisos = { vecinos: (v: Vecino[]) => void; paso: (p: Paso, motivo?: string) => void; llego: (texto: string) => void };
export type Busqueda = { tocar: (id: string) => void; cerrar: () => void };

// CLUSTER (1) es la única forma en que los dos celulares pueden anunciar y buscar a la vez.
const CLUSTER = 1, RECIBIDO = 'recibido';
// shortcut: mientras envío no sé cuánto va; si alguien manda más de lo que pasa en 2 min, hace falta que el otro avise trozo a trozo.
const SILENCIO = 120000;

function libreria(): typeof import('expo-nearby-connections') | undefined {
  // Se pregunta antes de pedirla (Expo Go no la tiene): Metro reporta como fatal un módulo que falla al cargar, aunque haya try.
  if (Platform.OS !== 'android' || !requireOptionalNativeModule('ExpoNearbyConnections')) return;
  try { return require('expo-nearby-connections'); } catch { return; }
}
export const hayCerca = () => !!libreria();

async function permisos() {
  const v = Number(Platform.Version), P = PermissionsAndroid.PERMISSIONS;
  const r = await PermissionsAndroid.requestMultiple([P.ACCESS_FINE_LOCATION, P.ACCESS_COARSE_LOCATION,
    ...(v >= 31 ? [P.BLUETOOTH_ADVERTISE, P.BLUETOOTH_CONNECT, P.BLUETOOTH_SCAN] : []), ...(v >= 33 ? [P.NEARBY_WIFI_DEVICES] : [])]);
  return Object.values(r).every((x) => x === PermissionsAndroid.RESULTS.GRANTED);
}

/** Anuncia y busca a la vez. Solo se conecta con quien se toque; `llego` se llama apenas está completo lo del otro. */
export function buscar(nombre: string, texto: () => Promise<string>, avisa: Avisos): Busqueda {
  const L = libreria()!, vecinos = new Map<string, Vecino>(), arma = armador(), quitar: (() => void)[] = [];
  let con: string | undefined, fin = false, suelto = false, llego = false, recibio = false;
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const nada = () => {};
  const apagar = () => { L.stopAdvertise().catch(nada); L.stopDiscovery().catch(nada); L.disconnect().catch(nada); };
  const soltar = () => { if (suelto) return; suelto = true; clearTimeout(reloj); quitar.splice(0).forEach((q) => q()); apagar(); };
  const fallar = (motivo?: string) => { if (fin) return; fin = true; soltar(); avisa.paso('fallo', motivo); };
  const esperar = (ms: number) => { if (fin) return; clearTimeout(reloj); reloj = setTimeout(() => fallar(), ms); };
  // Se termina cuando llegó lo del otro y el otro avisó que le llegó lo mío. La pausa deja salir mi aviso antes de cortar.
  const terminar = () => { if (fin || !llego || !recibio) return; fin = true; clearTimeout(reloj); avisa.paso('listo'); reloj = setTimeout(soltar, 1500); };
  const lista = () => avisa.vecinos([...vecinos.values()]);

  quitar.push(
    L.onPeerFound(({ peerId, name }) => { vecinos.set(peerId, { id: peerId, nombre: name, invita: !!vecinos.get(peerId)?.invita }); lista(); }),
    L.onPeerLost(({ peerId }) => { if (!vecinos.get(peerId)?.invita) { vecinos.delete(peerId); lista(); } }),
    L.onInvitationReceived(({ peerId, name }) => {
      if (con === peerId) L.acceptConnection(peerId).catch(() => fallar()); // los dos se tocaron a la vez
      else if (con) L.rejectConnection(peerId).catch(nada);
      else { vecinos.set(peerId, { id: peerId, nombre: name, invita: true }); lista(); }
    }),
    L.onConnected(({ peerId }) => {
      if (fin) return;
      if (peerId !== con) { L.disconnect(peerId).catch(nada); return; }
      L.stopAdvertise().catch(nada); L.stopDiscovery().catch(nada);
      avisa.paso('pasando'); esperar(SILENCIO);
      (async () => { for (const m of partir(await texto())) { if (fin) return; await L.sendText(peerId, m); } })().catch(() => fallar());
    }),
    L.onTextReceived(({ peerId, text }) => {
      if (fin || peerId !== con) return;
      esperar(SILENCIO);
      if (text === RECIBIDO) recibio = true;
      else {
        let todo: string | undefined;
        try { todo = arma(text); } catch { fallar(); return; }
        if (todo !== undefined) { llego = true; avisa.llego(todo); L.sendText(peerId, RECIBIDO).catch(() => fallar()); }
      }
      terminar();
    }),
    L.onDisconnected(({ peerId }) => { if (peerId === con) fallar(); }),
  );

  (async () => {
    if (!await permisos()) return fallar('Falta dar permiso. Actívalo en los ajustes del celular.');
    if (fin) return;
    if (!await L.isPlayServicesAvailable()) return fallar('Este celular no puede. Usa un archivo.');
    await L.startAdvertise(nombre, CLUSTER);
    if (!fin) await L.startDiscovery(nombre, CLUSTER);
    if (fin) apagar(); // se salió mientras arrancaba
  })().catch(() => fallar('No se pudo buscar. Revisa que la ubicación esté prendida.'));
  avisa.paso('buscando');

  return {
    tocar: (id) => {
      const v = vecinos.get(id);
      if (fin || con || !v) return;
      con = id;
      avisa.paso('conectando'); esperar(40000); // si el otro no acepta, la librería no avisa
      L.stopDiscovery().catch(nada);
      (v.invita ? L.acceptConnection(id) : L.requestConnection(id)).catch(() => fallar());
    },
    cerrar: () => { fin = true; soltar(); },
  };
}
