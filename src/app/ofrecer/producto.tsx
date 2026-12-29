import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Platform } from 'react-native';
import { buscar } from '../../catalogo.ts';
import { nuevoId, useYo } from '../../datos.tsx';
import { tomarFoto, verFoto } from '../../fotos.ts';
import { semanaEn } from '../../reglas.ts';
import { Boton, Caja, Campo, Fichas, MasMenos, Pantalla, T, cuanto, elDia } from '../../ui.tsx';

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
  const faltan = [
    !ya && escoge.some((x) => !x) && 'cuál es', !ya && escoge.includes('otro') && !otro.trim() && 'cuál es', !ya && huevo && !tamano && 'el tamaño',
    !Number(precio) && 'el precio', !Number(cantidad) && 'cuánto tienes', p.nivel > 1 && !permiso && 'si tienes permiso', p.nivel === 3 && !frio && 'cómo va frío', carne && !sacrificio && 'dónde se sacrificó',
    Platform.OS !== 'web' && !foto && 'la foto'].filter(Boolean);

  const tomar = async () => { const id = nuevoId(), r = await tomarFoto(id); setAvisoFoto(r.aviso ?? ''); if (r.ok) setFoto(id); };
  const guardar = async (cuantos = Number(cantidad)) => {
    if (await hacer({ tipo: 'oferta', id: ya?.id ?? nuevoId(), producto: p.n, variedad, medida, precio: Number(precio), cantidad: cuantos, dura, foto,
      ...(empieza > 0 && { desde: semanaEn(ahora, empieza).desde }), ...(acaba !== undefined && { hasta: semanaEn(ahora, Math.max(empieza, acaba)).hasta }),
      ...(p.nivel > 1 && { permiso: permiso === 'Sí' }), ...(p.nivel === 3 && { frio }), ...(carne && { sacrificio }) })) router.dismissTo('/finca');
  };
  return (
    <Pantalla titulo={p.n} sub={ya?.variedad} volver="Atrás" pie={<>
      {faltan.length ? <T t={15}>{`Falta: ${[...new Set(faltan)].join(', ')}.`}</T> : null}
      <Boton apagado={faltan.length > 0} onPress={() => guardar()}>{ya ? 'Guardar' : 'Agregar a mi oferta'}</Boton>
      {ya && ya.cantidad > 0 ? <Boton suave onPress={() => guardar(0)}>Dejar de ofrecerlo</Boton> : null}</>}>
      {ya?.parada ? <Caja aviso><T p={700}>{`Este producto está parado. ${ya.parada}.`}</T><T>El promotor puede volver a abrir la venta.</T></Caja>
        : ya ? <Boton suave onPress={() => router.push({ pathname: '/parar', params: { oferta: ya.id } })}>Salió malo: parar y avisar</Boton> : null}
      {!ya && huevo ? <><Fichas titulo="Tamaño" opciones={Object.keys(TAMANOS)} valor={tamano} onCambio={setTamano} />
        <T>{tamano ? TAMANOS[tamano] : '¿No sabes? Pesa 30 sin la cubeta. Si dan cerca de 1,9 kilos, casi todos son AA.'}</T></> : null}
      {ya ? null : grupos.map((g, i) => g.length > 1 ? <Fichas key={i} titulo={huevo ? ['Color', 'Las gallinas viven'][i] : i ? 'Y además' : '¿Cuál es?'} opciones={huevo ? g : [...g.filter((x) => !x.startsWith('otr')), 'otro']} valor={escoge[i]} onCambio={(v) => setEscoge(escoge.map((x, j) => (i === j ? v : x)))} /> : null)}
      {!ya && escoge.includes('otro') ? <Campo titulo="¿Cómo le dicen?" value={otro} onChangeText={setOtro} maxLength={40} /> : null}
      {medidas.length > 1 ? <Fichas titulo="¿Cómo lo vendes?" opciones={medidas} valor={medida} onCambio={setMedida} /> : null}
      <Caja><Campo titulo={`Cuánto recibes por ${medida.replace(/^por /, '')}`} value={precio} onChangeText={(v) => setPrecio(v.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" placeholder="Pesos, sin puntos" />
        <Campo titulo={`Cuánto tienes, en ${cuanto(2, medida).slice(2)}`} value={cantidad} onChangeText={(v) => setCantidad(v.replace(/\D/g, '').slice(0, 5))} keyboardType="number-pad" /></Caja>
      <Fichas titulo="¿Cuándo está lista?" opciones={['Ya', 'Más adelante']} valor={empieza ? 'Más adelante' : 'Ya'} onCambio={(v) => setEmpieza(v === 'Ya' ? 0 : empieza || 1)} />
      {empieza ? <MasMenos valor={empieza} texto={`Desde el ${elDia(semanaEn(ahora, empieza).desde)}`} onCambio={setEmpieza} max={52} /> : null}
      <Fichas titulo="¿Hasta cuándo hay?" opciones={['Todo el año', 'Se acaba']} valor={acaba === undefined ? 'Todo el año' : 'Se acaba'} onCambio={(v) => setAcaba(v === 'Se acaba' ? Math.max(empieza, acaba ?? empieza + 3) : undefined)} />
      {acaba === undefined ? null : <MasMenos valor={Math.max(empieza, acaba)} texto={`Hasta el ${elDia(semanaEn(ahora, Math.max(empieza, acaba)).hasta)}`} onCambio={setAcaba} max={104} />}
      <Fichas titulo="¿Cuánto aguanta?" opciones={['Poco', 'Normal', 'Mucho']} valor={dura} onCambio={setDura} />
      {p.nivel === 3 ? <Fichas titulo="¿Cómo lo mandas frío?" opciones={['Con hielo', 'No tengo cómo']} valor={frio} onCambio={setFrio} /> : null}
      {carne ? <Fichas titulo="¿Dónde se sacrificó?" opciones={['Planta autorizada', 'Otro lugar']} valor={sacrificio} onCambio={setSacrificio} /> : null}
      {p.nivel > 1 ? <><Fichas titulo="¿Tienes permiso sanitario?" opciones={['Sí', 'Todavía no']} valor={permiso} onCambio={setPermiso} /><T>El comprador ve estas respuestas. Tú respondes por lo que vendes.</T></> : null}
      {foto ? <Image source={{ uri: verFoto(foto) }} accessibilityLabel={`Foto de ${p.n}`} style={{ width: '100%', height: 200, borderRadius: 16 }} /> : null}
      <Boton suave onPress={tomar}>{foto ? 'Tomar otra foto' : 'Tomar la foto'}</Boton>
      {avisoFoto ? <T p={700}>{avisoFoto}</T> : null}
    </Pantalla>
  );
}
