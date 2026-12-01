// Единицы подписей стрелок: данные всегда в cm, показ — в cm или in. Выбор запоминается в браузере.
const CM_PER_IN = 2.54;
// переключатель CM / IN в Measure убран — подписи всегда в cm (сохранённый ранее выбор in игнорируется)
export const loadUnit = () => 'cm';
// значение в cm → строка в выбранных единицах
export const fmtUnit = (cm, unit) => {
  const v = Number(String(cm).replace(',', '.'));
  if (!(v > 0)) return null;
  return unit === 'in' ? String(Math.round((v / CM_PER_IN) * 100) / 100) : String(cm);
};
