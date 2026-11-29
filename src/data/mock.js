// Моковые данные. Источник: скриншоты и разметка из текущей страницы модерации.

// Retailer: в оригинале реальный только BBshop, остальные заглушки для проверки поиска.
export const RETAILERS = [
  'BBshop',
  'DavidYurman',
  'Lunns',
  'AtPresent',
  'LivingSpaces',
  ...Array.from({ length: 14 }, (_, i) => `Retailer ${String(i + 3).padStart(2, '0')}`),
].map((r) => ({ id: r, label: r }));

// Category: дерево. selectable:false = узел-группа (серый в оригинале, как Jewelry).
const CATEGORY_TREE = [
  { id: 'bracelets', label: 'Bracelets' },
  { id: 'earrings', label: 'Earrings' },
  {
    id: 'jewelry', label: 'Jewelry', selectable: false,
    children: [
      { id: 'rings', label: 'Rings', children: [
        { id: 'engagement-rings', label: 'Engagement Rings' },
        { id: 'wedding-rings', label: 'WeddingRings' },
      ] },
    ],
  },
  { id: 'necklaces', label: 'Necklaces', children: [{ id: 'necklaces-ar', label: 'NecklacesAR' }] },
  { id: 'watches', label: 'Watches' },
  { id: 'others', label: 'Others' },
];

// Расширенный список: включается в Lab, чтобы проверить автопоиск на большом дереве.
const CATEGORY_TREE_EXTRA = [
  { id: 'bags', label: 'Bags', children: [
    { id: 'backpacks', label: 'Backpacks' },
    { id: 'belt-bags', label: 'Belt Bags' },
    { id: 'clutches', label: 'Clutches' },
    { id: 'totes', label: 'Totes' },
  ] },
  { id: 'sunglasses', label: 'Sunglasses' },
  { id: 'furniture', label: 'Furniture', selectable: false, children: [
    { id: 'chairs', label: 'Chairs' },
    { id: 'sofas', label: 'Sofas' },
    { id: 'tables', label: 'Tables' },
  ] },
  { id: 'lighting', label: 'Lighting', children: [
    { id: 'floor-lamps', label: 'Floor Lamps' },
    { id: 'table-lamps', label: 'Table Lamps' },
  ] },
  { id: 'mirrors', label: 'Mirrors' },
];

function flatten(nodes, depth = 0, parent = null, out = []) {
  for (const n of nodes) {
    out.push({ id: n.id, label: n.label, depth, parent, selectable: n.selectable, hasChildren: !!n.children?.length });
    if (n.children) flatten(n.children, depth + 1, n.id, out);
  }
  return out;
}

export const getCategories = (big) =>
  flatten(big ? [...CATEGORY_TREE.slice(0, 4), ...CATEGORY_TREE_EXTRA, ...CATEGORY_TREE.slice(4)] : CATEGORY_TREE);

// Status. Цвет: green = готово, blue = в работе, amber = требует внимания, red = проблема, gray = прочее.
export const STATUSES = [
  ['Approved', 'green'],
  ['Bad Product', 'red'],
  ['ComplexProduct', 'amber'],
  ['Doubtful', 'amber'],
  ['ModerationComplete', 'green'],
  ['PendingPictures', 'blue'],
  ['Pictures Not Available', 'red'],
  ['Pipe', 'gray'],
  ['PreFilterPictures', 'blue'],
  ['ReadyForModeration', 'blue'],
  ['SalesFinished', 'gray'],
  ['Unavailable', 'red'],
  ['Wrong Dimension', 'amber'],
].map(([label, color]) => ({ id: label, label, color }));

// Проекции (стороны). row/col: позиция в раскладке «крестом», как в оригинале (сетка 3 × 6).
// Какие стороны заполнены и их картинки — в products.js (projections).
export const PROJECTIONS = [
  { id: 'rotated', label: 'Rotated', row: 1, col: 2 },
  { id: 'leftShoulder', label: 'LeftShoulder', row: 1, col: 3 },
  { id: 'top', label: 'Top', row: 1, col: 4 },
  { id: 'topBack', label: 'TopBack', row: 1, col: 5 },
  { id: 'thumbnail', label: 'Thumbnail', row: 2, col: 1 },
  { id: 'left', label: 'Left', row: 2, col: 3 },
  { id: 'front', label: 'Front', row: 2, col: 4 },
  { id: 'right', label: 'Right', row: 2, col: 5 },
  { id: 'back', label: 'Back', row: 2, col: 6 },
  { id: 'reversed', label: 'Reversed', row: 3, col: 2 },
  { id: 'leftHand', label: 'LeftHand', row: 3, col: 3 },
  { id: 'bottom', label: 'Bottom', row: 3, col: 4 },
  { id: 'rightHand', label: 'RightHand', row: 3, col: 5 },
];

// Исходные изображения товара (как в галерее оригинала)
export const SOURCE_IMAGES = [
  { id: 'img1', ext: 'png', size: '627 × 800' },
  { id: 'img2', ext: 'jpeg', size: '627 × 800', original: true },
  { id: 'img3', ext: 'jpeg', size: '627 × 800' },
  { id: 'img4', ext: 'jpeg', size: '800 × 800' },
  { id: 'img5', ext: 'webp', size: '1200 × 1500' },
  { id: 'img6', ext: 'jpeg', size: '627 × 800' },
  { id: 'img7', ext: 'jpeg', size: '627 × 800' },
];

export const SOURCE_URL = 'https://www.bb-shop.ro/bijuterie-zoccai_damasco-43163.html';

// ---------- Details ----------
// Description: собрано парсером с PDP
export const DESCRIPTION = [
  'Brand ZOCCAI',
  'Colectie Damasco',
  'Cod Model ZZOR1045RRMADI',
  'Categorie cercei',
  'Model stud (cu fluturas)',
  'Gen dama',
  'Material de baza aur 750 Vezi avantaje Bijuterii Aur',
  'Alte detalii Cercei aur 750 cu 28 diamante naturale 0.18ct(VVS HG) si sidef zoccai Vezi avantaje Bijuterii Aur',
  'Dimensiune cercei 8.7 cm',
  'Greutate 7.96 g',
  'Produsul este ambalat in: Ambalaj original ZOCCAI',
];

// LLM service result: нейронка вытянула из описания и страницы (бывает неточно)
export const LLM_RESULT = [
  ['length', '87.0 mm'],
  ['category', 'Earrings'],
  ['gender', 'Female'],
];

// Initial data from parser: определено точно (страница или фид клиента)
export const PARSER_DATA = [
  ['Category', 'Earrings'],
  ['Gender', 'Female'],
  [
    'Collection Url',
    'https://www.bb-shop.ro/c/bijuterii/brand-brosway,calvin_klein,ekan_diamonds,emporio_armani,fabio_collection,fope,fossil,giovanni_ferraris,guess,marco_bicego,michael_kors,nanis_gold,recarlo,rosefield,skagen,thomas_sabo,tirisi_jewelry,tommy_hilfiger,utopia,vida,zag_bijoux,zoccai/categorie-cercei/gen-dama/price-150,99500/smvftol//page-63',
  ],
];

// Комментарий для БП (multi)
export const BP_COMMENTS = [
  'Bad Image (inappropriate resolution and inability to remove the background)',
  'Bad Image (Unusable Angle and Pieces of products)',
  'No Dimensions on PDP',
  'No Image on PDP',
  'There is only one dimension on the PDP',
  'Incorrect Dimensions',
  ['Scaled by width, causes height decoration to appear disproportionate', true],
  ['Scaled by height, causes width decoration to appear disproportionate', true],
  'Several Products (Set)',
  'Category not supported',
  'Product detail page (URL) not available',
  'Product Not Supported by Tangiblee',
  'There is no depth listed on the PDP',
  'There is no length listed on the PDP',
].map((x) => (Array.isArray(x) ? { id: x[0], label: x[0], disabled: x[1] } : { id: x, label: x }));

// Комментарии модератора (multi, с описанием)
export const MOD_COMMENTS = [
  ['Задний фон', 'Обязательным пунктом при разметке колец, сережек, часов, никлейсов, браслетов является закрашивание заднего фона, поэтому нужно проверить правильность закраски заднего фона, если заднего фона нет у часов и сережек - сбоку продукта ставим точку.'],
  ['Удалить лишние элементы', 'У рюкзаков должны быть удалены внутренние части лямок, у поясных сумок задняя часть ремешка если это указано, цепочку с кулона, ремень у сумок если указано.'],
  ['Кроп', 'Требуется тримминг/кроп (кнопка Autocrop в SimpleEditor)'],
  ['Обработать фронт(с помощью кнопки 360)', 'На сайте нужно найти кнопку 360 и обработать изображение с фронтальным положением мебели или выбрать подходящее изображение из карусели с фотографиями на PDP'],
  ['Неправильный цвет металла', 'Обработать и разметить продукт с верной вариацией, вариация может быть указана в id, описании и также может быть в имени продукта. Пример: AtPresent, 7 пункт гида'],
  ['Изображение (вид/кач-во)', 'Заменить изображение на лучшее качество или на более хороший вид (продукт находится под небольшим углом) для разметки, возможно нужно выбрать картинку с Нетворка если на PDP нет изображения хорошего качества'],
  ['Отзеркалить', 'Нечитаемая надпись (кольца, сумки), неправильная сторона (сережки, напольные лампы)'],
  ['Плохой фш', 'Плохой фотошоп нужно доработать картинку или обработать заново'],
  ['Обработанная неверная картинка', 'На таске PreFilterPictures была выбрана неверная картинка, нужно отправить нужное изображение на фотошоп'],
  ['Разметка для комнаты', 'Нужно поставить разметку для комнаты использоваться у мебели, освещения, зеркало, у всех продуктов сконфигурированной вкладкой комнаты (3D)'],
  ['Высоту по задней ножке', 'Мебель изображена в перспективе - высота видна не корректно, потому выставить ее по задней ножке продукта'],
  ['Разметить по линейке', 'Взять размер целого продукта с фото с линейкой на PDP'],
  ['Разметить по камню', 'Разметить продукт по камню (используется если нету других размеров)'],
  ['Размер на продукте', 'Размерные (черные) стрелки стоят на продукте. Черные стрелки не должны находится на продукте из-за того что они потом будут в виджете отображаться не корректно.'],
  ['Разметить по окружности', 'Браслет или никлейс должен быть размечен по окружности, если не является регулируемым'],
  ['Нулевой размер', 'Выставить 0 размер для правильного масштабирования. Чаще всего он помогает отображать продукт корректно на моделях в виджете. С помощью 0 размера можно подогнать кольцо чтобы не врезалось или не было широким.'],
  ['Поставить дэпс', 'У повернутых продуктов должны быть выставлены все 3 размера - ширина, высота, глубина. В приоритете выставлять максимум размеров если это возможно.'],
  ['Исправить единицы измерения', 'Перепутана мера измерения'],
  ['Регулируемый', 'Если согласно описанию или визуально браслет является регулируемым, то размечается по стандартному размеру для всех клиентов: Ж - 5,4см, М - 6,4см, детские - 4,9см'],
  ['Поправить симпл', 'Симпл выставлен не верно, стрелки не отвечают положению продукта'],
  ['Масштаб (скейлинг) по высоте/ширине', 'При разметке повернутых продуктов масштабная (красная) стрелка ставится по ближайшему выпирающему углу'],
  ['Откуда размер?', 'Если р-р брался с другого домена или с вариации, ссылку на р-р вставить в графу Notes'],
  ['Позиция', 'Не выставлена или не правильная позиция (PositionEditor)'],
  ['Тэг', 'Неверный или не выставленный тэг'],
  ['Категория', 'Не правильная категория'],
  ['Включить гравитацию', 'Поставить галочку в графе Is gravity available'],
  ['Отключить модель', 'Убрать галочку Is lifestyle available'],
  ['Несглаженные края'],
  ['Не полностью удален задний фон'],
  ['Удалена часть продукта'],
  ['Изменилась яркость продукта (из-за RBG)'],
  ['Качество продукта ухудшилось (расширение)'],
  ['Разметка для комнаты отключена'],
  ['Браслет смотрится некорректно'],
].map(([label, description]) => ({ id: label, label, description }));
