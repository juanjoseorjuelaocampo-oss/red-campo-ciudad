// Única lista de productos. `node catalogo.mjs` escribe ../CATALOGO.md y ../app/src/catalogo.json.
// Nada se bloquea. Nivel: 1 solo se configura; 2 también dice si tiene permiso; 3 permiso y frío.
// Producto: 'nombre | tipos | cómo se vende', y '| nivel' si es distinto al del grupo.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export const niveles={1:'Fresco',2:'Dice si tiene permiso',3:'Dice si tiene permiso y cómo va frío'};
export const catalogo=[
{id:'frutas',n:'Frutas',nivel:1,pide:'Madurez: verde, pintona o madura. Cuándo se corta. Cuánto aguanta.',p:[
'Aguacate | lorena, papelillo, hass, choquette, criollo | kilo, unidad',
'Banano | común, bocadillo, manzano | kilo, gajo, racimo',
'Naranja | valencia, tangelo, criolla | kilo, docena, bulto','Mandarina | arrayana, oneco, criolla | kilo, docena',
'Limón | tahití, pajarito, mandarino | kilo, malla','Lulo | de castilla, la selva | kilo, canasta',
'Mora | de castilla, sin espinas | libra, kilo, canastilla','Fresa | albión, monterrey, otra | libra, canastilla',
'Maracuyá | amarillo | kilo','Granadilla | común | kilo, unidad','Gulupa | común | kilo','Curuba | larga, redonda | kilo',
'Piña | oro miel, manzana, perolera | unidad, kilo','Papaya | maradol, hawaiana, criolla | unidad, kilo',
'Mango | tommy, de azúcar, hilacha, común | kilo, unidad','Guayaba | pera, común, blanca | kilo','Guanábana | común | kilo, unidad',
'Tomate de árbol | rojo, amarillo | kilo','Uchuva | con capacho, sin capacho | libra, canastilla','Uva | isabella, otra | kilo, canasta',
'Melón | cantalupo, otro | unidad, kilo','Sandía | con semilla, sin semilla, baby | unidad, kilo','Pitaya | amarilla, roja | kilo, unidad',
'Zapote | costeño, común | unidad, kilo','Chirimoya | común | unidad, kilo','Anón | común | unidad','Borojó | común | unidad, kilo',
'Guama | común | unidad, atado','Mamoncillo | común | atado, kilo','Coco | seco, verde | unidad','Chontaduro | con semilla, sin semilla | kilo, racimo','Carambolo | común | kilo','Níspero | común | kilo, unidad','Badea | común | unidad']},
{id:'verduras',n:'Verduras',nivel:1,pide:'Tamaño. Cuándo se corta. Entera y sin picar.',p:[
'Tomate | chonto, milano, cherry, riñón | kilo, canastilla','Cebolla larga | junca, otra | atado, kilo','Cebolla cabezona | blanca, roja | kilo, bulto',
'Zanahoria | común, baby | kilo, atado','Lechuga | crespa verde, crespa morada, batavia, romana | unidad','Repollo | verde, morado | unidad, kilo',
'Espinaca | común, bogotana | atado, libra','Acelga | común | atado','Kale o col rizada | crespa, lisa | atado','Brócoli | común | unidad, kilo','Coliflor | común | unidad, kilo',
'Pimentón | rojo, verde, amarillo | kilo, unidad','Ají | dulce, pajarito, habanero | libra, bolsa','Pepino | cohombro, de guiso, europeo | kilo, unidad',
'Zapallo o ahuyama | común, bolo, candelaria | kilo, unidad','Calabacín | verde, amarillo | kilo','Habichuela | común, larga | kilo, libra',
'Berenjena | morada, rayada | kilo, unidad','Remolacha | común | kilo, atado','Rábano | rojo, blanco | atado','Apio | común | atado','Ajo | común | cabeza, libra',
'Cidra o papa de pobre | verde, blanca | kilo, unidad','Mazorca | amarilla, blanca | unidad, docena','Arveja en vaina | común | kilo','Fríjol en vaina | cargamanto, otro | kilo','Haba en vaina | común | kilo','Nabo | común | atado, kilo','Champiñón y orellana | champiñón, orellana | libra | 2']},
{id:'platano',n:'Plátano, yuca y papa',nivel:1,pide:'Tamaño. Lavada o con tierra. En el plátano: verde, pintón o maduro.',p:[
'Plátano | dominico, dominico hartón, hartón, guayabo | kilo, unidad, racimo','Yuca | chirosa, blanca, amarilla | kilo, bulto',
'Papa | parda, capira, única, otra | kilo, arroba, bulto','Papa criolla | amarilla | kilo, libra','Arracacha | amarilla, blanca | kilo','Ñame | espino, criollo | kilo',
'Ulluco | común | libra, kilo','Batata | morada, naranja, blanca | kilo','Mafafa o rascadera | común | kilo','Sagú o achira | raíz | kilo']},
{id:'huevos',n:'Huevos',nivel:2,pide:'Tamaño: B, A, AA, AAA, Jumbo o sin clasificar. Color. Cómo viven las aves. Fecha de postura.',p:[
'Huevo de gallina | rojo, blanco, de color; suelta en la finca, en galpón | por 6, por 12, cubeta de 30','Huevo de codorniz | común | por 12, por 24','Huevo de pata | común | unidad, por 6']},
{id:'granos',n:'Granos',nivel:1,pide:'Seco o verde. Fecha de cosecha. Limpio y escogido.',p:[
'Fríjol seco | cargamanto rojo, cargamanto blanco, bola roja, calima, caraota | libra, kilo, arroba','Maíz seco | amarillo, blanco, capio, pira | libra, kilo, arroba',
'Lenteja y garbanzo | común | libra, kilo','Arveja seca | verde, amarilla | libra, kilo','Maní con cáscara | común | libra, kilo','Soya | común | kilo','Cacao en grano seco | criollo, otro | kilo','Quinua en grano | común | libra, kilo']},
{id:'hierbas',n:'Hierbas y flores',nivel:1,pide:'Fresca, sin procesar. No se ofrecen como medicina.',p:[
'Cilantro | común, cimarrón | atado','Perejil | liso, crespo | atado','Albahaca | verde, morada | atado','Tomillo y laurel | común | atado','Orégano | común, orejón | atado','Romero | común | atado','Hierbabuena y menta | común | atado',
'Limoncillo | común | atado','Manzanilla | común | atado','Cidrón y toronjil | común | atado','Sábila | penca | unidad','Jengibre | común | libra, kilo','Cúrcuma | raíz | libra, kilo',
'Flores cortadas | girasol, cartucho, heliconia, rosa, otra | unidad, docena, ramo','Plantas en matera | aromática, ornamental, suculenta | unidad | 2']},
{id:'despensa',n:'Miel, panela y café',nivel:2,pide:'Fecha de empaque. Quién lo hizo. Peso neto.',p:[
'Miel de abejas | multifloral, de café, otra | botella, medio kilo, kilo | 1','Polen y propóleo | puro | frasco | 1','Panela | redonda, cuadrada, pulverizada | unidad, libra, kilo',
'Café | pergamino seco, tostado en grano, molido | libra, media libra','Chocolate de mesa | amargo, con panela | libra, pastilla','Mermelada | mora, piña, guayaba, otra | frasco','Bocadillo y manjar | guayaba, otro | unidad, libra',
'Arepas | maíz blanco, maíz amarillo, choclo | paquete','Pulpa de fruta congelada | mora, lulo, maracuyá, guanábana, otra | bolsa | 3','Encurtidos y ají preparado | común | frasco','Pan y amasijos | pandebono, almojábana, pan de maíz, otro | unidad, paquete']},
{id:'lacteos',n:'Leche y quesos',nivel:3,pide:'Pasteurizado o no. Fecha de elaboración. Peso. Si tiene permiso. Cómo va frío.',p:[
'Leche | cruda, pasteurizada; de vaca, de cabra | litro','Queso | campesino, cuajada, doble crema, quesillo, costeño, pera, madurado | libra, kilo, unidad','Yogur y kumis | natural, con fruta | vaso, litro','Mantequilla | con sal, sin sal | libra','Suero costeño | común | frasco','Arequipe | común | frasco']},
{id:'carnes',n:'Carnes y pescado',nivel:3,pide:'Dónde se sacrificó. Fecha. Refrigerada o congelada. Si tiene permiso. Cómo va frío.',p:[
'Res | para asar, para sudar, molida, costilla, hueso, vísceras | libra, kilo','Cerdo | lomo, pierna, costilla, tocino, chuleta | libra, kilo','Pollo | entero, pechuga, pernil, alas, menudencias | unidad, libra, kilo','Gallina | criolla, de galpón | unidad, media',
'Cordero y cabra | pierna, costilla, otra | kilo','Conejo | entero | unidad, kilo','Pato y pavo | entero | unidad, kilo','Trucha | entera, abierta, filete | kilo, unidad','Tilapia y cachama | entera, filete | kilo, unidad','Embutidos | chorizo, longaniza, morcilla | paquete, libra']}];
for(const g of catalogo)g.p=g.p.map(x=>{const[n,t,u,v]=x.split(' | ');return{n,t,u,nivel:Number(v)||g.nivel}});
export const total=catalogo.reduce((s,g)=>s+g.p.length,0);
export const huevo=[['B',46,52.9],['A',53,59.9],['AA',60,66.9],['AAA',67,77.9]];
if(import.meta.url===pathToFileURL(process.argv[1]).href){
const nombres=catalogo.flatMap(g=>g.p.map(p=>p.n));
if(new Set(nombres).size!==nombres.length||catalogo.some(g=>g.p.some(p=>!p.n||!p.t||!p.u||!niveles[p.nivel])))throw Error('Producto repetido o incompleto');
const kg=g=>(g*30/1000).toFixed(1).replace('.',',');
fs.writeFileSync('../CATALOGO.md',`# Catálogo de productos

${total} productos en ${catalogo.length} grupos. Se cambia en \`diseno/catalogo.mjs\`, no aquí.

Los tipos y nombres son una primera lista: falta que los campesinos digan cuáles usan y cuáles faltan. Todo producto tiene además "otro tipo, escribirlo".

## Todo se puede ofrecer
Ningún grupo está bloqueado ni espera aprobación. Cambia lo que la app pregunta, y **el comprador ve las respuestas antes de pedir**.

| Grupo | Qué responde el campesino |
|---|---|
| **1. ${niveles[1]}** | Tipo, cantidad, precio y foto |
| **2. ${niveles[2]}** | Lo mismo, y si tiene permiso sanitario |
| **3. ${niveles[3]}** | Lo mismo, si tiene permiso y cómo lo mantiene frío. En carnes, también dónde se sacrificó |

## Qué se configura siempre
Tipo, cómo se vende, precio, cantidad disponible, foto real, cuándo se corta o se hizo, y cuánto aguanta. El precio es por la medida escogida: kilo, atado, cubeta.

## Tamaños del huevo
| Tamaño | Peso de cada huevo | 30 huevos juntos, sin la cubeta |
|---|---|---|
| C | menos de 46 g | menos de ${kg(46)} kg |
${huevo.map(([n,a,b])=>`| ${n} | ${String(a).replace('.',',')} a ${String(b).replace('.',',')} g | ${kg(a)} a ${kg(b)} kg, más o menos |`).join('\n')}
| Jumbo | 78 g o más | desde ${kg(78)} kg |

El peso de la cubeta es una ayuda, no una clasificación: puede esconder tamaños mezclados. Si no están separados se ofrecen como **"sin clasificar"**. Los pesos vienen de notas sobre la norma NTC 1240; falta comprobarlos en el texto oficial.

${catalogo.map(g=>`## ${g.n}\n**${niveles[g.nivel]}.** También se pide: ${g.pide}\n\n| Producto | Tipos | Cómo se vende |\n|---|---|---|\n${g.p.map(p=>`| ${p.n}${p.nivel!==g.nivel?` (${niveles[p.nivel].toLowerCase()})`:''} | ${p.t} | ${p.u} |`).join('\n')}`).join('\n\n')}

## No se puede ofrecer
Animales vivos, carne de monte, plantas o animales silvestres, licor, tabaco, remedios y productos que prometan curar.

## Qué encontré en las normas
No es asesoría legal; hay que confirmarlo con la Secretaría de Salud, el ICA o el Invima antes de vender.

- **Frutas, hortalizas, granos y miel:** la [Resolución 3168 de 2015](https://normograma.invima.gov.co/compilacion/docs/resolucion_minsaludps_3168_2015.htm) los nombra entre los que no necesitan registro, permiso ni notificación si no se transforman.
- **Huevos:** no aparecen nombrados en esa lista, y la [Resolución 719 de 2015](https://normograma.invima.gov.co/compilacion/docs/resolucion_minsaludps_0719_2015.htm) los pone en riesgo alto. Hay que preguntar qué necesita una finca pequeña.
- **Queso fresco, yogur, mantequilla y leche:** riesgo alto en esa misma resolución.
- **Arepas y pulpa de fruta:** riesgo medio. **Panela y mermelada:** riesgo bajo. Bajo no significa libre de trámites.
- **Leche cruda:** el [Decreto 1880 de 2011](https://normograma.invima.gov.co/compilacion/docs/decreto_1880_2011.htm) pide inscribirse ante la autoridad sanitaria, predio registrado en el ICA y certificado libre de brucelosis y tuberculosis.
- **Carnes y pollo:** el [Decreto 1500 de 2007](https://normograma.invima.gov.co/compilacion/docs/decreto_1500_2007.htm) organiza las plantas de beneficio y la cadena de frío, y también cubre las aves. No se leyó completo. La app no revisa los permisos: quien vende responde por ellos.
- **Pescado, embutidos y plantas en matera:** no los revisé.
`);fs.writeFileSync('../app/src/catalogo.json',JSON.stringify(catalogo.map(({id,n,nivel,p})=>({id,n,nivel,p})),null,1));
console.log(total,'productos')}
