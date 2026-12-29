// En el navegador no se puede pasar de un celular a otro: queda el archivo.
import type { Avisos, Busqueda } from './cerca.ts';

export type { Paso, Vecino } from './cerca.ts';
export const hayCerca = () => false;
export function buscar(_nombre: string, _texto: () => Promise<string>, _avisa: Avisos): Busqueda { throw new Error('No disponible en el navegador.'); }
