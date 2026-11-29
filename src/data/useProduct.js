import { useLab } from '../lab/LabContext.jsx';
import { PRODUCTS } from './products.js';

// Текущий мок-товар (Lab → Mock data → Товар).
export function useProduct() {
  const { lab } = useLab();
  return PRODUCTS.find((p) => p.id === lab.mockProduct) ?? PRODUCTS[0];
}
