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
//   изображения в редакторе — все списком со скроллом (без листания по 5) ·
//   высота редактора фиксированная — 720px ·
//   на цветном фоне холста всё выделение белое: активная стрелка, курсор кисти, рамка габарита / кропа ·
//   кнопки Save — всегда в плавающей панели внизу (в Actions их нет) · Copy product — кнопка Copy в тулбаре шапки ·
//   поиск в Category — Auto (строка поиска, если пунктов > 12) · в моке большое дерево категорий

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
        key: 'hoverPreview',
        label: 'Просмотр картинки при наведении',
        type: 'toggle',
        default: true,
        hint: 'Наведение на картинку в списке Images показывает её крупно поверх холста.',
      },
      {
        key: 'markupRotate',
        label: 'Разметка при повороте',
        type: 'segment',
        default: 'rotate',
        options: [
          { value: 'rotate', label: 'Поворачивается' },
          { value: 'shift', label: 'Только сдвиг (как было)' },
        ],
        hint: 'Маска, кривые, Room, точка Position и стрелки при повороте картинки (Crop) поворачиваются вместе с продуктом и остаются на нём. «Только сдвиг» — старое поведение: разметка едет с кадром и съезжает с продукта. Рамка кропа при повороте всегда только сдвигается.',
      },
      {
        key: 'arrowRotate',
        label: 'Стрелки при повороте',
        type: 'segment',
        default: 'axis',
        options: [
          { value: 'axis', label: 'Остаются по оси' },
          { value: 'snap', label: 'Выпрямлять ≤10°' },
          { value: 'rotate', label: 'Наклоняются' },
        ],
        hint: 'Для стрелок, которые стояли строго вертикально / горизонтально. По оси: середина едет с продуктом, стрелка остаётся вертикальной / горизонтальной той же длины. Выпрямлять ≤10°: честный поворот, но небольшой наклон выпрямляется. Наклоняются: стрелка поворачивается вместе с продуктом. Наклонные стрелки всегда поворачиваются честно. Работает, когда «Разметка при повороте» = Поворачивается.',
      },
      {
        key: 'markupFlip',
        label: 'Разметка при отражении',
        type: 'segment',
        default: 'mirror',
        options: [
          { value: 'mirror', label: 'Отражается' },
          { value: 'off', label: 'Не меняется (как было)' },
        ],
        hint: 'Flip H / V в Crop: маска, стрелки, кривые, Room, точка Position и рамка кропа отражаются вместе с продуктом. «Не меняется» — старое поведение: разметка остаётся на месте, продукт под ней переворачивается.',
      },
      {
        key: 'wheelMode',
        label: 'Колесо мыши над холстом',
        type: 'segment',
        default: 'scroll',
        options: [
          { value: 'scroll', label: 'Прокрутка, Alt — зум' },
          { value: 'zoom', label: 'Зум (как было)' },
        ],
        hint: 'Прокрутка (как в IST Editor): колесо над холстом листает страницу, Alt + колесо зумит, Alt + ЛКМ или средняя кнопка — pan. В полноэкранном редакторе колесо зумит всегда — листать там нечего. Зум: колесо всегда зумит холст. Ctrl + колесо в Mask — размер кисти.',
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
    ],
  },
  {
    group: 'Dropdowns',
    items: [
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
