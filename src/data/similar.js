// Similar products: тот же товар у других локалей/ретейлеров. Мок: картинка = обработанная PNG текущего товара.
// Фильтры «Similar Products Filter» (порядок как в оригинале). color — точка в дропдауне.
export const SIMILAR_FILTERS = [
  { id: 'approved', label: 'Approved', color: 'green' },
  { id: 'pending', label: 'Pending', color: 'blue' }, // название второго пункта уточнить
  { id: 'complete', label: 'Moderation Complete', color: 'teal' },
  { id: 'history', label: 'History', color: 'gray' },
  { id: 'color', label: 'Color Variation', color: 'orange' },
];

const LOCALES = {
  bracelet: ['DavidYurman_EN_GB', 'DavidYurman_EN_DE', 'DavidYurman_EN_FR', 'DavidYurman_CA_EN', 'DavidYurman_EN_US', 'DavidYurman_CA_FR', 'DavidYurman_EN_AU'],
  watch: ['Lunns_UK_EN', 'Lunns_IE_EN', 'Lunns_EU_DE', 'Lunns_EU_FR', 'Lunns_US_EN'],
  zoccai: ['BBshop_RO', 'BBshop_BG', 'BBshop_HU', 'BBshop_MD'],
  sofa: ['LivingSpaces_US_EN', 'LivingSpaces_US_ES', 'LivingSpaces_CA_EN'],
};

// сколько карточек в каждом фильтре (мок)
// complete: 0 — проверка пустого фильтра (колонка карточек не показывается)
const COUNTS = { approved: 3, pending: 5, complete: 0, history: 4, color: 2 };
const COLORS = ['Yellow Gold', 'Rose Gold', 'Black'];

export function getSimilar(product) {
  const locales = LOCALES[product.id] ?? [];
  const front = product.projections.front ?? {};
  const out = {};
  for (const f of SIMILAR_FILTERS) {
    out[f.id] = Array.from({ length: Math.min(COUNTS[f.id], locales.length) }, (_, i) => {
      const loc = locales[(i + f.id.length) % locales.length];
      return {
        id: `${f.id}-${loc}-${i}`,
        title: f.id === 'color' ? `${product.name} · ${COLORS[i % COLORS.length]}` : product.name,
        locale: loc,
        src: front.src,
        ext: 'png',
        size: front.size,
        date: f.id === 'history' ? `${String(20 - i * 3).padStart(2, '0')}/11/2026` : null,
      };
    });
  }
  return out;
}
