import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon.jsx';

/*
 * Теги товара — по группам: Gender, RoomViewLayout, ProductKind (все — в две колонки).
 * В оригинале — чекбоксы, но работают как переключатель: в каждой группе можно выбрать один тег.
 *   value — { Gender: 'Male', ProductKind: 'Bracelet', RoomViewLayout: '' } ('' / нет ключа — не выбран).
 *   TagButton — выбранные теги одной кнопкой («Male · Bracelet»); клик открывает окно (кнопки Edit нет).
 *     Есть теги — синий акцент; нет — серый «No tags».
 *   TagsModal — поиск по всем группам; клик по тегу выбирает его в своей группе, по выбранному — снимает.
 *     Окно не закрывается после выбора (групп несколько): Done / Esc / клик вне окна — закрыть.
 *     Clear all — снять все теги. Изменения применяются сразу.
 */
const PRODUCT_KIND = [
  'AdultToy', 'Anklet', 'Appliance', 'ArmBag', 'ArtMirror', 'Backpack', 'Bag', 'BiggerSizeInNavPanel', 'Bracelet', 'BridalRing',
  'Brooche', 'CeilingDecorativeAccessory', 'CeilingLighting', 'CeilingOutdoor', 'Clutch', 'CounterTopKitchenAppliance',
  'CounterTopVanity', 'DecorativeAccessory', 'Door', 'Earring', 'ElbowHandbag', 'Element', 'FashionRing', 'FineRing',
  'FixedSizeProduct', 'FloorBathroom', 'FloorDecorativeAccessory', 'FloorLighting', 'FloorOutdoor', 'Furniture', 'Gadget',
  'HandBag', 'HandHandbag', 'Jewelry', 'Kitchenware', 'Lighting', 'LongNecklace', 'Luggage', 'Necklace', 'Other',
  'OutdoorFurniture', 'OutdoorPostLamp', 'Pendant', 'PendantLighting', 'PositionFloor', 'PositionTable', 'PositionWall',
  'Ring', 'RoseGoldPendant', 'Shed', 'ShoulderHandbag', 'Sling', 'TableLighting', 'TechCase', 'ToeRing', 'Towel', 'Toy',
  'Undefined', 'Utensil', 'WallBathroom', 'WallDecorativeAccessory', 'Wallet', 'Wallet_Bellroy', 'WallKitchenAppliance',
  'WallLighting', 'WallOutdoor', 'Watch', 'WatchStrap', 'WorkAccessory', 'YellowGoldPendant',
];
// служебные теги ProductKind со ссылкой на эталонный товар — отдельным списком в конце группы
const REFERENCE_URLS = [
  'https://www.fashionette.de/bric-s-life-suit-bag-olive-green',
  'https://www.fashionette.de/gucci-gg0163s-51-006',
  'https://www.fashionette.de/mcm-visetos-original-zipped-wallet-large-cognac',
  'https://www.fashionette.de/michael-michael-kors-colby-sneaker-optic-white',
  'https://www.fashionette.de/michael-michael-kors-rhea-zip-sm-back-pack-black',
  'https://www.longchamp.com/us/en/products/card-holder-30047HYZ035.html',
  'https://www.longchamp.com/us/en/products/long-continental-wallet-30050HYZ035.html',
  'https://www.longchamp.com/us/en/products/passport-cover-L3416021USM02.html',
  'https://www.longchamp.com/us/en/products/toiletry-case-L1047021F72.html',
  'https://www.longchamp.com/us/en/products/toiletry-case-m-L1005080042.html',
].map((u) => `referenceItemUrl:${u}`);

export const TAG_GROUPS = [
  {
    id: 'Gender',
    // две колонки, построчно: слева — основные (сначала Male / Female / Unisex), справа напротив — unisex-вариант
    // (null — пустая клетка). 11 тегов, как в оригинале.
    //   Male   | UnisexM
    //   Female | UnisexF
    //   Unisex | Custom
    //   Boy    | UnisexB
    //   Girl   | UnisexG
    //   Infant |
    cols: 2,
    tags: ['Male', 'UnisexM', 'Female', 'UnisexF', 'Unisex', 'Custom', 'Boy', 'UnisexB', 'Girl', 'UnisexG', 'Infant', null],
  },
  { id: 'RoomViewLayout', cols: 2, tags: ['Bathroom', 'Bedroom', 'DiningRoom', 'LivingRoom', 'Office', 'Outdoor'] },
  { id: 'ProductKind', cols: 2, tags: PRODUCT_KIND, wide: REFERENCE_URLS },
];

// подпись тега: у referenceItemUrl — адрес без протокола
const tagLabel = (t) => (t.startsWith('referenceItemUrl:') ? `ref: ${t.slice('referenceItemUrl:'.length).replace(/^https?:\/\/(www\.)?/, '')}` : t);

export function TagButton({ value = {}, onChange, labelId }) {
  const [open, setOpen] = useState(false);
  const set = TAG_GROUPS.map((g) => value[g.id]).filter(Boolean);
  return (
    <>
      <button
        type="button"
        className={`tag-btn ${set.length ? 'is-set' : ''}`}
        aria-haspopup="dialog"
        aria-labelledby={labelId}
        title={set.length ? set.map(tagLabel).join('\n') : 'Добавить теги'}
        onClick={() => setOpen(true)}
      >
        <span className="tag-btn-text">{set.length ? set.map(tagLabel).join(' · ') : 'No tags'}</span>
        <Icon name="pencil" size={11} />
      </button>
      {open && <TagsModal value={value} onChange={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

export function TagsModal({ value, onChange, onClose }) {
  const [q, setQ] = useState('');
  const searchRef = useRef(null);
  const bodyRef = useRef(null);

  // при открытии список прокручен к выбранному тегу: к самому нижнему из выбранных (обычно ProductKind —
  // он в длинном списке); Gender и RoomViewLayout стоят выше и при этом чаще всего тоже видны
  useEffect(() => {
    const body = bodyRef.current;
    const sel = body?.querySelectorAll('.tags-opt.on');
    const el = sel?.[sel.length - 1];
    if (!body || !el) return;
    const b = body.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    body.scrollTop += r.top - b.top - (body.clientHeight - r.height) / 2;
  }, []);

  useEffect(() => {
    searchRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && (e.stopPropagation(), onClose());
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (group, t) => onChange({ ...value, [group]: value[group] === t ? '' : t });
  const anySet = TAG_GROUPS.some((g) => value[g.id]);

  // поиск: по подписи; пустые клетки раскладки Gender при поиске не нужны
  const query = q.trim().toLowerCase();
  const groups = useMemo(
    () =>
      TAG_GROUPS.map((g) => {
        if (!query) return g;
        const match = (t) => t && tagLabel(t).toLowerCase().includes(query);
        return { ...g, tags: g.tags.filter(match), wide: (g.wide ?? []).filter(match) };
      }).filter((g) => !query || g.tags.length || g.wide?.length),
    [query],
  );

  const option = (g, t, wide = false) => {
    const on = value[g.id] === t;
    return (
      <button
        key={t}
        type="button"
        role="radio"
        aria-checked={on}
        className={`tags-opt ${on ? 'on' : ''} ${wide ? 'tags-opt--wide' : ''}`}
        title={wide ? t : undefined}
        onClick={() => pick(g.id, t)}
      >
        <span className="tags-radio" aria-hidden="true">
          {on && <Icon name="check" size={12} strokeWidth={3} />}
        </span>
        <span className="tags-opt-text">{tagLabel(t)}</span>
      </button>
    );
  };

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal tags-modal" role="dialog" aria-modal="true" aria-labelledby="tags-title">
        <header className="modal-head">
          <h2 id="tags-title">Tags</h2>
          <button type="button" className="ed-icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="tags-search">
          <Icon name="search" size={15} />
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tags…" aria-label="Search tags" />
        </div>

        <div className="modal-body tags-body" ref={bodyRef}>
          {groups.map((g) => (
            <section key={g.id} className="tags-group" aria-labelledby={`tags-g-${g.id}`}>
              <h3 id={`tags-g-${g.id}`}>
                {g.id}
                {value[g.id] && <span className="tags-group-val">{tagLabel(value[g.id])}</span>}
              </h3>
              <div className="tags-list" role="radiogroup" aria-labelledby={`tags-g-${g.id}`} style={{ '--tags-cols': g.cols }}>
                {(query ? g.tags.filter(Boolean) : g.tags).map((t, i) => (t ? option(g, t) : <span key={`empty${i}`} aria-hidden="true" />))}
                {g.wide?.map((t) => option(g, t, true))}
              </div>
            </section>
          ))}
          {!groups.length && <div className="tags-empty">Ничего не найдено</div>}
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn tags-clear" onClick={() => onChange({})} disabled={!anySet}>
            Clear all
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
