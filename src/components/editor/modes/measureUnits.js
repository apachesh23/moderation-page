// Единицы подписей стрелок: данные всегда в cm, показ — в cm или in. Выбор запоминается в браузере.
const CM_PER_IN = 2.54;
const UNIT_KEY = 'moderation-measure-unit';
export const loadUnit = () => {
  try {
    return localStorage.getItem(UNIT_KEY) === 'in' ? 'in' : 'cm';
  } catch {
    return 'cm';
  }
};
// значение в cm → строка в выбранных единицах
export const fmtUnit = (cm, unit) => {
  const v = Number(String(cm).replace(',', '.'));
  if (!(v > 0)) return null;
  return unit === 'in' ? String(Math.round((v / CM_PER_IN) * 100) / 100) : String(cm);
};

export const saveUnit = (u) => {
  try {
    localStorage.setItem(UNIT_KEY, u);
  } catch {
    /* storage недоступен */
  }
};
