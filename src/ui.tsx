import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextProps, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDatos } from './datos.tsx';
import { SERVIDOR } from './red.ts';
import { diaSemana, elDiaDe } from './reglas.ts';

export const van = (n: number) => (n === 1 ? 'Va 1 pedido' : `Van ${n} pedidos`);
export const C = { azul: '#1746C9', tinta: '#0F1B3D', amarillo: '#FFC629', gris: '#5A6275', claro: '#F3F4F0', raya: '#E3E5DE', borde: '#8A93A6', blanco: '#fff' };
export const plata = (n: number) => '$' + String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const diaCorto = elDiaDe;
export const elDia = (salida: string) => `${diaCorto(salida)} de ${MESES[Number(salida.slice(5, 7)) - 1]}`;
export const elCierre = (salida: string) => `${elDia(new Date(Date.parse(salida) - 2 * 86400000).toISOString().slice(0, 10))} a las 6 p. m.`;
export const mayus = (t: string) => t[0].toUpperCase() + t.slice(1);
export const cuanto = (n: number, medida: string) => {
  const [una, ...resto] = medida.replace(/^por /, 'paquete de ').split(' ');
  return [n, n === 1 ? una : una + (/[aeiou]$/.test(una) ? 's' : 'es'), ...resto].join(' ');
};

const F = { 500: 'Archivo_500Medium', 700: 'Archivo_700Bold', 800: 'Archivo_800ExtraBold' } as const;
export function T({ t = 16, p = 500, c = C.tinta, style, ...r }: TextProps & { t?: number; p?: 500 | 700 | 800; c?: string }) {
  return <Text {...r} style={[{ fontFamily: F[p], fontSize: t, lineHeight: Math.round(t * (t > 22 ? 1.12 : 1.35)), color: c }, style]} />;
}

export function Pantalla({ titulo, sub, volver, fondo, children, pie }: { titulo: string; sub?: string; volver?: string; fondo?: string; children: ReactNode; pie?: ReactNode }) {
  const m = useSafeAreaInsets(), { error, limpiarError, porEnviar, sinSenal, avisos, quitarAviso, yo } = useDatos();
  const conRed = !!SERVIDOR && sinSenal;
  const c = fondo === C.azul ? C.blanco : C.tinta;
  return (
    <KeyboardAvoidingView behavior="padding" style={s.fondo}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ backgroundColor: fondo, paddingTop: m.top + (volver ? 8 : 24), paddingHorizontal: 20, paddingBottom: fondo ? 20 : 0 }}>
          {volver ? <Pressable accessibilityRole="button" onPress={() => { limpiarError(); if (router.canGoBack()) router.back(); else router.replace('/'); }} style={s.volver}><T p={700} c={c}>‹  {volver}</T></Pressable> : null}
          <T t={31} p={800} c={c} accessibilityRole="header">{titulo}</T>
          {sub ? <T t={16} c={c} style={{ marginTop: 4 }}>{sub}</T> : null}
        </View>
        {conRed ? <View accessibilityLiveRegion="polite" style={s.franja}><T p={700} c={C.blanco}>{porEnviar.size ? `Sin señal. Lo que hiciste está guardado y se envía solo (${porEnviar.size}).` : 'Sin señal. Ves lo último que llegó.'}</T></View> : null}
        <View style={{ paddingHorizontal: 20, paddingTop: 18, gap: 16 }}>
          {avisos.filter((a) => a.autor === yo?.id).map((a) => <Caja key={a.id} aviso><T p={700}>{a.texto}</T><Boton suave onPress={() => quitarAviso(a.id)}>Entendido</Boton></Caja>)}
          {children}
        </View>
      </ScrollView>
      {error || pie ? (
        <View style={[s.pie, { paddingBottom: m.bottom + 16 }]}>
          {error ? <Pressable accessibilityRole="alert" onPress={limpiarError} style={s.error}><T p={700}>{error}</T></Pressable> : null}
          {pie}
        </View>) : null}
    </KeyboardAvoidingView>
  );
}

export function Boton({ children, onPress, suave, apagado }: { children: string; onPress: () => void; suave?: boolean; apagado?: boolean }) {
  return (
    <Pressable accessibilityRole="button" aria-disabled={!!apagado} disabled={apagado} onPress={onPress}
      style={({ pressed }) => [s.boton, suave ? s.suave : { backgroundColor: apagado ? C.raya : C.azul }, pressed && { opacity: 0.75 }]}>
      <T t={18} p={700} c={suave ? C.tinta : apagado ? C.gris : C.blanco} style={{ textAlign: 'center' }}>{children}</T>
    </Pressable>
  );
}

/** Una fila que lleva a otra pantalla. */
export function Ir({ titulo, sub, antes, onPress }: { titulo: string; sub?: string; antes?: ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.ir, pressed && { opacity: 0.6 }]}>
      {antes}
      <View style={{ flex: 1 }}><T t={18} p={700}>{titulo}</T>{sub ? <T t={15} c={C.gris}>{sub}</T> : null}</View>
      <T t={24} p={700}>›</T>
    </Pressable>
  );
}

export function Fichas({ titulo, opciones, valor, onCambio }: { titulo: string; opciones: string[]; valor?: string; onCambio: (v: string) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={titulo} style={{ gap: 8 }}>
      <T t={18} p={700}>{titulo}</T>
      <View style={s.fichas}>{opciones.map((o) => (
        <Pressable key={o} accessibilityRole="radio" aria-checked={o === valor} onPress={() => onCambio(o)}
          style={[s.ficha, o === valor && { borderColor: C.azul, backgroundColor: C.azul }]}>
          <T p={700} c={o === valor ? C.blanco : C.tinta}>{mayus(o)}</T>
        </Pressable>))}
      </View>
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

export function Campo({ titulo, ...r }: TextInputProps & { titulo: string }) {
  return <View style={{ gap: 6 }}><T p={700}>{titulo}</T><TextInput accessibilityLabel={titulo} placeholderTextColor={C.gris} {...r} style={s.campo} /></View>;
}

export function MasMenos({ valor, texto, onCambio, max = Infinity }: { valor: number; texto: string; onCambio: (n: number) => void; max?: number }) {
  const B = ({ n, t, a }: { n: number; t: string; a: string }) => {
    const no = n < 0 || n > max;
    return <Pressable accessibilityRole="button" accessibilityLabel={a} disabled={no} onPress={() => onCambio(n)} style={[s.redondo, { backgroundColor: no ? C.raya : t === '+' ? C.azul : C.blanco, borderColor: t === '+' ? 'transparent' : C.borde }]}><T t={26} p={700} c={no ? C.gris : t === '+' ? C.blanco : C.tinta}>{t}</T></Pressable>;
  };
  return <View style={s.entre}><B n={valor - 1} t="−" a="Menos" /><T t={texto.length > 14 ? 18 : 24} p={800} style={{ flex: 1, textAlign: 'center' }}>{texto}</T><B n={valor + 1} t="+" a="Más" /></View>;
}

export const Contacto = ({ celular, direccion, nombre }: { celular?: string; direccion?: string; nombre?: string }) => <>
  {direccion ? <Boton suave onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`).catch(() => {})}>Abrir en el mapa</Boton> : null}
  {celular ? <Boton suave onPress={() => Linking.openURL(`tel:${celular.replace(/[^\d+]/g, '')}`).catch(() => {})}>{nombre ? `Llamar a ${nombre}` : 'Llamar'}</Boton> : null}</>;

/** Un botón que pregunta antes de hacer algo que no se puede deshacer. */
export function Seguro({ children, pregunta, si, onSi }: { children: string; pregunta: string; si: string; onSi: () => void }) {
  const [abierto, setAbierto] = useState(false);
  return abierto ? <Caja aviso><T p={700}>{pregunta}</T><Boton onPress={() => { setAbierto(false); onSi(); }}>{si}</Boton><Boton suave onPress={() => setAbierto(false)}>No</Boton></Caja>
    : <Boton suave onPress={() => setAbierto(true)}>{children}</Boton>;
}

export const Caja = ({ children, aviso }: { children: ReactNode; aviso?: boolean }) => <View style={[s.caja, aviso && { backgroundColor: C.amarillo }]}>{children}</View>;
export const Entre = ({ a, b, fuerte }: { a: string; b: string; fuerte?: boolean }) => <View style={s.entre}><T style={{ flex: 1 }} p={fuerte ? 800 : 500} t={fuerte ? 19 : 16}>{a}</T><T p={fuerte ? 800 : 700} t={fuerte ? 19 : 16}>{b}</T></View>;

const s = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: C.blanco, width: '100%', maxWidth: 520, alignSelf: 'center' },
  franja: { backgroundColor: C.tinta, paddingHorizontal: 20, paddingVertical: 12 },
  volver: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 16 },
  pie: { paddingHorizontal: 20, paddingTop: 12, gap: 10, borderTopWidth: 1, borderColor: C.raya, backgroundColor: C.blanco },
  error: { backgroundColor: C.amarillo, borderRadius: 14, padding: 14 },
  boton: { minHeight: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  suave: { borderWidth: 2, borderColor: C.borde, backgroundColor: C.blanco },
  ir: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.raya },
  fichas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 2, borderColor: C.borde, borderRadius: 14 },
  dias: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  dia: { width: `${100 / 7}%`, minHeight: 48, alignItems: 'center', gap: 3 },
  circulo: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  casilla: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  cuadro: { width: 28, height: 28, borderRadius: 7, borderWidth: 2, borderColor: C.borde, alignItems: 'center', justifyContent: 'center' },
  campo: { minHeight: 54, borderWidth: 2, borderColor: C.borde, borderRadius: 14, paddingHorizontal: 16, fontFamily: F[500], fontSize: 18, color: C.tinta, backgroundColor: C.blanco },
  redondo: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  entre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  caja: { backgroundColor: C.claro, borderRadius: 18, padding: 16, gap: 10 },
});
