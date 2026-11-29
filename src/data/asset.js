// Путь к файлу из public/ с учётом base (сборка для GitHub Pages лежит не в корне домена).
export const asset = (p) => import.meta.env.BASE_URL + p.replace(/^\//, '');
