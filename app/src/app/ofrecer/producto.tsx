import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { buscar } from '../../catalogo.ts';
import { nuevoId, useYo } from '../../datos.tsx';
import { tomarFoto, verFoto } from '../../fotos.ts';
import type { Dibujo } from '../../icono.tsx';
import { semanaEn } from '../../reglas.ts';
import { Boton, Caja, Campo, Cuadros, MasMenos, Preguntas, Retrato, T, cuanto, elDia, mayus, plata, type Pregunta } from '../../ui.tsx';

const TAMANOS: Record<string, string> = { B: '46 a 52 gramos', A: '53 a 59 gramos', AA: '60 a 66 gramos', AAA: '67 a 77 gramos', Jumbo: '78 gramos o más', Mezclados: 'Sin clasificar' };

export default function ProductoNuevo() {
  const { oferta, nombre } = useLocalSearchParams<{ oferta?: string; nombre?: string }>();
  const { estado, yo, hacer } = useYo();
  const ya = oferta ? estado.ofertas[oferta] : undefined;
  const hallado = buscar(ya?.producto ?? nombre ?? '');
  const p = hallado?.producto, carne = hallado?.grupo.id === 'carnes', huevo = p?.n === 'Huevo de gallina';
  const grupos = (p?.t ?? '').split('; ').map((g) => g.split(', '));
  const medidas = (p?.u ?? '').split(', ');
  const [escoge, setEscoge] = useState<string[]>(grupos.map((g) => (g.length === 1 ? g[0] : '')));
  const [otro, setOtro] = useState('');
  const [tamano, setTamano] = useState('');
  const [medida, setMedida] = useState(ya?.medida ?? medidas[0]);
  const [precio, setPrecio] = useState(ya ? String(ya.precio) : '');
  const [cantidad, setCantidad] = useState(ya ? String(ya.cantidad) : '');
  const [dura, setDura] = useState(ya?.dura ?? 'Normal');
  const [permiso, setPermiso] = useState(ya?.permiso === undefined ? '' : ya.permiso ? 'Sí' : 'Todavía no');
  const [frio, setFrio] = useState(ya?.frio ?? ''), [sacrificio, setSacrificio] = useState(ya?.sacrificio ?? '');
  const [foto, setFoto] = useState(ya?.foto), [avisoFoto, setAvisoFoto] = useState('');
  // Por semanas: la cosecha no avisa el día exacto. 0 es esta semana.
  const ahora = Date.now(), cual = (d: string) => Math.max(0, Math.round((Date.parse(d) - Date.parse(semanaEn(ahora, 0).desde)) / 604800000 - 0.4));
  const [empieza, setEmpieza] = useState(ya?.desde ? cual(ya.desde) : 0), [acaba, setAcaba] = useState(ya?.hasta ? cual(ya.hasta) : undefined);
  if (yo?.rol !== 'campesino' || !p) return <Redirect href="/" />;

  const variedad = ya ? ya.variedad : [huevo && tamano && (tamano === 'Mezclados' ? 'tamaños mezclados' : `tamaño ${tamano}`), ...escoge.map((x) => (x === 'otro' ? otro.trim() : x === 'común' ? '' : x))].filter(Boolean).join(', ');
  const tomar = async () => { const id = nuevoId(), r = await tomarFoto(id); setAvisoFoto(r.aviso ?? ''); if (r.ok) setFoto(id); };
  const guardar = async (cuantos = Number(cantidad)) => {
    if (await hacer({ tipo: 'oferta', id: ya?.id ?? nuevoId(), producto: p.n, variedad, medida, precio: Number(precio) || ya?.precio || 0, cantidad: cuantos, dura, foto,
      ...(empieza > 0 && { desde: semanaEn(ahora, empieza).desde }), ...(acaba !== undefined && { hasta: semanaEn(ahora, Math.max(empieza, acaba)).hasta }),
      ...(p.nivel > 1 && { permiso: permiso === 'Sí' }), ...(p.nivel === 3 && { frio }), ...(carne && { sacrificio }) })) router.dismissTo('/finca');
  };
  const elige = (corto: string, icono: Dibujo, pregunta: string, opciones: Parameters<typeof Cuadros>[0]['opciones'], valor: string, pon: (v: string) => void): Pregunta => ({
    corto, icono, pregunta, toca: true, dato: valor && mayus(valor), ver: (sigue) => <Cuadros titulo={pregunta} opciones={opciones} valor={valor} onCambio={(v) => { pon(v); sigue(); }} /> });
  const cadaUno = medida.replace(/^por /, 'paquete de '), hasta = Math.max(empieza, acaba ?? 0);
  const lista: Pregunta[] = [
    ...(!ya && huevo ? [{ ...elige('Tamaño', 'mata', '¿De qué tamaño son?', Object.entries(TAMANOS).map(([n, que]) => [undefined, n, que]), tamano, setTamano) }] : []),
    ...(ya ? [] : grupos.flatMap((g, i): Pregunta[] => {
      if (g.length < 2) return [];
      const pon = (v: string) => setEscoge(escoge.map((x, j) => (i === j ? v : x)));
      if (huevo) return [elige(['Color', 'Las gallinas viven'][i], 'mata', ['¿De qué color son?', '¿Cómo viven las gallinas?'][i], g.map((x) => [undefined, x]), escoge[i], pon)];
      const pregunta = i ? '¿Y además?' : '¿Cuál es?';
      return [{ corto: i ? 'Además' : 'Cuál', icono: 'mata', pregunta, toca: escoge[i] !== 'otro', dato: mayus(escoge[i] === 'otro' ? otro.trim() : escoge[i]), ver: (sigue) => <>
        <Cuadros titulo={pregunta} opciones={[...g.filter((x) => !x.startsWith('otr')), 'otro'].map((x) => [undefined, x])} valor={escoge[i]} onCambio={(v) => { pon(v); if (v !== 'otro') sigue(); }} />
        {escoge[i] === 'otro' ? <Campo titulo="¿Cómo le dicen?" value={otro} onChangeText={setOtro} maxLength={40} autoFocus /> : null}</> }];
    })),
    ...(medidas.length > 1 ? [elige('Se vende por', 'peso', '¿Cómo lo vendes?', medidas.map((m) => [['kilo', 'libra', 'arroba', 'medio kilo', 'media libra'].includes(m) ? 'peso' : 'caja', m]), medida,
      // El precio de un kilo no sirve para un bulto.
      (v) => { if (v !== medida) { setPrecio(''); setCantidad(''); } setMedida(v); })] : []),
    { corto: 'Lo que recibes', icono: 'plata', pregunta: `¿Cuánto recibes por ${cadaUno}?`, dato: Number(precio) ? `${plata(Number(precio))} por ${cadaUno}` : undefined,
      ver: () => <Campo solo titulo={`Cuánto recibes por ${cadaUno}`} value={precio && plata(Number(precio))} onChangeText={(v) => setPrecio(v.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" placeholder="$" /> },
    { corto: 'Lo que tienes', icono: 'caja', pregunta: `¿Cuánto tienes, en ${cuanto(2, medida).slice(2)}?`, dato: Number(cantidad) ? cuanto(Number(cantidad), medida) : undefined,
      ver: () => <Campo solo titulo={`Cuánto tienes, en ${cuanto(2, medida).slice(2)}`} value={cantidad} onChangeText={(v) => setCantidad(v.replace(/\D/g, '').slice(0, 5))} keyboardType="number-pad" placeholder="0" /> },
    ...(p.nivel === 3 ? [elige('Cómo va frío', 'frio', '¿Cómo lo mandas frío?', [['frio', 'Con hielo'], ['ojo', 'No tengo cómo']], frio, setFrio)] : []),
    ...(carne ? [elige('Dónde se sacrificó', 'punto', '¿Dónde se sacrificó?', [['listo', 'Planta autorizada'], ['punto', 'Otro lugar']], sacrificio, setSacrificio)] : []),
    ...(p.nivel > 1 ? [elige('Permiso sanitario', 'listo', '¿Tienes permiso sanitario?', [['listo', 'Sí'], ['ojo', 'Todavía no']], permiso, setPermiso)] : []),
    { corto: 'Foto', icono: 'foto', pregunta: 'Tómale una foto', dato: foto ? 'Foto lista' : Platform.OS === 'web' ? 'Sin foto' : undefined, ver: () => <>
      {foto ? <Image source={{ uri: verFoto(foto) }} accessibilityLabel={`Foto de ${p.n}`} style={{ width: '100%', height: 240, borderRadius: 16 }} /> : null}
      <Boton suave icono="foto" onPress={tomar}>{foto ? 'Tomar otra foto' : 'Abrir la cámara'}</Boton>
      {avisoFoto ? <T p={700}>{avisoFoto}</T> : null}</> },
    { corto: 'Está lista', icono: 'dia', pregunta: '¿Cuándo está lista?', luego: true, dato: empieza ? `Desde el ${elDia(semanaEn(ahora, empieza).desde)}` : 'Ya', ver: (sigue) => <>
      <Cuadros titulo="¿Cuándo está lista?" opciones={[['listo', 'Ya'], ['dia', 'Más adelante']]} valor={empieza ? 'Más adelante' : 'Ya'} onCambio={(v) => { setEmpieza(v === 'Ya' ? 0 : empieza || 1); if (v === 'Ya') sigue(); }} />
      {empieza ? <MasMenos valor={empieza} texto={`Desde el ${elDia(semanaEn(ahora, empieza).desde)}`} onCambio={setEmpieza} max={52} /> : null}</> },
    { corto: 'Hay hasta', icono: 'repetir', pregunta: '¿Hasta cuándo hay?', luego: true, dato: acaba === undefined ? 'Todo el año' : `Hasta el ${elDia(semanaEn(ahora, hasta).hasta)}`, ver: (sigue) => <>
      <Cuadros titulo="¿Hasta cuándo hay?" opciones={[['repetir', 'Todo el año'], ['dia', 'Se acaba']]} valor={acaba === undefined ? 'Todo el año' : 'Se acaba'} onCambio={(v) => { setAcaba(v === 'Se acaba' ? Math.max(empieza, acaba ?? empieza + 3) : undefined); if (v !== 'Se acaba') sigue(); }} />
      {acaba === undefined ? null : <MasMenos valor={hasta} texto={`Hasta el ${elDia(semanaEn(ahora, hasta).hasta)}`} onCambio={setAcaba} max={104} />}</> },
    { ...elige('Cuánto aguanta', 'mata', '¿Cuánto aguanta?', ['Poco', 'Normal', 'Mucho'].map((x) => [undefined, x]), dura, setDura), luego: true },
  ];
  return (
    <Preguntas lista={lista} empieza={ya ? '' : undefined} titulo={ya ? p.n : '¿Quedó bien?'}
      encima={ya ? null : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: -6 }}><Retrato nombre={p.n} t={30} /><T t={18} p={700}>{[p.n, variedad].filter(Boolean).join(', ')}</T></View>}
      pie={<><Boton apagado={lista.some((x) => !x.dato)} onPress={() => guardar()}>{ya ? 'Guardar' : 'Agregar a mi oferta'}</Boton>
        {ya && ya.cantidad > 0 ? <Boton enlace onPress={() => guardar(0)}>Dejar de ofrecerlo</Boton> : null}</>}>
      {ya?.variedad ? <T t={18}>{mayus(ya.variedad)}</T> : null}
      {ya?.parada ? <Caja aviso><T p={700}>{`Este producto está parado. ${ya.parada}.`}</T><T>El promotor puede volver a abrir la venta.</T></Caja>
        : ya ? <Boton suave icono="ojo" onPress={() => router.push({ pathname: '/parar', params: { oferta: ya.id } })}>Salió malo: parar y avisar</Boton> : null}
      {p.nivel > 1 ? <T>El comprador ve lo que declaras. Tú respondes por lo que vendes.</T> : null}
    </Preguntas>
  );
}
