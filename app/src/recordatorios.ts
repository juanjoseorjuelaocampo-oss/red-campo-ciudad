// Qué recordarle a cada quien y cuándo. Lo programa el propio celular, así que llega sin internet y no cuesta.
import type { Viene } from './red.ts';
import { corte, elDiaDe, estaCerrada, fincasDe, hoy, noVa, pedidosDe, salidasAbiertas, type Estado } from './reglas.ts';

export type Recordatorio = { ts: number; texto: string };
const HORA = 3600000, MINUTO = 60000;

export function recordatorios(e: Estado, mias: string[], ahora: number): Recordatorio[] {
  const r = new Map<string, Recordatorio>(), yo = new Set(mias);
  const poner = (ts: number, texto: string) => { if (ts > ahora) r.set(`${ts} ${texto}`, { ts, texto }); };
  const vende = Object.values(e.ofertas).some((o) => yo.has(o.finca) && o.cantidad > 0 && !o.parada), abiertas = salidasAbiertas(e, ahora);
  for (const dia of new Set([...Object.keys(e.salidas), ...abiertas])) {
    if (noVa(e, dia, ahora)) continue;
    // Unos minutos después del cierre, para que ya haya respuesta cuando abra la app.
    const cierre = corte(dia) + 5 * MINUTO, manana = Date.parse(`${dia}T00:00:00-05:00`), pedidos = pedidosDe(e, dia).filter((p) => p.estado === 'pedido'), cuando = elDiaDe(dia);
    if (pedidos.some((p) => yo.has(p.comprador))) { poner(cierre, `Mira si sale tu pedido del ${cuando}.`); poner(manana + 7 * HORA, 'Hoy llega tu pedido. Ten a la mano el código.'); }
    // Aunque no haya llegado ningún pedido a este celular: puede llevar días sin señal.
    if (vende && !estaCerrada(e, dia, ahora)) poner(cierre, `Mira si vendiste algo para el ${cuando}.`);
    if (fincasDe(e, dia).some((f) => yo.has(f) && !e.salidas[dia]?.recogidas.includes(f))) poner(manana - 8 * HORA, 'Mañana pasan por lo que vendiste. Mira qué alistar.');
    const t = e.salidas[dia]?.transportador;
    if (t && yo.has(t)) { poner(cierre, `Mira si sale tu viaje del ${cuando}.`); if (pedidos.length) poner(manana + 5 * HORA, 'Hoy bajas. Mira dónde recoger.'); }
  }
  return [...r.values()].sort((a, b) => a.ts - b.ts).slice(0, 20);
}

/** Desde ayer: un viaje puede terminar pasada la medianoche. Días de viaje en los que esta persona espera algo: solo en esos vale la pena preguntar por dónde viene. */
export const diasQueEspero = (e: Estado, mias: string[], ahora: number) => Object.keys(e.salidas).filter((d) => d >= hoy(ahora - 24 * HORA) && (pedidosDe(e, d).some((p) => p.estado === 'pedido' && mias.includes(p.comprador)) || fincasDe(e, d).some((f) => mias.includes(f) && !e.salidas[d].recogidas.includes(f))));

const PASOS = ['viene', 'cerca', 'camino', 'sigue'];
/** Solo hacia adelante: en una loma el carro se acerca y se aleja, y no hay que avisar dos veces. */
export const esNuevo = (paso: string, avisado: string | null) => PASOS.indexOf(paso) > PASOS.indexOf(avisado ?? '');
/** Qué avisar de un viaje que viene. `paso`: se avisa una sola vez por cada uno. Al promotor no: no espera nada. */
export function avisoDeViaje(v: Viene): { paso: string; texto: string } | undefined {
  if (v.km !== undefined) return v.km <= 5 ? { paso: 'cerca', texto: 'Ya casi llegan por lo que vendiste.' } : { paso: 'viene', texto: `Ya vienen por lo que vendiste. Van a ${v.km} km.` };
  if (v.faltan !== undefined) return v.faltan <= 1 ? { paso: 'sigue', texto: 'Tu pedido es el que sigue. Ten a la mano el código.' } : { paso: 'camino', texto: `Tu pedido ya va en camino. Quedan ${v.faltan} entregas, contando la tuya.` };
}
