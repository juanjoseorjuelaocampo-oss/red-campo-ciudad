import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useDatos } from '../datos.tsx';
import { Boton, Campo, Cuadros, Pantalla } from '../ui.tsx';
import { INICIO, PAPEL } from './index.tsx';
import { CONDICIONES, Condiciones, ROLES } from './nueva.tsx';

/** Suma un papel a una cuenta de este celular. No necesita señal. */
export default function Papel() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { estado, mias, entrar, hacer } = useDatos();
  const p = mias.includes(id) ? estado.personas[id] : undefined;
  const faltan = Object.keys(ROLES).filter((k) => ROLES[k] !== 'promotor' && !p?.roles.includes(ROLES[k]));
  const [quiere, setQuiere] = useState(faltan[0]), [nombre, setNombre] = useState('');
  const [lee, setLee] = useState(false), [creando, setCreando] = useState(false);
  // Al guardar ya no falta el papel: sin `creando` se saldría antes de llegar a su inicio.
  if (!p || p.roles.includes('promotor') || (!faltan.length && !creando)) return <Redirect href="/" />;
  const rol = ROLES[quiere];
  // Quien nació como finca tiene el nombre de la finca en `nombre`: falta el suyo.
  const pide = rol === 'campesino' ? 'Nombre de la finca' : p.roles.includes('campesino') && !p.finca ? 'Tu nombre' : undefined;
  if (!lee) return (
    <Pantalla titulo="¿Qué más quieres hacer?" volver="Atrás" pie={<Boton apagado={!!pide && !nombre.trim()} onPress={() => setLee(true)}>Continuar</Boton>}>
      <Cuadros titulo="Quiero" opciones={faltan.map((k) => [PAPEL[ROLES[k]], k])} valor={quiere} onCambio={(v) => { setQuiere(v); setNombre(''); }} />
      {pide ? <Campo titulo={pide} value={nombre} onChangeText={setNombre} maxLength={40} /> : null}
    </Pantalla>
  );
  const sumar = async () => {
    setCreando(true);
    if (await hacer({ tipo: 'papel', rol, ...(pide && { nombre }), condiciones: CONDICIONES }, id)) { entrar(id, rol); router.dismissTo('/'); router.push(INICIO[rol]); } else setCreando(false);
  };
  return <Condiciones rol={rol} ocupado={creando} onAceptar={sumar} onAtras={() => setLee(false)} />;
}
