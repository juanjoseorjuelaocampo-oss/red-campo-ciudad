import datos from './catalogo.json';

export type Producto = { n: string; t: string; u: string; nivel: number };
export type Grupo = { id: string; n: string; nivel: number; p: Producto[] };
export const catalogo = datos as Grupo[];
export const DIBUJO: Record<string, string> = { frutas: '🍊', verduras: '🥕', platano: '🍌', huevos: '🥚', granos: '🫘', hierbas: '🌿', despensa: '🍯', lacteos: '🧀', carnes: '🥩' };
export const buscar = (nombre: string) => { for (const g of catalogo) { const p = g.p.find((x) => x.n === nombre); if (p) return { grupo: g, producto: p }; } };
export const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
