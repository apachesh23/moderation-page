// Laboratory: спорные решения, которые можно переключать в реальном времени.
// Чтобы добавить новый эксперимент, допишите item в нужную группу; панель отрисует его сама.
// type: 'segment' | 'toggle' | 'color'
//
// Уже зафиксировано в коде (из Lab убрано):
//   навбар #43ADE9 · подписи полей в placeholder · плотность compact · строка parsed-размеров всегда видна ·
//   «Choose Image» удалена · Additional Properties только поверх страницы · inherited checkbox виден ·
//   Widget / Audit Log контурные · изображения в редакторе списком ·
//   подсветка изменённых значений включена · «Set by service» без дописанного значения (его показывает галочка) ·
//   без «Unsaved changes» (отслеживание изменений не делаем) — на его месте ошибки страницы ·
//   магнит рамки кропа / Simple / стрелок всегда включён (Alt при перетаскивании — без магнита) ·
//   изображения в редакторе — все списком со скроллом (без листания по 5)

export const LAB_SCHEMA = [
  {
    group: 'Mock data',
    items: [
      {
        key: 'mockProduct',
        label: 'Товар',
        type: 'segment',
        default: 'bracelet',
        options: [
          { value: 'zoccai', label: 'Earrings' },
          { value: 'bracelet', label: 'Bracelet' },
          { value: 'watch', label: 'Watch' },
          { value: 'sofa', label: 'Sofa' },
        ],
        hint: 'Серьги Zoccai, браслет DY, часы Tissot и диван Living Spaces — реальные данные и картинки из doc/moc.',
      },
    ],
  },
  {
    group: 'Layout',
    items: [
      {
        key: 'containerMode',
        label: 'Ширина контейнера',
        type: 'segment',
        default: 'wide',
        options: [
          { value: 'legacy', label: '1350' },
          { value: 'wide', label: '1440' },
          { value: 'fluid', label: 'Fluid' },
        ],
        hint: 'Legacy: 1350, как в оригинале с панелью Similar products. 1440: фиксированный максимум. Fluid: вся ширина окна (до 1760), но не уже 1350 — на узком окне горизонтальный скролл.',
      },
    ],
  },
  {
    group: 'Editor',
    items: [
      {
        key: 'editorSize',
        label: 'Высота редактора',
        type: 'segment',
        default: 'fixed',
        options: [
          { value: 'fixed', label: 'Фикс. ~720px' },
          { value: 'viewport', label: 'По высоте окна' },
        ],
        hint: 'Фикс.: как в первом макете (рабочая область 680px + шапка). По высоте окна: весь экран под навбаром.',
      },
      {
        key: 'hoverPreview',
        label: 'Просмотр картинки при наведении',
        type: 'toggle',
        default: true,
        hint: 'Наведение на картинку в списке Images показывает её крупно поверх холста.',
      },
    ],
  },
  {
    group: 'Actions',
    items: [
      {
        key: 'saveSet',
        label: 'Набор Save (роль / таск)',
        type: 'segment',
        default: 'moderator',
        options: [
          { value: 'default', label: 'Базовый' },
          { value: 'moderator', label: 'Модератор' },
          { value: 'bgRemoval', label: 'BG Removal' },
        ],
        hint: 'Базовый: Save→Preview, Save→Next. Модератор: + Save, To Complex, To Doubtful. BG Removal: + Send to BackgroundRemoval (когда появляется, уточнить).',
      },
      {
        key: 'savePlacement',
        label: 'Кнопки Save',
        type: 'segment',
        default: 'floating',
        options: [
          { value: 'card', label: 'В Actions' },
          { value: 'auto', label: 'Авто' },
          { value: 'floating', label: 'Внизу всегда' },
        ],
        hint: 'Авто: в блоке Actions, а когда он ушёл за экран — плавающая панель внизу. Внизу всегда: Save только в плавающей панели.',
      },
    ],
  },
  {
    group: 'Copy product',
    items: [
      {
        key: 'copyPlacement',
        label: 'Copy product to retailer',
        type: 'segment',
        default: 'menu',
        options: [
          { value: 'menu', label: 'Кнопка Copy' },
          { value: 'additional', label: 'В Additional' },
        ],
        hint: 'Кнопка Copy: справа в тулбаре шапки. В Additional: под Edit Attributes.',
      },
    ],
  },
  {
    group: 'Dropdowns',
    items: [
      {
        key: 'categorySearch',
        label: 'Поиск в Category',
        type: 'segment',
        default: 'auto',
        options: [
          { value: 'auto', label: 'Auto (>12)' },
          { value: 'always', label: 'Всегда' },
          { value: 'never', label: 'Нет' },
        ],
        hint: 'Auto: строка поиска появляется, только если пунктов больше 12.',
      },
      {
        key: 'bigCategoryList',
        label: 'Большое дерево категорий (мок)',
        type: 'toggle',
        default: false,
        hint: 'Добавляет Bags, Furniture, Lighting и другие, чтобы проверить авто-поиск.',
      },
      {
        key: 'multiDisplay',
        label: 'Мультивыбор в поле',
        type: 'segment',
        default: 'chips',
        options: [
          { value: 'chips', label: 'Чипы' },
          { value: 'count', label: 'Первый + N' },
        ],
        hint: 'Чипы показывают всё, но поле растёт в высоту. «Первый + N» держит высоту ряда.',
      },
      {
        key: 'commentDescriptions',
        label: 'Описания «Комментарии»',
        type: 'segment',
        default: 'inline',
        options: [
          { value: 'inline', label: 'Под пунктом' },
          { value: 'tooltip', label: 'Тултип' },
        ],
      },
      {
        key: 'statusColors',
        label: 'Цветные статусы',
        type: 'toggle',
        default: true,
        hint: 'Цвет по смыслу: зелёный готово, синий в работе, жёлтый внимание, красный проблема.',
      },
    ],
  },
  {
    group: 'Theme',
    items: [
      {
        key: 'accent',
        label: 'Акцентный цвет',
        type: 'color',
        default: '#0A64C2',
        options: ['#0A64C2', '#2D8CDB', '#5B5BD6', '#0F766E', '#18181B'],
      },
    ],
  },
];

export const LAB_DEFAULTS = Object.fromEntries(
  LAB_SCHEMA.flatMap((g) => g.items.map((i) => [i.key, i.default])),
);
