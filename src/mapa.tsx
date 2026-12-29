import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Text } from 'react-native-svg';
import { BUGA, descodificar, distancia } from './caminos.ts';
import datos from './caminos.json';
import type { Lugar } from './reglas.ts';
import { C, T } from './ui.tsx';

export type Punto = { lugar: Lugar; texto?: string; color?: string };
let vias: Lugar[][] | undefined;
const ALTO = 230, MARGEN = 30;

/** El mapa de la zona, dibujado con las vías que ya trae la app: funciona sin internet. */
export function Mapa({ puntos, linea = [], caminos = [], leyenda }: { puntos: Punto[]; linea?: Lugar[]; caminos?: string[]; leyenda: string }) {
  const [ancho, setAncho] = useState(0);
  const clave = JSON.stringify([puntos.map((p) => p.lugar), linea.length, linea[0], caminos.length]);
  const dibujo = useMemo(() => {
    const todos = [...puntos.map((p) => p.lugar), ...linea];
    if (!ancho || !todos.length) return;
    const lats = todos.map((p) => p.lat), lons = todos.map((p) => p.lon), min = (x: number[]) => x.reduce((a, b) => Math.min(a, b)), max = (x: number[]) => x.reduce((a, b) => Math.max(a, b));
    const medio = { lat: (min(lats) + max(lats)) / 2, lon: (min(lons) + max(lons)) / 2 }, plano = Math.cos((medio.lat * Math.PI) / 180);
    // Un solo punto no tiene tamaño: se muestra al menos un kilómetro y medio alrededor.
    const escala = Math.min((ancho - 2 * MARGEN) / Math.max(0.028, (max(lons) - min(lons)) * plano), (ALTO - 2 * MARGEN) / Math.max(0.028, max(lats) - min(lats)));
    const xy = (p: Lugar): [number, number] => [Math.round((p.lon - medio.lon) * plano * escala + ancho / 2), Math.round((medio.lat - p.lat) * escala + ALTO / 2)];
    const trazar = (l: Lugar[]) => {
      const q = l.map(xy).filter(([x, y], i, a) => !i || x !== a[i - 1][0] || y !== a[i - 1][1]);
      return q.length > 1 && q.some(([x, y]) => x >= 0 && x <= ancho && y >= 0 && y <= ALTO) ? `M${q.map((p) => p.join(' ')).join('L')}` : '';
    };
    vias ??= datos.t.map(descodificar);
    return { xy, vias: [...vias, ...caminos.map(descodificar)].map(trazar).join(''), linea: trazar(linea) };
  }, [clave, ancho]);
  return <View style={{ gap: 4 }}>
    <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} accessible accessibilityRole="image" accessibilityLabel={leyenda} style={{ height: ALTO, borderRadius: 18, overflow: 'hidden', backgroundColor: C.claro }}>
      {dibujo ? <Svg width={ancho} height={ALTO}>
        <Path d={dibujo.vias} stroke="#C3C8BC" strokeWidth={1.5} fill="none" />
        {dibujo.linea ? <Path d={dibujo.linea} stroke={C.azul} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" fill="none" /> : null}
        {puntos.map((p, i) => { const [x, y] = dibujo.xy(p.lugar), color = p.color ?? C.azul; return <G key={i}>
          <Circle cx={x} cy={y} r={p.texto ? 14 : 9} fill={color} stroke={C.blanco} strokeWidth={3} />
          {p.texto ? <Text x={x} y={y + 5} fontSize={14} fontFamily="Archivo_700Bold" textAnchor="middle" fill={color === C.amarillo ? C.tinta : C.blanco}>{p.texto}</Text> : null}</G>; })}
      </Svg> : null}
    </View>
    <T t={13} c={C.gris}>Mapa: © OpenStreetMap</T>
  </View>;
}

export const CIUDAD: Punto = { lugar: BUGA, texto: 'B', color: C.tinta };
/** Más lejos que esto el mapa no trae vías: no hay nada que mostrar. */
export const enZona = (p: Lugar) => distancia(p, BUGA) < 60;
