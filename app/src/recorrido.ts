// Por dónde va el transportador. Sirve para dos cosas: que quien espera sepa por dónde viene, y dibujar las veredas que no salen en el mapa.
// El camino se guarda punto a punto en el celular para no perderlo si se cierra la app.
import * as Location from 'expo-location';
import Storage from 'expo-sqlite/kv-store';
import * as TaskManager from 'expo-task-manager';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { BUGA, codificar, distancia, recortar } from './caminos.ts';
import type { Lugar } from './reglas.ts';

/** `listo`: el camino ya se mandó y solo se sigue contando por dónde va. */
type Viaje = { salida: string; puntos: Lugar[]; listo?: boolean; ultimo?: Lugar; reloj?: Location.LocationSubscription };
type Coords = { latitude: number; longitude: number; accuracy: number | null };
const TAREA = 'por-donde-voy';
const OPCIONES = { accuracy: Location.Accuracy.High, distanceInterval: 25, timeInterval: 5000 };
let actual: Viaje | undefined;
let cola: Promise<unknown> = Promise.resolve();
let alMover: ((primera: boolean) => void) | undefined;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());
const clave = (salida: string) => `camino:${salida}`;
// En fila: un guardado atrasado no puede revivir lo que ya se borró.
// shortcut: reescribe todo el camino en cada punto; partirlo si un viaje pasa de miles de puntos.
const guardar = (salida: string, v?: Viaje) => { cola = cola.then(() => (v ? Storage.setItem(clave(salida), JSON.stringify({ puntos: v.puntos, listo: v.listo })) : Storage.removeItem(clave(salida)))).catch(() => {}); };

/** Deja por fuera los puntos imprecisos y los que casi no se movieron. */
export function agregar(puntos: Lugar[], { latitude, longitude, accuracy }: Coords) {
  const p = { lat: latitude, lon: longitude }, antes = puntos.at(-1);
  return accuracy === null || accuracy > 50 || (antes && distancia(antes, p) < 0.025) ? puntos : [...puntos, p];
}

function llego(g: Viaje, coords: Coords) {
  if (actual !== g) return;
  const primera = !g.ultimo;
  if (coords.accuracy !== null && coords.accuracy <= 200) g.ultimo = { lat: coords.latitude, lon: coords.longitude };
  const nuevos = g.listo ? g.puntos : agregar(g.puntos, coords);
  if (nuevos !== g.puntos) { g.puntos = nuevos; guardar(g.salida, g); }
  avisar(); if (g.ultimo) alMover?.(primera);
}
// En el celular llega por aquí, también con la pantalla apagada.
if (Platform.OS !== 'web') TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TAREA, async ({ data }) => { for (const l of data?.locations ?? []) if (actual) llego(actual, l.coords); });

function parar() {
  const g = actual;
  actual = undefined;
  g?.reloj?.remove();
  if (g && Platform.OS !== 'web') Location.stopLocationUpdatesAsync(TAREA).catch(() => {});
  avisar();
}

let titulo = 'Compartiendo por dónde vas';
const seguimiento = () => Location.startLocationUpdatesAsync(TAREA, { ...OPCIONES, foregroundService: { notificationTitle: titulo, notificationBody: 'Quienes esperan ven por dónde vas. Para solo al terminar.', killServiceOnDestroy: true } });
/** Lo que dice el aviso fijo mientras comparte: en qué parada va. */
export function contar(t: string) {
  if (t === titulo) return;
  titulo = t;
  if (actual && Platform.OS !== 'web') seguimiento().catch(() => {});
}

async function empezar(g: Viaje) {
  if (actual) parar();
  actual = g; guardar(g.salida, g); avisar();
  try {
    if (Platform.OS === 'web') {
      const reloj = await Location.watchPositionAsync(OPCIONES, (l) => llego(g, l.coords), () => {});
      // Pudieron dejar de compartir mientras arrancaba.
      if (actual === g) g.reloj = reloj; else reloj.remove();
    } else {
      // Con el aviso fijo sigue aunque se apague la pantalla. Si cierran la app, para.
      await seguimiento();
      if (!actual) await Location.stopLocationUpdatesAsync(TAREA).catch(() => {});
    }
  } catch { if (actual === g) parar(); }
}

/** Devuelve false si no dieron permiso. */
export async function compartir(salida: string) {
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return false;
    await empezar({ salida, puntos: [] });
    return actual?.salida === salida;
  } catch { return false; }
}

/** Si la app se cerró en medio del viaje, sigue. No pide permiso de nuevo. */
export async function seguir(salida: string) {
  try {
    await cola;
    const antes = await Storage.getItem(clave(salida));
    if (!antes || actual?.salida === salida || !(await Location.getForegroundPermissionsAsync()).granted) return;
    await empezar({ salida, ...JSON.parse(antes) });
  } catch { /* compartir es opcional: el viaje sigue igual */ }
}

export function dejar(salida: string) {
  if (actual?.salida === salida) parar();
  guardar(salida);
}

/** Cierra el camino, borra los puntos del celular y lo devuelve listo para mandar, si sirve. Se sigue compartiendo por dónde va. */
export function terminar(salida: string) {
  if (actual?.salida !== salida || actual.listo) return;
  const { puntos } = actual;
  actual.listo = true; actual.puntos = []; guardar(salida, actual); avisar();
  // Quien graba desde Buga: sin quitar ese arranque, `recortar` creería que ya llegó y botaría todo.
  const i = puntos.findIndex((q) => distancia(q, BUGA) > 1.5);
  if (i < 0) return;
  try { const p = recortar(puntos.slice(i)); return p.length >= 2 ? codificar(p) : undefined; } catch { return; }
}

/** De qué salida se está compartiendo. */
export const compartiendo = () => actual?.salida;
/** Lo último que se sabe, para mandarlo al servidor. */
export const porDonde = () => (actual?.ultimo ? { salida: actual.salida, ...actual.ultimo } : undefined);
export const cuandoSeMueva = (f?: (primera: boolean) => void) => { alMover = f; };

const oir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
/** Dónde va en esta salida: `undefined` si no está compartiendo, `null` si todavía no hay señal de GPS. */
export function usePorDonde(salida: string) {
  const leer = () => (actual?.salida === salida ? actual.ultimo ?? null : undefined);
  return useSyncExternalStore(oir, leer, leer);
}
