import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { Ida, Vuelta } from './paquete.ts';
import type { Hecho, Lugar } from './reglas.ts';

/** Vacío: la app funciona sola en este celular, sin compartir. */
export const SERVIDOR = (process.env.EXPO_PUBLIC_SERVIDOR ?? '').replace(/\/$/, '');
let raiz = SERVIDOR;
/** Todo lo que se pide va a la comunidad de este celular. Sin comunidad es la red del piloto, la de la versión 1.0.0. */
export const usarComunidad = (id?: string) => { raiz = id ? `${SERVIDOR}/c/${id}` : SERVIDOR; };
export const rutaFoto = (id: string) => `${raiz}/foto/${id}`;
export type Comunidad = { id: string; nombre: string };

// La llave prueba que la cuenta es de este celular. En Android queda cifrada; el navegador es solo para pruebas.
export const guardarLlave = async (id: string, llave: string) => { if (Platform.OS === 'web') localStorage.setItem(id, llave); else await SecureStore.setItemAsync(id, llave); };
export const leerLlave = async (id: string) => (Platform.OS === 'web' ? localStorage.getItem(id) : SecureStore.getItemAsync(id));
export const borrarLlave = async (id: string) => { if (Platform.OS === 'web') localStorage.removeItem(id); else await SecureStore.deleteItemAsync(id); };

export type Cuenta = { id: string; llave: string; google?: string };
/** `n`: hora del servidor. Con ella se sabe si una respuesta llegó tarde. */
export type Respuesta = { version: string; n?: number; hechos?: Hecho[]; rechazados: { id: string; motivo: string }[]; fuera?: string[]; borradas?: string[]; viene?: Record<string, Viene> };
/** Por dónde viene un viaje que esta persona espera. `faltan`: entregas que le quedan, contando esta. */
export type Viene = { ts: number; lugar?: Lugar; km?: number; faltan?: number };
/** El servidor contestó que no. Es distinto de no tener señal. */
export class NoAceptado extends Error {}

async function llamar(ruta: string, opciones: RequestInit, base = raiz) {
  const corta = new AbortController(), reloj = setTimeout(() => corta.abort(), 20000);
  try {
    const r = await fetch(base + ruta, { ...opciones, signal: corta.signal });
    const x = await r.json();
    if (r.status >= 400 && r.status < 500) throw new NoAceptado(x.error);
    if (!r.ok) throw new Error(x.error);
    return x;
  } finally { clearTimeout(reloj); }
}
export const sincronizar = (personas: Cuenta[], hechos: Pick<Hecho, 'id' | 'autor' | 'datos'>[], version?: string, voy?: Lugar & { salida: string }, ruta = '/sync'): Promise<Respuesta> =>
  llamar(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ personas, hechos, version, voy }) });
/** Las comunidades que hay. No se manda dónde está nadie: la distancia la calcula el celular. */
export const verComunidades = (): Promise<(Comunidad & Lugar & { personas: number })[]> => llamar('/comunidades', {}, SERVIDOR);
const deCuenta = (c: Cuenta) => ({ 'x-persona': c.id, 'x-llave': c.llave });
/** Lo que contesta el servidor a cada ida: su vuelta, que no la pudo abrir, o que ya la tienes. */
export type Devuelta = Vuelta | { persona: string; no: true } | { persona: string; igual: true };
export const mandarSobres = (idas: (Ida & { tiene?: string })[], c: Cuenta): Promise<{ vueltas: Devuelta[] }> =>
  llamar('/sobres', { method: 'POST', headers: { 'content-type': 'application/json', ...deCuenta(c) }, body: JSON.stringify({ idas }) });
export const pedirCodigo = (persona: string, c: Cuenta): Promise<{ codigo: string }> => llamar('/codigo', { method: 'POST', headers: deCuenta(c), body: JSON.stringify({ persona }) });
export const recuperarCuenta = (codigo: string, llave: string): Promise<{ id: string }> => llamar('/recuperar', { method: 'POST', body: JSON.stringify({ codigo, llave }) });
/** `nuevo`: con ese Google todavía no hay cuenta. */
export const entrarGoogle = (permiso: string, llave: string): Promise<{ id: string } | { nuevo: true }> => llamar('/google', { method: 'POST', body: JSON.stringify({ permiso, llave }) });
export const subirFoto = (id: string, jpg: ArrayBuffer, c: Cuenta) =>
  llamar(`/foto/${id}`, { method: 'PUT', headers: { 'content-type': 'image/jpeg', ...deCuenta(c) }, body: jpg });
