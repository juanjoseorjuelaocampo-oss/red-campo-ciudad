// Qué recordarle a cada quien y cuándo. Lo programa el propio celular, así que llega sin internet y no cuesta.
import { corte, elDiaDe, estaCerrada, fincasDe, noVa, pedidosDe, salidasAbiertas, type Estado } from './reglas.ts';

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
