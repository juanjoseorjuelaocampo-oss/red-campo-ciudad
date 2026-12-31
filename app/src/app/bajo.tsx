import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { ruta } from '../caminos.ts';
import { useYo } from '../datos.tsx';
import type { Dibujo } from '../icono.tsx';
import { APRENDE, CIFRAS, cobrados, cuentas, diaSemana, enFecha, entrega, estaCerrada, hoy, minimo, proximos, sugerido } from '../reglas.ts';
import { Boton, C, Campo, Cuadros, Dias, Preguntas, T, comoDia, diaCorto, mayus, plata, type Pregunta } from '../ui.tsx';

/** Cifras supuestas: cuántos pedidos caben. Se cambian cuando un transportador diga cuántos lleva. */
const CABEN: Record<string, number> = { Moto: 8, Carro: 15, Camioneta: 30 };
const EN: Record<string, Dibujo> = { Moto: 'moto', Carro: 'auto', Camioneta: 'carro' };

const PRECIOS = Array.from({ length: (CIFRAS.viaje - CIFRAS.base) / 5000 + 1 }, (_, i) => CIFRAS.base + i * 5000);
/** Cada palito es un precio, y su alto, cuántos pedidos hacen falta. Se toca o se arrastra; el precio también se puede escribir. */
function Barrita({ valor, onCambio }: { valor: number; onCambio: (v: number) => void }) {
  const [ancho, setAncho] = useState(1), n = PRECIOS.length;
  const en = valor ? Math.max(0, Math.min(n - 1, Math.round((valor - CIFRAS.base) / 5000))) : -1;
  const poner = (i: number) => { const p = PRECIOS[Math.max(0, Math.min(n - 1, i))]; if (p !== valor) onCambio(p); };
  const toca = (x: number) => { 'worklet'; scheduleOnRN(poner, Math.floor((x / ancho) * n)); };
  const gesto = useSimultaneousGestures(
    usePanGesture({ activeOffsetX: [-6, 6], failOffsetY: [-14, 14], onUpdate: (e: { x: number }) => { 'worklet'; toca(e.x); } }),
    useTapGesture({ onDeactivate: (e: { x: number }) => { 'worklet'; toca(e.x); } }));
  return <GestureDetector gesture={gesto}>
    <View accessible accessibilityRole="adjustable" accessibilityLabel="Precio del viaje" accessibilityValue={{ text: valor ? plata(valor) : 'Sin escoger' }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => poner(en + (e.nativeEvent.actionName === 'increment' ? 1 : -1))} onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'flex-end', height: 88, paddingVertical: 4 }}>
      {PRECIOS.map((p, i) => <View key={p} style={{ flex: 1, alignItems: 'center' }}><View style={{ width: i === en ? 16 : 10, height: (minimo(p) - 3) * 10, borderRadius: 8, backgroundColor: i <= en ? C.azul : C.via }} /></View>)}</View></GestureDetector>;
}

export default function Bajo() {
  const { estado, yo, id, hacer } = useYo();
  const [dias, setDias] = useState<string[]>([]), [cobro, setCobro] = useState(''), [espera, setEspera] = useState(false), [caben, setCaben] = useState('');
  const rutas = useMemo(() => {
    const r: Record<string, { km: number; aprox: boolean }> = {};
    for (const dia of dias) {
      const fincas = new Set(Object.values(estado.ofertas).filter((o) => o.cantidad > 0 && !o.parada && enFecha(o, dia) && entrega(estado, o.finca, dia)).map((o) => o.finca));
      const lugares = [...fincas].flatMap((f) => estado.personas[f]?.lugar ?? []);
      if (lugares.length) r[dia] = ruta(lugares, Object.values(estado.caminos));
    }
    return r;
  }, [estado, dias]);
  if (yo?.rol !== 'transportador') return <Redirect href="/" />;
  // El día más largo manda: se cobra lo mismo en todos los escogidos.
  const largo = Object.values(rutas).sort((a, b) => b.km - a.km)[0], justo = largo ? sugerido(largo.km, estado) : 0;
  const ahora = Date.now(), valor = Number(cobro), bien = valor > 0 && valor <= CIFRAS.viaje;
  const opciones = proximos(ahora).map((d) => ({ ...comoDia(d), no: !!estado.salidas[d]?.transportador || estaCerrada(estado, d, ahora) }));
  // Quien baja seguido no tiene que marcar lo mismo cada semana: se mira lo de los últimos 14 días.
  const antes = Object.values(estado.salidas).filter((s) => s.transportador === id && s.id >= hoy(ahora - 14 * 86400000)).sort((a, b) => (a.id < b.id ? 1 : -1));
  const mismos = opciones.filter((o) => !o.no && antes.some((s) => diaSemana(s.id) === o.dia)).map((o) => o.v);
  const cupo = CABEN[caben] ?? Object.values(CABEN).find((n) => n === antes[0]?.cupo), pocos = bien && !!cupo && minimo(valor) > cupo;
  const lleva = Object.keys(CABEN).find((k) => CABEN[k] === cupo);
  const alerta = pocos ? <T p={700} accessibilityRole="alert">{`Con ese precio hacen falta ${minimo(valor)} pedidos y no te caben. Cobra menos.`}</T> : null;
  // Un día que ya tiene pedidos y todavía no tiene quien lo lleve.
  const esperan = dias.map((d) => ({ d, v: cuentas(estado, d) })).filter(({ v }) => v.sale && valor > v.valor).sort((a, b) => a.v.valor - b.v.valor)[0];
  const guardar = async () => {
    setEspera(true);
    for (const salida of [...dias].sort()) if (!await hacer({ tipo: 'tomar', salida, valor, ...(cupo && { cupo }), ...(rutas[salida] && !rutas[salida].aprox && { km: Math.max(1, Math.round(rutas[salida].km)) }) })) { setEspera(false); return; }
    router.back();
  };
  const lista: Pregunta[] = [
    { corto: 'Días', icono: 'dia', pregunta: '¿Qué días bajas?', dato: mayus([...dias].sort().map(diaCorto).join(', ')), ver: (_, resumen) => <>
      <Dias varios opciones={opciones} valor={dias} onCambio={(d) => setDias(dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d])} />
      {mismos.length && !dias.length ? <Boton suave icono="repetir" onPress={() => { setDias(mismos); setCobro(String(antes[0].valor ?? '')); resumen(); }}>Los mismos días de siempre</Boton> : null}</> },
    { corto: 'Pedidos que te caben', icono: 'caja', pregunta: '¿En qué bajas?', toca: true, dato: cupo ? `${lleva ? `${lleva}, ` : ''}${cupo} pedidos` : undefined, ver: (sigue) =>
      <Cuadros titulo="¿En qué bajas?" opciones={Object.entries(CABEN).map(([k, n]) => [EN[k], k, `Hasta ${n} pedidos`])} valor={lleva} onCambio={(v) => { setCaben(v); sigue(); }} /> },
    { corto: 'Cobras por viaje', icono: 'plata', pregunta: '¿Cuánto cobras por viaje?', dato: bien && !pocos ? plata(valor) : undefined, ver: () => <>
      <Campo solo autoFocus={false} titulo="¿Cuánto cobras por viaje?" value={cobro && plata(valor)} onChangeText={(v) => setCobro(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="$" />
      <Barrita valor={valor} onCambio={(v) => setCobro(String(v))} />
      {cobro ? null : <T>Toca la barra o escribe el precio.</T>}
      {pocos ? null : bien ? <T t={18} p={700}>{`Sale desde ${minimo(valor)} pedidos`}</T> : <T t={18} p={cobro ? 700 : 500}>{`Máximo ${plata(CIFRAS.viaje)}`}</T>}
      {alerta}
      {largo ? <>
        {valor === justo ? null : <Boton suave onPress={() => setCobro(String(justo))}>{`Cobrar ${plata(justo)}`}</Boton>}
        <T>{`${largo.aprox ? 'Más o menos' : 'Unos'} ${Math.round(largo.km)} km. ${cobrados(estado).length < APRENDE ? 'Sugerido' : 'Suelen cobrar'} ${plata(justo)}`}</T>
        <T t={14} c={C.gris}>Mapa: © OpenStreetMap</T></> : null}
      {bien && esperan ? <Boton suave onPress={() => setCobro(String(esperan.v.valor))}>{`Con ${plata(esperan.v.valor)} ya sale el ${diaCorto(esperan.d)}`}</Boton> : null}</> },
  ];
  return <Preguntas lista={lista} titulo="¿Quedó bien?" pie={<Boton apagado={lista.some((x) => !x.dato) || espera} onPress={guardar}>Listo</Boton>}>{alerta}</Preguntas>;
}
