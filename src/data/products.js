// Мок-наборы товаров. Переключаются в Lab → Mock data.
// Картинки лежат в public/mock/<папка>/ (исходники: doc/moc). PNG — обработанная проекция (cutout), JPEG — исходники с PDP.

import { DESCRIPTION, LLM_RESULT, PARSER_DATA, SOURCE_URL } from './mock.js';
import { asset } from './asset.js';

const CM_PER_IN = 2.54;
const toIn = (cm) => Object.fromEntries(Object.entries(cm).map(([k, v]) => [k, String(Math.round((Number(v) / CM_PER_IN) * 100) / 100)]));
const dims = (o) => ({ depth: '0', width: '0', height: '0', length: '0', fixed: '0', ...o });

const zoccaiCm = dims({ width: '8.7' }); // как в doc/moc/earrings/info.txt: W 8.7cm
const braceletCm = dims({ width: '5' });
const watchCm = dims({ width: '4', height: '4' });
// диван: размеры на PDP в дюймах (83"W x 38"D x 36"H) — дюймы точные, cm пересчитаны
const sofaIn = dims({ width: '83', height: '36', depth: '38' });
const sofaCm = Object.fromEntries(Object.entries(sofaIn).map(([k, v]) => [k, String(Math.round(Number(v) * CM_PER_IN * 100) / 100)]));

export const PRODUCTS = [
  {
    id: 'zoccai',
    label: 'Zoccai earrings',
    name: 'Cercei Zoccai Damasco',
    externalId: 'ZZOR1045RRMADI',
    retailer: 'BBshop',
    category: 'earrings',
    tags: ['Female'],
    status: 'Approved',
    bpComments: ['There is only one dimension on the PDP'],
    cm: zoccaiCm,
    inch: toIn(zoccaiCm),
    parsed: { width: '8.7' },
    sourceUrl: SOURCE_URL,
    description: DESCRIPTION,
    llm: LLM_RESULT,
    parser: PARSER_DATA,
    images: [
      { id: 'e0p', src: asset('/mock/earrings/BBshop-9-ZZOR1045RRMADI-0.png'), ext: 'png', size: '627 × 800' },
      { id: 'e0', src: asset('/mock/earrings/BBshop-9-ZZOR1045RRMADI-0.jpeg'), ext: 'jpeg', size: '627 × 800', original: true },
    ],
    projections: {
      front: { src: asset('/mock/earrings/BBshop-9-ZZOR1045RRMADI-0.png'), size: '627 × 800' },
    },
  },
  {
    id: 'bracelet',
    label: 'David Yurman bracelet',
    name: 'Petite Initial Chain Bracelet',
    externalId: 'B18886DSSADIW',
    retailer: 'DavidYurman',
    category: 'bracelets',
    tags: ['Male'],
    status: 'ReadyForModeration',
    bpComments: [],
    cm: braceletCm,
    inch: toIn(braceletCm),
    parsed: { width: '5' },
    sourceUrl:
      'https://www.davidyurman.com/en-it/womens/bracelets/petite-initial-chain-bracelet-in-sterling-silver-with-diamond-w-B18886DSSADIW.html?dwvar_B18886DSSADIW_color=W&dwvar_B18886DSSADIW_metal=SS&dwvar_B18886DSSADIW_size=ONE%20SIZE&quantity=1',
    description: [
      'Variant: Sterling Silver with Diamond W',
      'Sterling silver',
      'Pavé-set diamonds, 0.02 total carat weight',
      'Initial, 7.6 x 11mm',
      'Chain, 1.5mm',
      'Lobster clasp',
      'Adjustable length, 6.5-7.5in',
      'Style #B18886DSSADIW',
      'UPC 192740542633',
    ],
    llm: [
      ['height', '0.0 mm'],
      ['width', '50.0 mm'],
      ['depth', '0.0 mm'],
      ['length', '0.0 mm'],
      ['category', 'Bracelets'],
      ['gender', 'Female'],
    ],
    parser: [
      ['Category', 'Bracelets'],
      ['Gender', 'Female'],
      ['Collection Url', 'https://www.davidyurman.com/en-it/womens/bracelets.html?start=0&sz=64'],
    ],
    images: [
      { id: 'b0p', src: asset('/mock/bracelet/DavidYurman_CA_FR-1013-b18886dssadiw-w-0.png'), ext: 'png', size: '1981 × 602' },
      { id: 'b0', src: asset('/mock/bracelet/DavidYurman_EN_IT-1013-b18886dssadiw-w-0.jpeg'), ext: 'jpeg', size: '2400 × 3000', original: true },
      { id: 'b1', src: asset('/mock/bracelet/DavidYurman_EN_IT-1013-b18886dssadiw-w-1.jpeg'), ext: 'jpeg', size: '2400 × 3000' },
      { id: 'b2', src: asset('/mock/bracelet/DavidYurman_EN_IT-1013-b18886dssadiw-w-2.jpeg'), ext: 'jpeg', size: '2400 × 3000' },
      { id: 'b3', src: asset('/mock/bracelet/DavidYurman_EN_IT-1013-b18886dssadiw-w-3.jpeg'), ext: 'jpeg', size: '2400 × 3000' },
    ],
    projections: {
      front: { src: asset('/mock/bracelet/DavidYurman_CA_FR-1013-b18886dssadiw-w-0.png'), size: '1981 × 602' },
    },
  },
  {
    id: 'watch',
    label: 'Tissot watch',
    name: 'Tissot PR516 40mm T149.417.11.041.01',
    externalId: '55437746700673',
    retailer: 'Lunns',
    category: 'watches',
    tags: ['Male'],
    status: 'ReadyForModeration',
    bpComments: [],
    cm: watchCm,
    inch: toIn(watchCm),
    parsed: { width: '4', height: '4' },
    sourceUrl: 'https://lunns.com/products/tissot-pr516-40mm-t149-417-11-041-01?variant=55437746700673',
    description: [
      'The Tissot PR516 Chronograph Quartz: a contemporary take on a cherished 1970 design. This watch showcases a sleek 40mm stainless-steel case and a dynamic dial, embodying the spirit of speed and precision. Equipped with the Quartz G10.212 movement, it offers unmatched accuracy for the active lifestyle. The bezel features a practical tachymeter, while Super-LumiNova®-coated indices ensure visibility in all conditions. Its versatile design is complemented by a domed stainless-steel bracelet with a quick interchangeable system, perfect for transitioning from business meetings to casual outings. The PR516 Chronograph Quartz is a modern classic, blending with Tissot’s rich heritage.',
    ],
    llm: [
      ['height', '40.0 mm'],
      ['width', '40.0 mm'],
      ['category', 'Watches'],
    ],
    parser: [
      ['Category', 'Watches'],
      ['Gender', 'Male'],
      ['Collection Url', 'https://lunns.com/collections/watches-for-him/products.json?limit=250&page=1'],
    ],
    images: [
      { id: 'w0p', src: asset('/mock/watch/Lunns_UK_EN-11-55437746700673-0.png'), ext: 'png', size: '565 × 906' },
      { id: 'w0', src: asset('/mock/watch/Lunns_UK_EN-11-55437746700673-0.jpeg'), ext: 'jpeg', size: '1000 × 1000', original: true },
      { id: 'w1', src: asset('/mock/watch/Lunns_UK_EN-11-55437746700673-1.jpeg'), ext: 'jpeg', size: '1000 × 1000' },
      { id: 'w2', src: asset('/mock/watch/Lunns_UK_EN-11-55437746700673-2.jpeg'), ext: 'jpeg', size: '1000 × 1000' },
      { id: 'w3', src: asset('/mock/watch/Lunns_UK_EN-11-55437746700673-3.jpeg'), ext: 'jpeg', size: '1000 × 1000' },
      { id: 'w4', src: asset('/mock/watch/Lunns_UK_EN-11-55437746700673-4.jpeg'), ext: 'jpeg', size: '1000 × 1000' },
    ],
    projections: {
      front: { src: asset('/mock/watch/Lunns_UK_EN-11-55437746700673-0.png'), size: '565 × 906' },
    },
  },
  {
    id: 'sofa',
    label: 'Living Spaces sofa',
    name: 'Fairmont Grey Textured Woven Fabric 83" Full Memory Foam Sleeper Sofa Bed',
    externalId: '414615',
    retailer: 'LivingSpaces',
    category: 'sofas', // в info: SofasAndSectionals
    tags: [],
    status: 'ReadyForModeration',
    bpComments: [],
    cm: sofaCm,
    inch: sofaIn,
    parsed: { width: '210.82', height: '91.44', depth: '96.52' },
    sourceUrl: 'https://www.livingspaces.com/pdp-fairmont-grey-textured-woven-fabric-83-inch-full-memory-foam-sleeper-sofa-bed-414615',
    description: ['Dimensions 83"W x 38"D x 36"H'],
    llm: [
      ['height', '914.4 mm'],
      ['width', '2108.2 mm'],
      ['length', '965.2 mm'],
      ['sleeve_size', '0 in'],
      ['NULL', 'NULL'],
    ],
    parser: [
      ['Category', 'Furniture'],
      ['Gender', 'No gender'],
      ['Collection Url', 'https://www.livingspaces.com/productsfeed'],
    ],
    images: [
      { id: 's0p', src: asset('/mock/sofa/Front_1790853787.png'), ext: 'png', size: '1531 × 705' },
      { id: 's0', src: asset('/mock/sofa/LivingSpaces-2-414615-0.jpeg'), ext: 'jpeg', size: '1911 × 1288', original: true },
      { id: 's17', src: asset('/mock/sofa/LivingSpaces-2-414615-17.jpeg'), ext: 'jpeg', size: '1911 × 1288' },
      { id: 's98', src: asset('/mock/sofa/LivingSpaces-2-414615-98.jpeg'), ext: 'jpeg', size: '1911 × 1288' },
    ],
    projections: {
      front: { src: asset('/mock/sofa/Front_1790853787.png'), size: '1531 × 705' },
    },
  },
];
