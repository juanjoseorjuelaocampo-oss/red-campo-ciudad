import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useYo } from '../datos.tsx';
import { MOTIVOS, nombreFinca } from '../reglas.ts';
import { Boton, Caja, Fichas, Pantalla, T } from '../ui.tsx';

/** La usan la finca, con lo suyo, y el promotor. */
export default function Parar() {
  const { oferta } = useLocalSearchParams<{ oferta: string }>();
  const { estado, yo, id, hacer } = useYo();
  const [motivo, setMotivo] = useState<string>();
  const o = estado.ofertas[oferta];
  if (!yo || !o || (yo.rol !== 'promotor' && o.finca !== id)) return <Redirect href="/" />;
  const parar = async () => { if (motivo && await hacer({ tipo: 'parar', oferta, motivo })) router.back(); };
  return (
    <Pantalla titulo={`Parar ${[o.producto, o.variedad].filter(Boolean).join(', ')}`} sub={nombreFinca(estado, o.finca)} volver="Atrás"
      pie={<Boton apagado={!motivo} onPress={parar}>Parar y avisar</Boton>}>
      <Fichas titulo="¿Qué pasa?" opciones={yo.rol === 'promotor' ? MOTIVOS : MOTIVOS.slice(0, 2)} valor={motivo} onCambio={setMotivo} />
      <Caja aviso={motivo === MOTIVOS[0]}><T p={700}>Al pararlo:</T><T>Nadie más lo puede comprar. A quien ya lo pidió no le llega ni lo paga.</T>
        {motivo === MOTIVOS[0] ? <T>A quien lo recibió en las últimas dos semanas le sale el aviso de no consumirlo.</T> : null}
        <T>{yo.rol === 'promotor' ? 'Después lo puedes volver a abrir.' : 'Solo el promotor lo puede volver a abrir.'}</T></Caja>
      <T>El aviso sale cuando cada quien abra la app con señal. Si es urgente, llama.</T>
    </Pantalla>
  );
}
