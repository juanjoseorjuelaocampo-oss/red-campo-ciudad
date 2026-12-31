import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Appearance, BackHandler, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextProps, type TextInputProps } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDatos } from './datos.tsx';
import { dibujo } from './catalogo.ts';
import { scheduleOnRN } from 'react-native-worklets';
import { ALIMENTOS } from './alimentos.ts';
import { Icono, type Dibujo } from './icono.tsx';
import { SERVIDOR } from './red.ts';
import { diaSemana, elDiaDe } from './reglas.ts';

export const van = (n: number) => (n === 1 ? 'Va 1 pedido' : `Van ${n} pedidos`);
// shortcut: sigue el modo del celular solo al abrir la app; si lo cambian con ella abierta, se ve al volver a abrirla.
const oscuro = Appearance.getColorScheme() === 'dark';
/** `blanco` es el fondo y también la letra sobre `azul`: de noche los dos se invierten juntos. `hondo` es el canto del botón. `amarillo` avisa, `rojo` es un error. */
export const C = oscuro
  ? { azul: '#9DB4FF', hondo: '#5F79CC', cielo: '#232D4D', tinta: '#EEF1FA', amarillo: '#6B5000', rojo: '#7A2018', gris: '#AEB6CA', claro: '#1B2238', raya: '#2F3852', borde: '#6F7A96', via: '#3A4460', agua: '#24406B', suelo: '#18261F', blanco: '#0E1426' }
  : { azul: '#1746C9', hondo: '#0F318F', cielo: '#E8EDFB', tinta: '#0F1B3D', amarillo: '#FFC629', rojo: '#FFD5CF', gris: '#5A6275', claro: '#F3F4F0', raya: '#E3E5DE', borde: '#8A93A6', via: '#CDD3E0', agua: '#BFD9F2', suelo: '#EAF3E4', blanco: '#fff' };
export const plata = (n: number) => '$' + String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const diaCorto = elDiaDe;
export const elDia = (salida: string) => `${diaCorto(salida)} de ${MESES[Number(salida.slice(5, 7)) - 1]}`;
export const elCierre = (salida: string) => `${diaCorto(new Date(Date.parse(salida) - 2 * 86400000).toISOString().slice(0, 10))} a las 6 p. m.`;
export const mayus = (t: string) => t.slice(0, 1).toUpperCase() + t.slice(1);
export const cuanto = (n: number, medida: string) => {
  const [una, ...resto] = medida.replace(/^por /, 'paquete de ').split(' ');
  return [n, n === 1 ? una : una + (/[aeiou]$/.test(una) ? 's' : 'es'), ...resto].join(' ');
};

const F = { 500: 'Archivo_500Medium', 700: 'Archivo_700Bold', 800: 'Archivo_800ExtraBold' } as const;
export function T({ t = 16, p = 500, c = C.tinta, style, ...r }: TextProps & { t?: number; p?: 500 | 700 | 800; c?: string }) {
  return <Text {...r} style={[{ fontFamily: F[p], fontSize: t, lineHeight: Math.round(t * (t > 22 ? 1.12 : 1.35)), color: c }, style]} />;
}

/** `onVolver`: cuando atrás no sale de la pantalla. `encima`: va sobre el título. `mapa`: ocupa el fondo y lo demás va en un panel que se sube; recibe cuánto le tapan abajo y arriba. `cuenta`: el botón a la cuenta. */
export function Pantalla({ titulo, sub, volver, onVolver, encima, fondo, mapa, cuenta, children, pie }: { titulo: string; mapa?: (abajo: number, arriba: number) => ReactNode; cuenta?: boolean; sub?: string; volver?: string; onVolver?: () => void; encima?: ReactNode; fondo?: string; children: ReactNode; pie?: ReactNode }) {
  const m = useSafeAreaInsets(), { error, limpiarError, porEnviar, sinSenal, avisos, quitarAviso, yo } = useDatos();
  const conRed = !!SERVIDOR && sinSenal;
  useFocusEffect(useCallback(() => {
    if (!onVolver) return;
    const oye = BackHandler.addEventListener('hardwareBackPress', () => { limpiarError(); onVolver(); return true; });
    return () => oye.remove();
  }, [onVolver]));
  const cabeza = oscuro && fondo === C.azul ? C.cielo : fondo, c = cabeza === C.azul ? C.blanco : C.tinta;
  const atras = () => { limpiarError(); if (onVolver) onVolver(); else if (router.canGoBack()) router.back(); else router.replace('/'); };
  const franja = conRed ? <View accessibilityLiveRegion="polite" style={s.franja}><T p={700} c={C.blanco}>{porEnviar.size ? `Sin señal. Lo que hiciste está guardado y se envía solo (${porEnviar.size}).` : 'Sin señal. Ves lo último que llegó.'}</T></View> : null;
  const dentro = <>{avisos.filter((a) => a.autor === yo?.id).map((a) => <Caja key={a.id} aviso><T p={700}>{a.texto}</T><Boton suave onPress={() => quitarAviso(a.id)}>Entendido</Boton></Caja>)}{children}</>;
  const abajo = error || pie ? (
    <View style={[s.pie, { paddingBottom: m.bottom + 16 }]}>
      {error ? <Pressable accessibilityRole="alert" onPress={limpiarError} style={s.error}><T p={700}>{error}</T></Pressable> : null}
      {pie}
    </View>) : null;
  if (mapa) return (
    <KeyboardAvoidingView behavior="padding" style={s.fondo}>
      <StatusBar style={oscuro ? 'light' : 'dark'} />
      <Panel mapa={mapa} arriba={m.top} abajo={abajo ? 0 : m.bottom} atras={volver ? { titulo: volver, onPress: atras } : undefined} cuenta={cuenta} franja={franja}
        cabeza={<>{encima}<T t={24} p={800} accessibilityRole="header">{titulo}</T>{sub ? <T c={C.gris}>{sub}</T> : null}</>}>{dentro}</Panel>
      {abajo}
    </KeyboardAvoidingView>
  );
  return (
    <KeyboardAvoidingView behavior="padding" style={s.fondo}>
      <StatusBar style={oscuro || cabeza === C.azul ? 'light' : 'dark'} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 + (error || pie ? 0 : m.bottom) }}>
        <View style={{ backgroundColor: cabeza, paddingTop: m.top + (volver ? 8 : 24), paddingHorizontal: 20, paddingBottom: fondo ? 20 : 0 }}>
          {volver || cuenta ? <View style={s.entre}>{volver ? <Pressable accessibilityRole="button" onPress={atras} style={s.volver}><Icono n="atras" c={c} /><T p={700} c={c}>{volver}</T></Pressable> : <View />}{cuenta ? <ACuenta c={c} /> : null}</View> : null}
          {encima}
          <T t={31} p={800} c={c} accessibilityRole="header">{titulo}</T>
          {sub ? <T t={16} c={c} style={{ marginTop: 4 }}>{sub}</T> : null}
        </View>
        {franja}
        <View style={{ paddingHorizontal: 20, paddingTop: 18, gap: 16 }}>
          {dentro}
        </View>
      </ScrollView>
      {abajo}
    </KeyboardAvoidingView>
  );
}

const ACuenta = ({ c, flota }: { c: string; flota?: boolean }) => <Pressable accessibilityRole="button" accessibilityLabel="Tu cuenta" onPress={() => router.push('/cuenta')} style={flota ? s.flota : s.persona}><Icono n="persona" t={26} c={c} /></Pressable>;

/** El mapa atrás y la información en un panel que se sube y se baja con el dedo. Para en tres alturas: solo el título, la mitad y todo. */
function Panel({ mapa, arriba, abajo, atras, cuenta, franja, cabeza, children }: { mapa: (abajo: number, arriba: number) => ReactNode; arriba: number; abajo: number; atras?: { titulo: string; onPress: () => void }; cuenta?: boolean; franja: ReactNode; cabeza: ReactNode; children: ReactNode }) {
  const [alto, setAlto] = useState(0), [titulo, setTitulo] = useState(0), [va, setVa] = useState(1);
  const min = titulo + abajo, max = Math.max(min, alto - arriba - 64), paradas = [min, Math.min(max, Math.max(min, Math.round(alto * 0.5))), max];
  const y = useSharedValue(0), desde = useSharedValue(0);
  const parar = (i: number) => { setVa(i); y.value = withTiming(paradas[i], { duration: 220 }); };
  useEffect(() => { if (alto && titulo) y.value = withTiming(paradas[va], { duration: y.value ? 220 : 0 }); }, [alto, titulo, paradas[1]]);
  // El título siempre arrastra el panel; el contenido, solo mientras no esté arriba del todo: ahí se desliza la lista.
  const useArrastre = (enabled: boolean) => usePanGesture({
    enabled,
    activeOffsetY: [-8, 8] as [number, number], failOffsetX: [-24, 24] as [number, number],
    onActivate: () => { 'worklet'; desde.value = y.value; },
    onUpdate: (e: { translationY: number }) => { 'worklet'; y.value = Math.max(min, Math.min(max, desde.value - e.translationY)); },
    onDeactivate: (e: { translationY: number; velocityY: number }) => {
      'worklet';
      const fin = desde.value - e.translationY - e.velocityY * 0.15;
      let i = 0; for (let j = 1; j < 3; j++) if (Math.abs(paradas[j] - fin) < Math.abs(paradas[i] - fin)) i = j;
      scheduleOnRN(parar, i);
    },
  });
  const deCabeza = useArrastre(true), deCuerpo = useArrastre(va < 2);
  const sube = useAnimatedStyle(() => ({ transform: [{ translateY: max - y.value }] }), [max]);
  return <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => setAlto(Math.round(e.nativeEvent.layout.height))}>
    {alto && titulo ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: alto - min + 24 }}>{mapa(paradas[1] - min + 24, arriba + 56)}</View> : null}
    <View pointerEvents="box-none" style={[s.sobre, { top: arriba + 8 }]}>
      {atras ? <Pressable accessibilityRole="button" accessibilityLabel={`Volver: ${atras.titulo}`} onPress={atras.onPress} style={s.flota}><Icono n="atras" t={26} c={C.tinta} /></Pressable> : <View />}
      {cuenta ? <ACuenta c={C.tinta} flota /> : null}
    </View>
    <Animated.View style={[s.panel, { height: max || undefined }, sube]}>
      <GestureDetector gesture={deCabeza}>
        <View onLayout={(e) => setTitulo(Math.round(e.nativeEvent.layout.height))} style={{ paddingBottom: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={va === 2 ? 'Bajar el panel' : 'Subir el panel'} aria-expanded={va === 2} onPress={() => parar(va === 2 ? 1 : va + 1)} style={s.agarre}><View style={s.raya} /></Pressable>
          <View style={{ paddingHorizontal: 20 }}>{cabeza}</View>
        </View>
      </GestureDetector>
      <GestureDetector gesture={deCuerpo}>
        <View style={{ flex: 1 }}><ScrollView scrollEnabled={va === 2} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 + abajo }}>
          {franja}<View style={{ paddingHorizontal: 20, paddingTop: 6, gap: 16 }}>{children}</View></ScrollView></View>
      </GestureDetector>
    </Animated.View>
  </View>;
}

/** Uno lleno por pantalla: lo que toca hacer ahora. `suave`: lo demás. `enlace`: lo que casi nunca se usa. `antes`: en vez del ícono. */
export function Boton({ children, onPress, suave, enlace, apagado, icono, antes }: { antes?: ReactNode; children: string; onPress: () => void; suave?: boolean; enlace?: boolean; apagado?: boolean; icono?: Dibujo }) {
  const c = enlace ? C.azul : suave ? C.tinta : apagado ? C.gris : C.blanco;
  return (
    <Pressable accessibilityRole="button" aria-disabled={!!apagado} disabled={apagado} onPress={onPress}
      style={({ pressed }) => [s.boton, enlace ? s.enlace : suave ? s.suave : apagado ? { backgroundColor: C.raya } : pressed ? s.hundido : s.lleno, pressed && (enlace || suave) && { opacity: 0.75 }]}>
      {antes}{icono ? <Icono n={icono} c={c} /> : null}<T t={enlace || suave ? 16 : 18} p={700} c={c} style={{ textAlign: 'center', flexShrink: 1 }}>{children}</T>
    </Pressable>
  );
}

/** Botones de la misma importancia, uno al lado del otro. */
export const Juntos = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', gap: 10 }}>{Children.map(children, (x) => (x ? <View style={{ flex: 1 }}>{x}</View> : null))}</View>;

/** Lo que hay que saber de un vistazo: el número grande y qué es. */
export const Cifras = ({ datos }: { datos: [valor: string, que: string][] }) => (
  <View style={{ flexDirection: 'row', gap: 10 }}>{datos.map(([v, q]) => <View key={q} accessible style={{ flex: 1 }}><T t={22} p={800} numberOfLines={1} adjustsFontSizeToFit>{v}</T><T t={14}>{q}</T></View>)}</View>
);

const Placa = ({ n }: { n: Dibujo }) => <View style={s.placa}><Icono n={n} c={C.azul} /></View>;

/** Una fila que lleva a otra pantalla. */
export function Ir({ titulo, dato, sub, icono, antes, onPress }: { titulo: string; dato?: string; sub?: string; icono?: Dibujo; antes?: ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.ir, pressed && { opacity: 0.6 }]}>
      {icono ? <Placa n={icono} /> : antes}
      <View style={{ flex: 1 }}><T t={18} p={700}>{titulo}</T>{dato ? <T p={700}>{dato}</T> : null}{sub ? <T t={15} c={C.gris}>{sub}</T> : null}</View>
      <Icono n="sigue" c={C.gris} />
    </Pressable>
  );
}

/** Cuánto va de cuánto. */
export const Barra = ({ va, de, nombre }: { va: number; de: number; nombre: string }) => (
  <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} aria-valuemin={0} aria-valuemax={de} aria-valuenow={Math.min(va, de)} style={s.barra}>
    <View style={{ width: `${Math.min(100, (va / de) * 100)}%`, backgroundColor: C.azul }} />
  </View>
);

/** Por dónde va algo que pasa en orden. `va` es el paso de ahora, desde 0. */
export const Pasos = ({ pasos, va }: { pasos: [Dibujo, string][]; va: number }) => (
  <View accessible accessibilityRole="image" accessibilityLabel={`Paso ${va + 1} de ${pasos.length}: ${pasos[va][1]}`} style={{ flexDirection: 'row' }}>
    {pasos.map(([n, p], i) => <View key={p} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      {i ? <View style={[s.union, i <= va && { backgroundColor: C.azul }]} /> : null}
      <View style={[s.paso, i <= va && { backgroundColor: C.azul }, i === va && { borderColor: C.amarillo }]}><Icono n={i < va ? 'listo' : n} c={i <= va ? C.blanco : C.gris} /></View>
      <T t={14} p={i === va ? 800 : 500} c={i > va ? C.gris : C.tinta} style={{ textAlign: 'center' }}>{p}</T></View>)}
  </View>
);

/** Escoger entre pocas cosas grandes. Cada una: su dibujo si tiene, el nombre y una línea que la explica. */
export function Cuadros({ titulo, opciones, valor, onCambio }: { titulo: string; opciones: [dibujo: Dibujo | undefined, nombre: string, que?: string][]; valor?: string; onCambio: (v: string) => void }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={titulo} style={s.cuadros}>{opciones.map(([n, o, que]) => { const si = o === valor; return (
    <Pressable key={o} accessibilityRole="radio" aria-checked={si} onPress={() => onCambio(o)} style={[s.cuadroGrande, n && { minHeight: 116, justifyContent: 'space-between' }, si && { borderColor: C.azul, backgroundColor: C.cielo }]}>
      {n ? <Icono n={n} t={34} c={C.azul} /> : null}<View><T t={17} p={700}>{mayus(o)}</T>{que ? <T t={14} c={C.gris}>{que}</T> : null}</View></Pressable>); })}</View>;
}

/** `dato`: la respuesta en palabras; sin ella falta contestar. `toca`: se contesta con un toque. `luego`: ya viene contestada, solo sale en el resumen. */
export type Pregunta = { corto: string; icono: Dibujo; pregunta: string; dato?: string; toca?: boolean; luego?: boolean; ver: (sigue: () => void, resumen: () => void) => ReactNode };

/** Un formulario de a una pregunta por pantalla. Al final sale todo junto y cada respuesta se corrige con un toque. `onFin`: en vez del resumen. */
export function Preguntas({ lista, empieza = lista[0].corto, encima, titulo, children, pie, onFin }: { lista: Pregunta[]; empieza?: string; encima?: ReactNode; titulo: string; children?: ReactNode; pie?: ReactNode; onFin?: () => void }) {
  const [en, setEn] = useState(empieza), [corrige, setCorrige] = useState(false);
  const orden = lista.filter((x) => !x.luego), i = orden.findIndex((x) => x.corto === en), q = lista.find((x) => x.corto === en);
  const ir = (a: string, corregir = false) => { setEn(a); setCorrige(corregir); };
  if (!q) return <Pantalla titulo={titulo} encima={encima} volver="Atrás" onVolver={empieza ? () => ir(orden.at(-1)!.corto) : undefined} pie={pie}>
    {children}
    <View>{lista.map((x) => <Ir key={x.corto} icono={x.dato ? x.icono : 'ojo'} titulo={x.dato ?? 'Falta contestar'} sub={x.corto} onPress={() => ir(x.corto, true)} />)}</View></Pantalla>;
  const sigue = () => { const otra = orden[i + 1]; if (corrige || !otra) { if (onFin) onFin(); else ir(''); } else ir(otra.corto); };
  return <Pantalla key={en} titulo={q.pregunta} volver="Atrás" onVolver={corrige ? () => ir('') : i > 0 ? () => ir(orden[i - 1].corto) : undefined}
    encima={<View style={{ gap: 14, marginBottom: 14 }}>{corrige ? null : <Barra va={i + 1} de={orden.length} nombre="Preguntas" />}{encima}</View>}
    pie={q.dato || !q.toca ? <Boton apagado={!q.dato} onPress={sigue}>Continuar</Boton> : null}>{q.ver(sigue, () => ir(''))}</Pantalla>;
}

/** `fila`: en una sola línea que se corre con el dedo. */
export function Fichas({ titulo, opciones, valor, onCambio, fila }: { titulo: string; opciones: string[]; valor?: string; onCambio: (v: string) => void; fila?: boolean }) {
  const fichas = opciones.map((o) => (
    <Pressable key={o} accessibilityRole="radio" aria-checked={o === valor} onPress={() => onCambio(o)}
      style={[s.ficha, o === valor && { borderColor: C.azul, backgroundColor: C.azul }]}>
      <T p={700} c={o === valor ? C.blanco : C.tinta}>{mayus(o)}</T>
    </Pressable>));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={titulo} style={{ gap: 8 }}>
      <T t={18} p={700}>{titulo}</T>
      {fila ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{fichas}</ScrollView>
        : <View style={s.fichas}>{fichas}</View>}
    </View>
  );
}

/** Días en círculos con su inicial: amarillo escogido, azul libre, gris si no se puede. */
export function Dias({ opciones, valor, onCambio, varios }: { opciones: { v: string; dia: number; num?: number; no?: boolean }[]; valor: string[]; onCambio: (v: string) => void; varios?: boolean }) {
  return (
    <View accessibilityRole={varios ? undefined : 'radiogroup'} accessibilityLabel="Días" style={s.dias}>
      {opciones.map(({ v, dia, num, no }) => { const si = valor.includes(v); return (
        <Pressable key={v} accessibilityRole={varios ? 'checkbox' : 'radio'} aria-checked={si} aria-disabled={!!no} accessibilityLabel={`${mayus(SEMANA[dia])}${num ? ` ${num}` : ''}`} disabled={no} onPress={() => onCambio(v)} style={s.dia}>
          <View style={[s.circulo, { backgroundColor: no ? C.raya : si ? C.amarillo : C.azul }]}><T t={15} p={800} c={no ? C.gris : si ? C.tinta : C.blanco}>{SEMANA[dia][0].toUpperCase()}</T></View>
          {num ? <T t={14} p={si ? 800 : 500} c={no ? C.gris : C.tinta}>{num}</T> : null}
        </Pressable>); })}
    </View>
  );
}
export const comoDia = (salida: string) => ({ v: salida, dia: diaSemana(salida), num: Number(salida.slice(8)) });

export function Casilla({ marcada, onCambio, children }: { marcada: boolean; onCambio: (v: boolean) => void; children: string }) {
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={marcada} onPress={() => onCambio(!marcada)} style={s.casilla}>
      <View style={[s.cuadro, marcada && { backgroundColor: C.azul, borderColor: C.azul }]}>{marcada ? <T p={800} c={C.blanco}>✓</T> : null}</View>
      <T t={17} p={700} style={{ flex: 1 }}>{children}</T>
    </Pressable>
  );
}

/** `solo`: es la única pregunta de la pantalla y el título ya la hace. */
export function Campo({ titulo, solo, ...r }: TextInputProps & { titulo: string; solo?: boolean }) {
  return <View style={{ gap: 6 }}>{solo ? null : <T p={700}>{titulo}</T>}<TextInput accessibilityLabel={titulo} placeholderTextColor={C.gris} autoFocus={solo} {...r} style={[s.campo, solo && s.campoSolo]} /></View>;
}

/** Un número que cambia: llega desde abajo si sube y desde arriba si baja. Nunca se esconde. Con las animaciones apagadas en el celular, solo cambia. */
function Gira({ n, children }: { n: number; children: ReactNode }) {
  const y = useSharedValue(0), antes = useRef(n);
  useEffect(() => { if (n !== antes.current) { y.value = n > antes.current ? 14 : -14; y.value = withTiming(0, { duration: 180 }); } antes.current = n; }, [n]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <View style={{ overflow: 'hidden' }}><Animated.View style={estilo}>{children}</Animated.View></View>;
}

export function MasMenos({ valor, texto, onCambio, max = Infinity }: { valor: number; texto: string; onCambio: (n: number) => void; max?: number }) {
  const B = ({ n, t, a }: { n: number; t: string; a: string }) => {
    const no = n < 0 || n > max;
    return <Pressable accessibilityRole="button" accessibilityLabel={a} disabled={no} onPress={() => { vibrar(); onCambio(n); }} style={[s.redondo, { backgroundColor: no ? C.raya : t === '+' ? C.azul : C.blanco, borderColor: t === '+' ? 'transparent' : C.borde }]}><T t={26} p={700} c={no ? C.gris : t === '+' ? C.blanco : C.tinta}>{t}</T></Pressable>;
  };
  return <View style={s.entre}><B n={valor - 1} t="−" a="Menos" /><View style={{ flex: 1 }}><Gira n={valor}><T t={texto.length > 14 ? 18 : 24} p={800} style={{ textAlign: 'center' }}>{texto}</T></Gira></View><B n={valor + 1} t="+" a="Más" /></View>;
}

/** De adorno: el nombre siempre va escrito al lado. */
export const Dibujo3D = ({ n, t }: { n: string; t: number }) => <Image accessible={false} source={ALIMENTOS[n]} style={{ width: t, height: t }} />;

/** Va y vuelve unas veces y se queda quieto. Con las animaciones apagadas en el celular no se mueve. */
export function Mece({ x = 0, y = 0, children }: { x?: number; y?: number; children: ReactNode }) {
  const va = useSharedValue(0);
  useEffect(() => { va.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), 8, true); }, []);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateX: va.value * x }, { translateY: va.value * y }] }));
  return <Animated.View style={estilo}>{children}</Animated.View>;
}

/** Cuando no hay nada que mostrar: un dibujo, qué pasa y, si hace falta, el botón para seguir. */
export const Vacio = ({ dibujo: n, texto, children }: { dibujo: string; texto: string; children?: ReactNode }) => (
  <View style={{ alignItems: 'center', gap: 16, paddingVertical: 24 }}><Mece y={-8}><Dibujo3D n={n} t={104} /></Mece><T t={18} style={{ textAlign: 'center' }}>{texto}</T>{children}</View>
);

/** Un chulo grande que salta: ya quedó. El título de la pantalla lo dice con palabras. */
export function Hecho() {
  const va = useSharedValue(0.6);
  useEffect(() => { va.value = withDelay(120, withTiming(1, { duration: 420, easing: Easing.out(Easing.back(3)) })); }, []);
  const estilo = useAnimatedStyle(() => ({ transform: [{ scale: va.value }] }));
  return <Animated.View style={[s.hecho, estilo]}><Icono n="listo" t={44} c={C.blanco} /></Animated.View>;
}

/** El dibujo de un producto sin foto. Si no hay uno que se le parezca, una mata. */
export const Retrato = ({ nombre, t }: { nombre: string; t: number }) => { const d = dibujo(nombre); return <View style={{ minWidth: t * 1.4, alignItems: 'center' }}>{d ? <Dibujo3D n={d} t={t * 1.2} /> : <Icono n="mata" t={t} c={C.borde} />}</View>; };

/** Un toque en la mano: confirma sin tener que mirar. */
const vibrar = () => { if (Platform.OS === 'android') Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key).catch(() => {}); };

/** Agregar sin salir de la lista: un +, y al tocarlo sale cuánto llevas. El + no se mueve de su sitio. */
export function Agregar({ nombre, valor, max, onCambio }: { nombre: string; valor: number; max: number; onCambio: (n: number) => void }) {
  const lleno = valor >= max;
  return <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    {valor ? <><Pressable accessibilityRole="button" accessibilityLabel={`Quitar uno de ${nombre}`} onPress={() => { vibrar(); onCambio(valor - 1); }} style={[s.redondo, s.chico, { borderColor: C.borde }]}><Icono n="menos" c={C.tinta} /></Pressable>
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`Llevas ${valor}`}><Gira n={valor}><T t={18} p={800} style={{ minWidth: 34, textAlign: 'center' }}>{valor}</T></Gira></View></> : null}
    <Pressable accessibilityRole="button" accessibilityLabel={`Agregar uno de ${nombre}`} aria-disabled={lleno} disabled={lleno} onPress={() => { vibrar(); onCambio(valor + 1); }} style={[s.redondo, s.chico, { borderColor: 'transparent', backgroundColor: lleno ? C.raya : C.azul }]}><Icono n="mas" c={lleno ? C.gris : C.blanco} /></Pressable>
  </View>;
}

export const Contacto = ({ celular, direccion, nombre }: { celular?: string; direccion?: string; nombre?: string }) => (direccion || celular ? <Juntos>
  {direccion ? <Boton suave icono="punto" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`).catch(() => {})}>Ver mapa</Boton> : null}
  {celular ? <Boton suave icono="llamar" onPress={() => Linking.openURL(`tel:${celular.replace(/[^\d+]/g, '')}`).catch(() => {})}>{nombre ? `Llamar a ${nombre}` : 'Llamar'}</Boton> : null}</Juntos> : null);

/** Un botón que pregunta antes de hacer algo que no se puede deshacer. */
export function Seguro({ children, pregunta, si, onSi }: { children: string; pregunta: string; si: string; onSi: () => void }) {
  const [abierto, setAbierto] = useState(false);
  return abierto ? <Caja aviso><T p={700}>{pregunta}</T><Juntos><Boton suave onPress={() => setAbierto(false)}>No</Boton><Boton onPress={() => { setAbierto(false); onSi(); }}>{si}</Boton></Juntos></Caja>
    : <Boton enlace onPress={() => setAbierto(true)}>{children}</Boton>;
}

/** `titulo` con su ícono dice de qué trata; `dato` es la cifra que importa. */
export const Caja = ({ children, aviso, icono, titulo, dato }: { children?: ReactNode; aviso?: boolean; icono?: Dibujo; titulo?: string; dato?: string }) => (
  <View style={[s.caja, aviso && { backgroundColor: C.amarillo }]}>
    {titulo ? <View style={s.entre}>{icono ? <Icono n={icono} t={26} c={aviso ? C.tinta : C.azul} /> : null}<T t={18} p={800} style={{ flex: 1 }}>{titulo}</T>{dato ? <T t={20} p={800}>{dato}</T> : null}</View> : null}
    {children}</View>
);
export const Entre = ({ a, b, fuerte }: { a: string; b: string; fuerte?: boolean }) => <View style={s.entre}><T style={{ flex: 1 }} p={fuerte ? 800 : 500} t={fuerte ? 19 : 16}>{a}</T><T p={fuerte ? 800 : 700} t={fuerte ? 19 : 16}>{b}</T></View>;

const s = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: C.blanco, width: '100%', maxWidth: 520, alignSelf: 'center' },
  franja: { backgroundColor: C.tinta, paddingHorizontal: 20, paddingVertical: 12 },
  volver: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: -6, alignSelf: 'flex-start', paddingRight: 16 },
  pie: { paddingHorizontal: 20, paddingTop: 12, gap: 10, borderTopWidth: 1, borderColor: C.raya, backgroundColor: C.blanco },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.blanco, borderTopLeftRadius: 24, borderTopRightRadius: 24, elevation: 12, boxShadow: '0 -4px 16px rgba(15,27,61,0.14)' },
  agarre: { height: 28, alignItems: 'center', justifyContent: 'center' },
  raya: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.borde },
  sobre: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  persona: { width: 48, height: 48, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  flota: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.blanco, alignItems: 'center', justifyContent: 'center', elevation: 4, boxShadow: '0 2px 8px rgba(15,27,61,0.18)' },
  error: { backgroundColor: C.rojo, borderRadius: 14, padding: 14 },
  boton: { minHeight: 56, borderRadius: 16, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  lleno: { backgroundColor: C.azul, boxShadow: `0 4px 0 ${C.hondo}` },
  hundido: { backgroundColor: C.azul, transform: [{ translateY: 4 }] },
  suave: { minHeight: 52, paddingHorizontal: 8, borderWidth: 2, borderColor: C.borde, backgroundColor: C.blanco },
  enlace: { minHeight: 48 },
  ir: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.raya },
  placa: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.cielo, alignItems: 'center', justifyContent: 'center' },
  barra: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: C.via },
  paso: { width: 48, height: 48, borderRadius: 24, borderWidth: 4, borderColor: C.blanco, backgroundColor: C.raya, alignItems: 'center', justifyContent: 'center' },
  union: { position: 'absolute', top: 22, left: '-50%', right: '50%', marginHorizontal: 24, height: 4, backgroundColor: C.raya },
  cuadros: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  cuadroGrande: { width: '48%', minHeight: 72, borderWidth: 2, borderColor: C.borde, borderRadius: 18, padding: 14, justifyContent: 'center', gap: 8 },
  chico: { width: 48, height: 48 },
  fichas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 2, borderColor: C.borde, borderRadius: 14 },
  dias: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  dia: { width: `${100 / 7}%`, minHeight: 48, alignItems: 'center', gap: 3 },
  circulo: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  casilla: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  cuadro: { width: 28, height: 28, borderRadius: 7, borderWidth: 2, borderColor: C.borde, alignItems: 'center', justifyContent: 'center' },
  campo: { minHeight: 54, borderWidth: 2, borderColor: C.borde, borderRadius: 14, paddingHorizontal: 16, fontFamily: F[500], fontSize: 18, color: C.tinta, backgroundColor: C.blanco },
  campoSolo: { minHeight: 76, fontSize: 28, fontFamily: F[700] },
  hecho: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.azul, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginVertical: 12 },
  redondo: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  entre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  caja: { backgroundColor: C.claro, borderRadius: 18, padding: 16, gap: 10 },
});
