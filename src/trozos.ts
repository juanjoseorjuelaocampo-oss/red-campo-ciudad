// Android no deja mandar de un celular a otro mensajes de más de 32 KB: el texto va en trozos «i/n:texto».
import { MAX_PAQUETE } from './paquete.ts';

// Una letra pesa hasta 3 bytes: 8.000 caben de sobra.
export const TROZO = 8000;
const MAX_TROZOS = Math.ceil(MAX_PAQUETE / (TROZO - 1));
const MALO = 'Lo que llegó está incompleto o no es de la app.';

export function partir(texto: string): string[] {
  if (texto.length > MAX_PAQUETE) throw new Error('Es demasiado para pasarlo.');
  const t: string[] = [];
  for (let i = 0, f = 0; i < texto.length; i = f) {
    f = i + TROZO;
    const c = texto.charCodeAt(f - 1);
    if (c >= 0xd800 && c < 0xdc00) f--; // no partir un emoji por la mitad
    t.push(texto.slice(i, f));
  }
  return t.map((x, i) => `${i}/${t.length}:${x}`);
}

/** Recibe los trozos en cualquier orden y devuelve el texto completo una sola vez. Lo que llega de afuera no es de fiar. */
export function armador() {
  const partes: string[] = [];
  let total = 0, van = 0, largo = 0;
  return (mensaje: string): string | undefined => {
    const m = /^(\d{1,4})\/(\d{1,4}):/.exec(mensaje);
    if (!m) throw new Error(MALO);
    const i = Number(m[1]), n = Number(m[2]), x = mensaje.slice(m[0].length);
    if (n < 1 || n > MAX_TROZOS || i >= n || (total && n !== total) || !x || x.length > TROZO) throw new Error(MALO);
    total = n;
    if (partes[i] !== undefined) return;
    partes[i] = x; van++; largo += x.length;
    if (largo > MAX_PAQUETE) throw new Error(MALO);
    if (van === total) return partes.join('');
  };
}
