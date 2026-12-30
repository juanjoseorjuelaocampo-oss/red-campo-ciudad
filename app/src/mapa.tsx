import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useRotationGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { BUGA, descodificar, distancia } from './caminos.ts';
import datos from './caminos.json';
import { Icono, type Dibujo } from './icono.tsx';
import nombres from './nombres.json';
import type { Lugar } from './reglas.ts';
import { C, T } from './ui.tsx';

/** `nombre`: letrero debajo. `voz`: para el lector de pantalla, si no lleva letrero. `alTocar`: el punto también es un botón. `movil`: se mueve solo, así que el mapa no se vuelve a acomodar por él. */
export type Punto = { lugar: Lugar; texto?: string; icono?: Dibujo; nombre?: string; voz?: string; color?: string; movil?: boolean; alTocar?: () => void };
export const CIUDAD: Punto = { lugar: BUGA, texto: 'B', nombre: 'Buga', color: C.tinta };
/** Más lejos que esto el mapa no trae vías: no hay nada que mostrar. */
export const enZona = (p: Lugar) => distancia(p, BUGA) < 60;

// Plano: `x` hacia el oriente y `y` hacia el sur, en grados. `k`: cuántos puntos de pantalla mide un grado. `g`: cuánto está girado, en radianes.
const PLANO = Math.cos((BUGA.lat * Math.PI) / 180), LEJOS = 700, CERCA = 90000, BOTONES = 56;
const aX = (p: Lugar) => p.lon * PLANO, aY = (p: Lugar) => -p.lat;
type Vista = { x: number; y: number; k: number; g: number };
type Viva = { x: SharedValue<number>; y: SharedValue<number>; k: SharedValue<number>; g: SharedValue<number> };
const girar = (x: number, y: number, g: number) => { 'worklet'; const c = Math.cos(g), s = Math.sin(g); return { x: x * c - y * s, y: x * s + y * c }; };
type Linea = { p: [number, number][]; caja: [number, number, number, number] };

const lineaDe = (l: Lugar[]): Linea => {
  const p = l.map((q): [number, number] => [aX(q), aY(q)]), caja: Linea['caja'] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of p) { caja[0] = Math.min(caja[0], x); caja[1] = Math.min(caja[1], y); caja[2] = Math.max(caja[2], x); caja[3] = Math.max(caja[3], y); }
  return { p, caja };
};
let fondo: { vias: Linea[]; grandes: Linea[]; rios: Linea[] } | undefined;
const elFondo = () => (fondo ??= { vias: datos.t.map((t) => lineaDe(descodificar(t))), grandes: nombres.v.map((t) => lineaDe(descodificar(t))), rios: nombres.r.map((t) => lineaDe(descodificar(t))) });

/** Un cuadrado más grande que la pantalla, `m` a cada lado del centro: así al arrastrar o girar no se ven los bordes antes de volver a dibujar. */
function trazar(lineas: Linea[], v: Vista, m: number) {
  const x0 = v.x - m / v.k, x1 = v.x + m / v.k, y0 = v.y - m / v.k, y1 = v.y + m / v.k;
  let d = '';
  for (const { p, caja } of lineas) {
    if (caja[2] < x0 || caja[0] > x1 || caja[3] < y0 || caja[1] > y1 || Math.max(caja[2] - caja[0], caja[3] - caja[1]) * v.k < 2) continue;
    let ax = NaN, ay = NaN;
    p.forEach(([x, y], i) => {
      const px = Math.round((x - x0) * v.k * 2) / 2, py = Math.round((y - y0) * v.k * 2) / 2;
      if (i && i < p.length - 1 && Math.abs(px - ax) + Math.abs(py - ay) < 2) return;
      d += `${i ? 'L' : 'M'}${px} ${py}`; ax = px; ay = py;
    });
  }
  return d;
}

/** Algo clavado en un lugar del mapa: se mueve con él pero no cambia de tamaño. */
function Clavado({ lugar, v, children, toca }: { lugar: Lugar; v: Viva; children: ReactNode; toca?: boolean }) {
  const x = aX(lugar), y = aY(lugar);
  const estilo = useAnimatedStyle(() => { const p = girar((x - v.x.value) * v.k.value, (y - v.y.value) * v.k.value, v.g.value); return { transform: [{ translateX: p.x }, { translateY: p.y }] }; }, [x, y]);
  return <Animated.View pointerEvents={toca ? 'box-none' : 'none'} style={[s.clavado, estilo]}>{children}</Animated.View>;
}

function Marca({ p }: { p: Punto }) {
  const color = p.color ?? C.azul, c = color === C.amarillo ? C.tinta : C.blanco, t = p.icono ? 40 : p.texto ? 30 : 20;
  const bola = <View style={[s.bola, { width: t, height: t, borderRadius: t / 2, backgroundColor: color }]}>
    {p.icono ? <Icono n={p.icono} t={22} c={c} /> : p.texto ? <T t={14} p={800} c={c}>{p.texto}</T> : null}</View>;
  return <>
    {p.alTocar ? <Pressable accessibilityRole="button" accessibilityLabel={p.voz ?? p.nombre ?? p.texto} onPress={p.alTocar} style={s.toque}>{bola}</Pressable> : bola}
    {p.nombre ? <View pointerEvents="none" style={[s.letrero, { top: 150 + t / 2 + 3 }]}><T t={13} p={700} numberOfLines={1} style={s.letra}>{p.nombre}</T></View> : null}
  </>;
}

const Redondo = ({ n, a, onPress }: { n: Dibujo; a: string; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityLabel={a} onPress={onPress} style={s.redondo}><Icono n={n} c={C.tinta} /></Pressable>;

/**
 * El mapa de la zona, dibujado con las vías que ya trae la app: funciona sin internet. Ocupa todo el espacio que le den.
 * `abajo`: lo que le tapa el panel. `onPunto`: al tocar el mapa se escoge ese lugar.
 */
export function Mapa({ puntos, linea = [], caminos = [], leyenda, abajo = 0, arriba = 0, onPunto }: { puntos: Punto[]; linea?: Lugar[]; caminos?: string[]; leyenda: string; abajo?: number; arriba?: number; onPunto?: (l: Lugar) => void }) {
  const [{ ancho, alto }, setTamano] = useState({ ancho: 0, alto: 0 }), [base, setBase] = useState<Vista>();
  const x = useSharedValue(aX(BUGA)), y = useSharedValue(aY(BUGA)), k = useSharedValue(LEJOS), g = useSharedValue(0), v = useMemo(() => ({ x, y, k, g }), [x, y, k, g]);
  const m = Math.round(Math.max(ancho, alto) * 0.75);
  const quieto = useRef(true);

  /** Todo lo que importa, a la vista y con el norte arriba. */
  const acomodar = useCallback((todo: Lugar[], suave: boolean) => {
    if (!ancho || !alto || !todo.length) return;
    const xs = todo.map(aX), ys = todo.map(aY), min = (n: number[]) => n.reduce((a, b) => Math.min(a, b)), max = (n: number[]) => n.reduce((a, b) => Math.max(a, b));
    const libre = Math.max(80, alto - abajo - arriba - 90);
    // Un solo punto no tiene tamaño: se muestra al menos un kilómetro y medio, o toda la zona si falta escoger el lugar.
    const poco = onPunto && todo.length === 1 ? 0.25 : 0.014;
    const nk = Math.min((ancho - 90 - BOTONES) / Math.max(poco, max(xs) - min(xs)), libre / Math.max(poco, max(ys) - min(ys)));
    const n = { x: (min(xs) + max(xs)) / 2 + BOTONES / 2 / nk, y: (min(ys) + max(ys)) / 2 + (abajo - arriba) / 2 / nk, k: nk, g: 0 };
    if (suave) { x.value = withTiming(n.x); y.value = withTiming(n.y); k.value = withTiming(n.k); g.value = withTiming(0); } else { x.value = n.x; y.value = n.y; k.value = n.k; g.value = 0; }
    setBase(n);
  }, [ancho, alto, abajo, arriba, x, y, k, g, !onPunto]);
  const todo = () => [...puntos.map((p) => p.lugar), ...linea];
  const clave = JSON.stringify([puntos.filter((p) => !p.movil).map((p) => p.lugar), puntos.length]);
  // Si la persona ya movió el mapa, no se le quita de donde lo dejó, salvo que cambie lo que se muestra.
  const antes = useRef('');
  useEffect(() => { if (antes.current !== clave) { quieto.current = antes.current === '' || !onPunto; } if (quieto.current) acomodar(todo(), antes.current !== '' && antes.current !== clave); if (ancho) antes.current = clave; }, [clave, acomodar]);

  const soltar = (nx: number, ny: number, nk: number, ng: number) => { quieto.current = false; setBase({ x: nx, y: ny, k: nk, g: ng }); };
  /** Acerca y gira sin que se mueva lo que está en ese punto de la pantalla, contado desde el centro. */
  const pivote = (dx: number, dy: number, nk: number, ng: number) => {
    'worklet';
    const a = girar(dx, dy, -g.value), b = girar(dx, dy, -ng);
    return { x: x.value + a.x / k.value - b.x / nk, y: y.value + a.y / k.value - b.y / nk };
  };
  /** Desde los botones: alrededor del centro de lo que se ve. */
  const llevar = (nk: number, ng: number) => {
    const n = pivote(0, (arriba - abajo) / 2, nk, ng);
    soltar(n.x, n.y, nk, ng); x.value = withTiming(n.x); y.value = withTiming(n.y); k.value = withTiming(nk); g.value = withTiming(ng);
  };
  const acercar = (veces: number) => llevar(Math.min(CERCA, Math.max(LEJOS, k.value * veces)), g.value);
  // Un pellizco o un giro rápido no es un toque: no puede mover el punto.
  const dedos = useSharedValue(1);
  const corre = usePanGesture({
    minDistance: 6, averageTouches: true,
    onBegin: () => { 'worklet'; dedos.value = 1; },
    onUpdate: (e) => { 'worklet'; const d = girar(e.changeX, e.changeY, -g.value); x.value -= d.x / k.value; y.value -= d.y / k.value; },
    onDeactivate: (e) => {
      'worklet';
      // Sigue un poquito con el impulso, como los demás mapas. Sin salirse de la zona.
      const d = girar(e.velocityX * 0.12, e.velocityY * 0.12, -g.value);
      const nx = Math.max(-76.6, Math.min(-75.7, x.value - d.x / k.value)), ny = Math.max(-4.3, Math.min(-3.5, y.value - d.y / k.value));
      x.value = withTiming(nx, { duration: 250 }); y.value = withTiming(ny, { duration: 250 });
      scheduleOnRN(soltar, nx, ny, k.value, g.value);
    },
  });
  const pellizca = usePinchGesture({
    onActivate: () => { 'worklet'; dedos.value = 2; },
    onUpdate: (e) => {
      'worklet';
      const nk = Math.min(CERCA, Math.max(LEJOS, k.value * e.scaleChange)), n = pivote(e.focalX - ancho / 2, e.focalY - alto / 2, nk, g.value);
      x.value = n.x; y.value = n.y; k.value = nk;
    },
    onDeactivate: () => { 'worklet'; scheduleOnRN(soltar, x.value, y.value, k.value, g.value); },
  });
  const gira = useSharedValue(false);
  const rota = useRotationGesture({
    onBegin: () => { 'worklet'; gira.value = false; },
    onActivate: () => { 'worklet'; dedos.value = 2; },
    onUpdate: (e) => {
      'worklet';
      // Al acercar, los dedos siempre giran un poco: solo cuenta desde unos 10 grados.
      if (!gira.value) { gira.value = Math.abs(e.rotation) > 0.17; return; }
      const ng = g.value + e.rotationChange, n = pivote(e.anchorX - ancho / 2, e.anchorY - alto / 2, k.value, ng);
      x.value = n.x; y.value = n.y; g.value = ng;
    },
    onDeactivate: () => {
      'worklet';
      if (!gira.value) return;
      // Entre -180 y 180 grados. Si quedó casi derecho, se endereza.
      const r = Math.atan2(Math.sin(g.value), Math.cos(g.value)), ng = Math.abs(r) < 0.12 ? 0 : r;
      g.value = ng;
      scheduleOnRN(soltar, x.value, y.value, k.value, ng);
    },
  });
  const escoger = (px: number, py: number) => { const d = girar(px - ancho / 2, py - alto / 2, -g.value); onPunto?.({ lon: (x.value + d.x / k.value) / PLANO, lat: -(y.value + d.y / k.value) }); };
  const toca = useTapGesture({
    enabled: !!onPunto, maxDistance: 12,
    onTouchesDown: (e) => { 'worklet'; dedos.value = Math.max(dedos.value, e.numberOfTouches); },
    onActivate: (e) => { 'worklet'; if (dedos.value < 2) scheduleOnRN(escoger, e.x, e.y); },
  });
  const gestos = useSimultaneousGestures(corre, pellizca, rota, toca);

  const dibujo = useMemo(() => {
    if (!base || !ancho) return;
    const f = elFondo(), t = (l: Linea[]) => trazar(l, base, m);
    return { vias: t(caminos.length ? [...f.vias, ...caminos.map((c) => lineaDe(descodificar(c)))] : f.vias), grandes: t(f.grandes), rios: t(f.rios) };
  }, [base, ancho, alto, caminos.length]);
  const recorrido = useMemo(() => (base && ancho && linea.length > 1 ? trazar([lineaDe(linea)], base, m) : ''), [base, ancho, alto, linea]);
  // Primero los pueblos; un nombre que se monte sobre otro no sale.
  const letreros = useMemo(() => {
    if (!base || !ancho) return [];
    const en = (l: Lugar) => girar((aX(l) - base.x) * base.k, (aY(l) - base.y) * base.k, base.g);
    const puestos: number[][] = puntos.filter((p) => !p.movil).map((p) => { const q = en(p.lugar); return [q.x - 24, q.y - 24, 48, p.nombre ? 64 : 48]; }), nivel = base.k > 14000 ? 3 : base.k > 4500 ? 2 : base.k > 2200 ? 1 : 0;
    return (nombres.n as [string, number, number, number][]).flatMap(([n, lat, lon, de]) => {
      const lugar = { lat, lon }, { x: px, y: py } = en(lugar), w = n.length * (de ? 7 : 9) + 12, caja = [px - w / 2, py - 11, w, 22];
      if (de > nivel || Math.abs(px) > m || Math.abs(py) > m || puestos.some((o) => caja[0] < o[0] + o[2] && o[0] < caja[0] + w && caja[1] < o[1] + o[3] && o[1] < caja[1] + 22)) return [];
      puestos.push(caja);
      return [{ n, lugar, de }];
    });
  }, [base, ancho, alto, clave]);

  const mueve = useAnimatedStyle(() => { if (!base) return {}; const p = girar((base.x - x.value) * k.value, (base.y - y.value) * k.value, g.value); return { transform: [{ translateX: p.x }, { translateY: p.y }, { rotate: `${g.value}rad` }, { scale: k.value / base.k }] }; }, [base]);
  const aguja = useAnimatedStyle(() => ({ transform: [{ rotate: `${g.value}rad` }] }));
  return <View style={{ flex: 1, overflow: 'hidden', backgroundColor: C.suelo }} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setTamano({ ancho: Math.round(width), alto: Math.round(height) }); }}>
    <GestureDetector gesture={gestos}>
      <View accessible accessibilityRole="image" accessibilityLabel={leyenda} style={StyleSheet.absoluteFill}>
        {dibujo ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: ancho / 2 - m, top: alto / 2 - m, width: m * 2, height: m * 2 }, mueve]}>
          <Svg width={m * 2} height={m * 2}>
            <Path d={dibujo.rios} stroke={C.agua} strokeWidth={3} fill="none" />
            <Path d={dibujo.vias} stroke={C.via} strokeWidth={1.5} fill="none" />
            <Path d={dibujo.grandes} stroke={C.via} strokeWidth={5} strokeLinejoin="round" fill="none" />
            {recorrido ? <><Path d={recorrido} stroke={C.blanco} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" fill="none" /><Path d={recorrido} stroke={C.azul} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" fill="none" /></> : null}
          </Svg></Animated.View> : null}
      </View>
    </GestureDetector>
    {letreros.map(({ n, lugar, de }) => <Clavado key={`${n}${lugar.lat}`} lugar={lugar} v={v}><View aria-hidden importantForAccessibility="no-hide-descendants" style={s.letrero}><T t={de ? 12 : 15} p={de ? 500 : 700} c={de ? C.gris : C.tinta} numberOfLines={1} style={s.letra}>{n}</T></View></Clavado>)}
    {base ? puntos.map((p, i) => <Clavado key={i} lugar={p.lugar} v={v} toca={!!p.alTocar}><Marca p={p} /></Clavado>) : null}
    <View style={[s.botones, { bottom: abajo + 40 }]}>
      {base?.g ? <Pressable accessibilityRole="button" accessibilityLabel="Poner el norte arriba" onPress={() => llevar(k.value, 0)} style={s.redondo}>
        <Animated.View style={[{ alignItems: 'center' }, aguja]}><Svg width={12} height={10}><Path d="M6 0L12 10H0Z" fill={C.azul} /></Svg><T t={14} p={800}>N</T></Animated.View></Pressable> : null}
      <Redondo n="mas" a="Acercar el mapa" onPress={() => acercar(1.8)} /><Redondo n="menos" a="Alejar el mapa" onPress={() => acercar(1 / 1.8)} />
      <Redondo n="ver" a="Ver todo el recorrido" onPress={() => { quieto.current = true; acomodar(todo(), true); }} />
    </View>
    <View pointerEvents="none" style={{ position: 'absolute', left: 12, bottom: abajo + 36 }}><T t={11} c={C.gris}>© OpenStreetMap</T></View>
  </View>;
}

const s = StyleSheet.create({
  // De 300 de ancho y centrado en su lugar: así un nombre largo no se corre.
  clavado: { position: 'absolute', left: '50%', top: '50%', width: 300, height: 300, marginLeft: -150, marginTop: -150, alignItems: 'center', justifyContent: 'center' },
  bola: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: C.blanco, elevation: 3 },
  toque: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  letrero: { position: 'absolute', maxWidth: 200 },
  letra: { textShadowColor: C.suelo, textShadowRadius: 4, textShadowOffset: { width: 0, height: 0 } },
  botones: { position: 'absolute', right: 12, gap: 8 },
  redondo: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.blanco, alignItems: 'center', justifyContent: 'center', elevation: 4, boxShadow: '0 2px 8px rgba(15,27,61,0.18)' },
});
