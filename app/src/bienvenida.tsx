import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { T } from './ui.tsx';

// Los colores del ícono, fijos: la escena es la misma de día y de noche.
const AZUL = '#1746C9', HONDO = '#0F1B3D', SOL = '#FFC629', BLANCO = '#fff', SOMBRA = '#DCE5FA', VERDE = '#2F8F5B', HOJA = '#1F6E45', TEJA = '#D9653B', LADRILLO = '#E39A93', CORNISA = '#C97A74', PLATA = '#EEF1FA', PIEDRA = '#F6DFA0';

/** La escena mide 1000 × 2200. La montaña es la del ícono, 1,35 veces más grande. */
const ALTO = 2200, DURA = 9500, NITIDO = 1.6, CARRO = 170;
/** Por el centro del camino: x, y, ancho. Hasta y = 1300 es el del ícono; de ahí sigue hasta la plaza. */
const CAMINO = [[375, 922, 12], [439, 1030, 30], [413, 1111, 42], [399, 1199, 60], [470, 1300, 88], [640, 1378, 100], [738, 1475, 112], [712, 1590, 128], [612, 1700, 148], [566, 1820, 172], [580, 1960, 200], [600, 2230, 250]];
const SALE = 0.9, LLEGA = 9.75;

/** Curva suave que pasa por los puntos (Catmull-Rom). */
function en(u: number) {
  const i = Math.min(Math.floor(u), CAMINO.length - 2), f = u - i, p = (k: number) => CAMINO[Math.max(0, Math.min(CAMINO.length - 1, k))];
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
}
const tramo = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => en(a + ((b - a) * i) / n));
const VIA = (() => {
  const c = tramo(0, CAMINO.length - 1, 110), lado = (s: number) => c.map(([x, y, w], i) => {
    const [ax, ay] = c[Math.max(0, i - 1)], [bx, by] = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(bx - ax, by - ay);
    return `${(x + (s * (by - ay) * w) / 2 / l).toFixed(1)} ${(y - (s * (bx - ax) * w) / 2 / l).toFixed(1)}`;
  });
  return `M${lado(1).join('L')}L${lado(-1).reverse().join('L')}Z`;
})();
/** Rayas del centro, solo donde la vía ya es de ciudad. */
const RAYAS = Array.from({ length: 13 }, (_, i) => { const u = 5 + i * 0.5, [a, b] = [en(u), en(u + 0.2)]; return { d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, w: a[2] * 0.06 }; });
const PASOS = 90, IDA = tramo(SALE, LLEGA, PASOS), I = IDA.map((_, i) => i / PASOS), X = IDA.map((p) => p[0]), Y = IDA.map((p) => p[1]), W = IDA.map((p) => Math.max(58, p[2] * 0.82) / CARRO);

const arco = (x: number, y: number, w: number, h: number) => `M${x - w / 2} ${y}V${y - h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}Z`;

/** Basílica del Señor de los Milagros, de frente. El 0 queda en el centro, abajo. */
const Basilica = () => (
  <G>
    <Path d="M-168 0V-118H168V0Z" fill={CORNISA} />
    <Path d="M-150 0V-152H150V0Z" fill={LADRILLO} />
    <Path d="M-62 -150L0 -182L62 -150Z" fill={LADRILLO} stroke={PLATA} strokeWidth={4} strokeLinejoin="round" />
    <Path d="M-7 -180V-198L0 -212L7 -198V-180Z" fill={PLATA} />
    {[-98, 98].map((x) => <G key={x} x={x}>
      <Path d="M-38 -150V-222H38V-150Z" fill={LADRILLO} />
      <Path d="M-30 -222V-288H30V-222Z" fill={LADRILLO} />
      <Path d="M-38 -150L0 -168L38 -150" stroke={PLATA} strokeWidth={4} fill="none" />
      <Path d="M-42 -222H42M-34 -288H34" stroke={CORNISA} strokeWidth={7} />
      <Path d="M-24 -291a24 26 0 0 1 48 0Z" fill={PLATA} />
      <Path d="M-8 -312V-334H8V-312Z" fill={LADRILLO} /><Path d="M-11 -333L0 -362L11 -333Z" fill={PLATA} />
      <Path d="M0 -380V-360M-6 -373H6" stroke={PLATA} strokeWidth={3.5} />
      {[[-46, -150], [46, -150], [-29, -288], [29, -288]].map(([a, b]) => <Path key={`${a}${b}`} d={`M${a - 7} ${b}V${b - 14}L${a} ${b - 34}L${a + 7} ${b - 14}V${b}Z`} fill={PLATA} />)}
      <Path d={[-13, 0, 13].map((a) => arco(a, -232, 9, 30)).join('') + arco(-9, -176, 13, 34) + arco(9, -176, 13, 34) + arco(-8, -84, 12, 38) + arco(8, -84, 12, 38)} fill={HONDO} />
      <Path d={arco(0, 0, 40, 62)} fill={PIEDRA} /><Path d={arco(0, 0, 24, 48)} fill={HONDO} />
    </G>)}
    <Circle cx={-98} cy={-278} r={13} fill={BLANCO} stroke={HONDO} strokeWidth={3} /><Path d="M-98 -286V-278H-92" stroke={HONDO} strokeWidth={3} fill="none" />
    <Circle cx={0} cy={-108} r={21} fill={HONDO} stroke={PIEDRA} strokeWidth={6} />
    <Path d="M0 -127V-89M-19 -108H19M-13 -121L13 -95M13 -121L-13 -95" stroke={LADRILLO} strokeWidth={2.5} />
    <Path d={arco(0, 0, 54, 76)} fill={PIEDRA} /><Path d={arco(0, 0, 34, 60)} fill={HONDO} />
  </G>
);
function Casa({ x, y, w, h, c = BLANCO }: { x: number; y: number; w: number; h: number; c?: string }) {
  return <G x={x} y={y}>
    <Rect y={-h} width={w} height={h} fill={c} /><Path d={`M${-w * 0.08} ${-h}L${w * 0.12} ${-h - w * 0.3}H${w * 0.88}L${w * 1.08} ${-h}Z`} fill={TEJA} />
    <Path d={arco(w * 0.28, 0, w * 0.22, h * 0.62)} fill={AZUL} /><Rect x={w * 0.56} y={-h * 0.66} width={w * 0.26} height={h * 0.32} fill={AZUL} />
  </G>;
}
const Arbol = ({ x, y, r }: { x: number; y: number; r: number }) => <G x={x} y={y}><Path d={`M0 0V${-r * 1.4}`} stroke={HONDO} strokeWidth={r * 0.18} /><Circle cy={-r * 1.7} r={r} fill={VERDE} /><Path d={`M0 ${-r * 2.7}a${r} ${r} 0 0 1 0 ${r * 2}Z`} fill={HOJA} /></G>;
const Palma = ({ x, y, k }: { x: number; y: number; k: number }) => <G x={x} y={y} scale={k}>
  <Path d="M0 0Q6 -60 0 -118" stroke={HONDO} strokeWidth={7} fill="none" />
  <Path d="M0 -118Q-30 -150 -58 -112Q-28 -128 0 -118Q-34 -118 -42 -78Q-22 -108 0 -118Q30 -150 58 -112Q28 -128 0 -118Q34 -118 42 -78Q22 -108 0 -118Q-10 -150 4 -166Q12 -142 0 -118Z" fill={HOJA} stroke={HOJA} strokeWidth={5} strokeLinejoin="round" />
</G>;

/** Todo lo que no se mueve. Se dibuja una sola vez; la cámara solo mueve la imagen ya hecha. */
const Escena = ({ ancho, s }: { ancho: number; s: number }) => (
  <Svg width={ancho * s} height={ALTO * s} viewBox={`${500 - ancho / 2} 0 ${ancho} ${ALTO}`}>
    <Path d="M37.6 1300L375 760L564 1057L672 936L962 1300Z" fill={BLANCO} />
    <Path d="M375 760L564 1057L440 1300H962L672 936L564 1057Z" fill={SOMBRA} />
    <Rect x={500 - ancho / 2} y={1300} width={ancho} height={900} fill={SOL} />
    {[[120, 1262, 20], [172, 1278, 15], [262, 1240, 17], [230, 1285, 22], [620, 1240, 17], [668, 1272, 21], [760, 1258, 18], [820, 1286, 22], [330, 1160, 12], [560, 1170, 12], [690, 1150, 11]].map(([x, y, r]) => <Arbol key={x} x={x} y={y} r={r} />)}
    <Path d={VIA} fill={AZUL} />
    {RAYAS.map(({ d, w }) => <Path key={d} d={d} stroke={SOL} strokeWidth={w} strokeLinecap="round" />)}
    <Casa x={36} y={1392} w={62} h={46} />
    <Casa x={838} y={1402} w={64} h={46} c={PIEDRA} /><Casa x={924} y={1420} w={70} h={52} />
    <Casa x={846} y={1534} w={92} h={70} /><Arbol x={970} y={1545} r={26} />
    <Casa x={560} y={1520} w={74} h={56} /><Arbol x={536} y={1530} r={20} />
    <Casa x={800} y={1690} w={112} h={86} c={PIEDRA} /><Casa x={934} y={1700} w={120} h={92} />
    <Casa x={-60} y={1560} w={104} h={80} c={PIEDRA} /><Casa x={-86} y={1740} w={120} h={92} />
    <Path d="M20 1782H512L468 1912H-40Z" fill={PIEDRA} />
    <G x={272} y={1800} scale={1.18}><Basilica /></G>
    <Palma x={46} y={1822} k={1.05} /><Palma x={492} y={1812} k={0.85} />
    <Casa x={752} y={1880} w={140} h={106} /><Casa x={912} y={1892} w={150} h={114} c={PIEDRA} /><Palma x={726} y={1900} k={1.05} />
    <Arbol x={60} y={1960} r={34} /><Arbol x={150} y={1975} r={26} /><Arbol x={960} y={1990} r={34} />
  </Svg>
);
/** El carrito viene de frente, cargado de plátano, tomate y repollo. */
const Carrito = ({ t }: { t: number }) => (
  <Svg width={t} height={t * 1.2} viewBox="0 0 100 120">
    <Ellipse cx={50} cy={114} rx={44} ry={6} fill={HONDO} opacity={0.35} />
    <Rect x={14} y={92} width={16} height={24} rx={5} fill={HONDO} /><Rect x={70} y={92} width={16} height={24} rx={5} fill={HONDO} />
    <Circle cx={24} cy={26} r={13} fill="#7CC48D" /><Circle cx={76} cy={25} r={12} fill="#E5533D" /><Circle cx={62} cy={18} r={11} fill="#E5533D" />
    <Path d="M32 30Q34 8 46 4M40 30Q42 10 54 6M50 30Q52 14 60 9" stroke={SOL} strokeWidth={9} strokeLinecap="round" fill="none" />
    <Rect x={8} y={28} width={84} height={42} rx={4} fill="#A8683A" /><Path d="M8 42H92M8 56H92" stroke="#7E4A25" strokeWidth={3} />
    <Path d="M22 98V58Q22 46 34 46H66Q78 46 78 58V98Z" fill={BLANCO} /><Rect x={14} y={76} width={72} height={24} rx={8} fill={BLANCO} />
    <Path d="M29 74V60Q29 53 36 53H64Q71 53 71 60V74Z" fill="#8FB4F5" /><Path d="M36 74L46 53H54L44 74Z" fill="#C9DBFC" />
    <Rect x={14} y={96} width={72} height={8} rx={4} fill={HONDO} /><Rect x={38} y={82} width={24} height={9} rx={3} fill={HONDO} />
    <Circle cx={25} cy={86} r={6.5} fill={SOL} /><Circle cx={75} cy={86} r={6.5} fill={SOL} />
    <Path d="M20 64H13V72M80 64H87V72" stroke={HONDO} strokeWidth={4} strokeLinecap="round" fill="none" />
  </Svg>
);

// El vuelo, como un dron: sale de las nubes sobre la cima, se lanza al carrito, lo sigue en las curvas, y sube hasta ver toda la ciudad.
const VUELO = [0, 0.16, 0.34, 0.6, 0.9, 1], ALTURA = [1.25, 1.7, 3.1, 2.3, 0.97, 1], MIRA = [0, 0.15, 1, 1, 0, 0], PICADA = [30, 34, 26, 20, 0, 0];
/** Pasa por los puntos sin frenar en seco en cada uno. */
const vuelo = (t: number, v: number[]) => { 'worklet'; const a = interpolate(t, VUELO, v, 'clamp'), b = interpolate(t - 0.05, VUELO, v, 'clamp'), c = interpolate(t + 0.05, VUELO, v, 'clamp'), d = interpolate(t - 0.1, VUELO, v, 'clamp'), e = interpolate(t + 0.1, VUELO, v, 'clamp'); return (a * 2 + b * 2 + c * 2 + d + e) / 8; };
const arranca = (t: number) => { 'worklet'; const x = Math.max(0, Math.min(1, (t - 0.1) / 0.78)); return x * x * (3 - 2 * x); };

const NUBES = [[0.1, 0.2, 260, -1.3, -0.5], [0.95, 0.38, 300, 1.2, -0.2], [0.3, 0.68, 340, -1.1, 0.8], [0.9, 0.85, 280, 1.3, 0.9]];
/** Una nube que se le viene encima a la cámara. */
function Nube({ de, w, h, va }: { de: number[]; w: number; h: number; va: SharedValue<number> }) {
  const [x, y, t, dx, dy] = de, estilo = useAnimatedStyle(() => { const p = interpolate(va.value, [0, 0.2], [0, 1], 'clamp'), q = p * p; return { opacity: interpolate(p, [0, 0.5, 1], [0.96, 0.9, 0]), transform: [{ translateX: dx * w * q }, { translateY: dy * h * 0.5 * q }, { scale: 1 + 2.2 * q }] }; });
  return <Animated.View style={[{ position: 'absolute', left: x * w - t / 2, top: y * h - t / 4 }, estilo]}><Svg width={t} height={t / 2} viewBox="0 0 200 100"><Path d="M30 90a26 26 0 0 1 0-52a34 34 0 0 1 58-20a38 38 0 0 1 66 18a27 27 0 0 1 16 54Z" fill={BLANCO} /></Svg></Animated.View>;
}

function Mundo({ w, h, va }: { w: number; h: number; va: SharedValue<number> }) {
  const s = h / ALTO, ancho = Math.max(1200, w / s), quieta = useMemo(() => <Escena ancho={ancho} s={s * NITIDO} />, [ancho, s]);
  const camara = useAnimatedStyle(() => {
    const v = va.value, z = vuelo(v, ALTURA), m = vuelo(v, MIRA), final = interpolate(v, [0.5, 0.9], [0, 1], 'clamp');
    // Mira un poco adelante del carrito, y se mece hacia los lados mientras lo sigue.
    const u = arranca(v + 0.025), px = interpolate(u, I, X) + Math.sin(v * 13) * 26 * m, py = interpolate(u, I, Y) - 40;
    const x = 375 + (500 - 375) * final, y = 800 + (ALTO / 2 - 800) * final;
    // Se ladea en las curvas, como un dron.
    const ladeo = (interpolate(arranca(v + 0.05), I, X) - interpolate(arranca(v - 0.03), I, X)) * 0.07 * m;
    return { transform: [{ perspective: h * 1.4 }, { rotateX: `${vuelo(v, PICADA)}deg` }, { rotateZ: `${Math.max(-9, Math.min(9, ladeo))}deg` }, { translateX: (500 - (x + (px - x) * m)) * s * z }, { translateY: (ALTO / 2 - (y + (py - y) * m)) * s * z }, { scale: z }] };
  });
  // El sol queda lejos: se mueve menos que la montaña.
  const sol = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(va.value, [0, 0.9], [190 * s, 0], 'clamp') }, { translateX: interpolate(va.value, [0.3, 0.9], [-70 * s, 0], 'clamp') }] }));
  const carro = useAnimatedStyle(() => {
    const u = arranca(va.value), k = interpolate(u, I, W), rueda = u > 0 && u < 1 ? 1 : 0;
    // Se apoya en las llantas: crece hacia arriba. El brinco es el de una trocha.
    return { transform: [{ translateX: interpolate(u, I, X) * s }, { translateY: (interpolate(u, I, Y) - Math.abs(Math.sin(va.value * 110)) * 5 * k * rueda) * s }, { rotate: `${Math.sin(va.value * 55) * 2 * rueda}deg` }, { scale: k }] };
  });
  const izq = (w - ancho * s) / 2, x0 = (ancho / 2 - 500) * s, t = CARRO * s;
  return <>
    <Animated.View style={[{ position: 'absolute', left: izq, top: 0, width: ancho * s, height: h }, camara]}>
      {/* El valle sigue más allá del dibujo: al ladearse no se ve el borde. */}
      <View style={{ position: 'absolute', left: -2 * w, right: -2 * w, top: 1301 * s, height: 900 * s + h, backgroundColor: SOL }} />
      <Animated.View style={[{ position: 'absolute', left: x0 + 616 * s, top: 676 * s, width: 248 * s, height: 248 * s, borderRadius: 124 * s, backgroundColor: SOL }, sol]} />
      <View style={{ position: 'absolute', left: (-(NITIDO - 1) / 2) * ancho * s, top: (-(NITIDO - 1) / 2) * h, transform: [{ scale: 1 / NITIDO }] }}>{quieta}</View>
      <Animated.View style={[{ position: 'absolute', left: x0 - t / 2, top: -t * 1.14, transformOrigin: '50% 95%' }, carro]}><Carrito t={t} /></Animated.View>
    </Animated.View>
    {NUBES.map((de, i) => <Nube key={i} de={de} w={w} h={h} va={va} />)}
  </>;
}

/** Solo la primera vez que se abre la app: un dron sigue al carrito desde la montaña del ícono hasta Buga. */
export function Bienvenida({ onListo }: { onListo: () => void }) {
  const m = useSafeAreaInsets(), quieto = useReducedMotion(), va = useSharedValue(quieto ? 1 : 0), [caja, setCaja] = useState<{ w: number; h: number }>(), [fin, setFin] = useState(quieto);
  useEffect(() => {
    if (!caja || quieto) return;
    va.value = withTiming(1, { duration: DURA, easing: Easing.linear });
    const reloj = setTimeout(() => setFin(true), DURA * 0.88);
    return () => clearTimeout(reloj);
  }, [!caja]);
  const letrero = useAnimatedStyle(() => ({ opacity: interpolate(va.value, [0.86, 0.97], [0, 1], 'clamp'), transform: [{ translateY: interpolate(va.value, [0.86, 0.97], [16, 0], 'clamp') }] }));
  return (
    <View style={s.todo} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (w && h) setCaja({ w, h }); }}>
      <StatusBar style="light" />
      <View style={StyleSheet.absoluteFill} aria-hidden importantForAccessibility="no-hide-descendants">{caja ? <Mundo {...caja} va={va} /> : null}</View>
      <Animated.View style={[{ position: 'absolute', left: 24, right: 24, top: m.top + 56, gap: 8 }, letrero]}>
        <T t={30} p={800} c={BLANCO} accessibilityRole="header" style={{ textAlign: 'center' }}>Red Campo-Ciudad</T>
        <T t={18} p={700} c={BLANCO} style={{ textAlign: 'center' }}>{'De la montaña\na la ciudad del Milagroso'}</T>
      </Animated.View>
      {fin ? <Animated.View style={[{ position: 'absolute', left: 20, right: 20, bottom: m.bottom + 16 }, letrero]}>
        <Pressable accessibilityRole="button" onPress={onListo} style={({ pressed }) => [s.empezar, pressed && { opacity: 0.85 }]}><T t={18} p={800} c={BLANCO}>Empezar</T></Pressable></Animated.View>
        : <Pressable accessibilityRole="button" onPress={onListo} style={[s.saltar, { top: m.top + 8 }]}><T p={700} c={BLANCO}>Saltar</T></Pressable>}
    </View>
  );
}
const s = StyleSheet.create({
  todo: { flex: 1, backgroundColor: AZUL, overflow: 'hidden' },
  empezar: { minHeight: 56, borderRadius: 16, backgroundColor: HONDO, alignItems: 'center', justifyContent: 'center' },
  saltar: { position: 'absolute', right: 8, minHeight: 48, minWidth: 48, paddingHorizontal: 16, justifyContent: 'center' },
});
