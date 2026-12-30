import { View } from 'react-native';
import { Pantalla, T } from '../ui.tsx';

/** Quién responde por los datos y dónde escribirle. FALTA llenarlo antes de usar la app con gente: la ley lo pide. */
const RESPONSABLE = '';

// Borrador sin revisar por abogado. Si cambia lo que se guarda o quién lo ve, se sube CONDICIONES en nueva.tsx.
const PUNTOS: [string, string][] = [
  ['Qué guardamos', 'Tu nombre, tu celular, dónde recibes, dónde queda la finca, tus pedidos, si ya se pagaron y las fotos que tomas. No guardamos plata, claves ni cuentas de banco. Si entras con Google, guardamos una marca para reconocerte, no tu correo.'],
  ['Para qué', 'Solo para vender, llevar, entregar y arreglar problemas. No los vendemos ni ponemos publicidad.'],
  ['Quién los ve', 'Tu celular y tu dirección, solo quienes participan en tu pedido, hasta que todo quede pagado o el viaje no salga. Los líderes de tu comunidad ven nombres, celulares y pagos para ayudar. El nombre de los líderes, de las fincas y de quienes llevan lo ven todos en la comunidad, y cualquiera se puede unir. Fuera de ella solo se ve su nombre, la zona y cuántos son.'],
  ['Tu ubicación', 'El transportador escoge si comparte por dónde va, y para al terminar: la ven quienes esperan ese viaje, y los líderes más o menos. Dónde queda tu casa, si la marcas, solo lo ve quien te lleva el pedido. Dónde queda la finca, el punto exacto, solo lo ve quien va a recoger allá. Los demás transportadores y los líderes ven la zona, de unos 2 kilómetros.'],
  ['Si le pasas datos a un vecino', 'Van cerrados: el vecino los lleva, pero no los puede leer.'],
  ['Puedes borrarlos', 'En Cuenta, «Borrar la cuenta». Quedan las cuentas de los viajes sin tu nombre. Las copias del servidor pueden tardar hasta 30 días en desaparecer.'],
  ['Puedes decir que no', 'Tu nombre y tu celular los cambias en Cuenta. Pide ver, corregir o borrar lo demás cuando quieras. Dar el celular es opcional.'],
];

export default function Privacidad() {
  return <Pantalla titulo="Qué hacemos con tus datos" volver="Atrás">
    {PUNTOS.map(([t, d]) => <View key={t}><T t={18} p={700}>{t}</T><T>{d}</T></View>)}
    {RESPONSABLE ? <View><T t={18} p={700}>Quién responde</T><T>{RESPONSABLE}</T></View> : null}
  </Pantalla>;
}
