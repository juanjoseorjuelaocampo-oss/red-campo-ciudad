import datos from './catalogo.json';

export type Producto = { n: string; t: string; u: string; nivel: number };
export type Grupo = { id: string; n: string; nivel: number; p: Producto[] };
export const catalogo = datos as Grupo[];
// Los nombres son los de `alimentos.ts`.
export const DIBUJO: Record<string, string> = { frutas: 'tangerine', verduras: 'carrot', platano: 'banana', huevos: 'egg', granos: 'sheaf-of-rice', hierbas: 'herb', despensa: 'honey-pot', lacteos: 'cheese-wedge', carnes: 'cut-of-meat' };
const PROPIO: Record<string, string> = {
  Aguacate: 'avocado', Banano: 'banana', Naranja: 'tangerine', Mandarina: 'tangerine', 'Limón': 'lemon', Fresa: 'strawberry', 'Piña': 'pineapple', Mango: 'mango', Uva: 'grapes', 'Melón': 'melon', 'Sandía': 'watermelon', Coco: 'coconut',
  Tomate: 'tomato', Zanahoria: 'carrot', Lechuga: 'leafy-green', Espinaca: 'leafy-green', Acelga: 'leafy-green', 'Kale o col rizada': 'leafy-green', 'Brócoli': 'broccoli', 'Ají': 'hot-pepper', Pepino: 'cucumber', Berenjena: 'eggplant', Mazorca: 'ear-of-corn',
  'Plátano': 'banana', Papa: 'potato', 'Papa criolla': 'potato', Batata: 'roasted-sweet-potato', 'Maíz seco': 'ear-of-corn', 'Maní con cáscara': 'peanuts', 'Flores cortadas': 'bouquet', 'Café': 'hot-beverage', 'Chocolate de mesa': 'chocolate-bar', 'Miel de abejas': 'honey-pot', 'Pan y amasijos': 'bread',
  Leche: 'glass-of-milk', Queso: 'cheese-wedge', Cerdo: 'bacon', Pollo: 'poultry-leg', Gallina: 'poultry-leg', Trucha: 'fish', Res: 'cut-of-meat', 'Cebolla cabezona': 'onion', 'Pimentón': 'bell-pepper', Ajo: 'garlic', 'Arveja en vaina': 'pea-pod', 'Fríjol seco': 'beans', Jengibre: 'ginger-root', 'Plantas en matera': 'seedling', 'Tilapia y cachama': 'fish',
};
// En estos grupos un dibujo sirve para todos. En los demás engañaría: una mora no es una naranja.
const DE_TODOS = ['huevos', 'granos', 'hierbas'];
export const dibujo = (nombre: string): string | undefined => { const g = buscar(nombre)?.grupo.id ?? ''; return PROPIO[nombre] ?? (DE_TODOS.includes(g) ? DIBUJO[g] : undefined); };
export const buscar = (nombre: string) => { for (const g of catalogo) { const p = g.p.find((x) => x.n === nombre); if (p) return { grupo: g, producto: p }; } };
export const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
