import { useCallback, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { AdditionalProperties } from './AdditionalProperties.jsx';
import { CopyMenu } from './CopyMenu.jsx';
import { TextField, PickerField } from './Field.jsx';
import { Picker } from './Picker.jsx';
import { DimensionsTable } from './DimensionsTable.jsx';
import { StickyProductBar } from './StickyProductBar.jsx';
import { TagButton } from './TagPicker.jsx';
import { Tooltip } from './Tooltip.jsx';
import { HeaderOverlay } from './HeaderOverlay.jsx';
import { Thumb } from './editor/Thumb.jsx';
import { getSimilar } from '../data/similar.js';
import { useLab } from '../lab/LabContext.jsx';
import { useProduct } from '../data/useProduct.js';
import { useDims } from '../data/DimsContext.jsx';
import { RETAILERS, getCategories, STATUSES, BP_COMMENTS } from '../data/mock.js';


const PUBLISHED = [{ id: 'True', label: 'True' }, { id: 'False', label: 'False' }];

/*
 * Раскладка повторяет оригинал на сетке из 5 колонок разной ширины (--ph-cols, app.css):
 *   ряд 1:   Retailer | Brand | Category | Notes | Комментарий для БП
 *   Retailer / Status / Tags и Brand / External Id / Published — поуже (значения короткие),
 *   Category / Name / Weight — пошире; таблица размеров — под Notes и Комментарием для БП.
 *   ряды 2-4 слева (1-6), по тем же границам колонок, что ряд 1:
 *     Comments + Комментарии / Status · External Id · Name / Tags · Published · Weight (под Status и External Id) + parsed (под Name)
 *   ряды 2-4 справа (7-10): таблица размеров
 */
// Name и размеры от парсера берутся из мок-товара (products.js). Name можно поменять вручную, parsed-имя остаётся видно под полем.

export function ProductHeader() {
  const { lab } = useLab();
  const product = useProduct();
  const PARSED_NAME = product.name;
  const [f, setF] = useState({
    retailer: product.retailer,
    brand: '',
    category: product.category,
    notes: '',
    bpComments: product.bpComments,
    comments: '',
    status: product.status,
    externalId: product.externalId,
    name: PARSED_NAME,
    published: 'True',
    tag: product.tags?.[0] ?? '', // один тег на товар, из любой группы (TagPicker.jsx)
    weight: '0',
  });
  const upd = (k) => (v) => setF((p) => ({ ...p, [k]: v }));

  // размеры — общие с редактором (DimsContext): правка здесь сразу видна в редакторе и наоборот
  const { cm, inch, setCm, setInch } = useDims();

  // панели поверх шапки (как Additional Properties); открыта максимум одна: 'same' | 'examples' | 'ap' | null
  const [panel, setPanel] = useState(null);
  const togglePanel = (id) => setPanel((p) => (p === id ? null : id));
  const closePanel = useCallback(() => setPanel(null), []);
  const sameBtnRef = useRef(null);
  const exBtnRef = useRef(null);
  const apBtnRef = useRef(null);
  const apOpen = panel === 'ap';
  // товары с тем же именем (мок: тот же товар у других локалей)
  const sameNameItems = useMemo(() => getSimilar(product).approved.slice(0, 1), [product]);
  const headerRef = useRef(null);

  return (
    <section ref={headerRef} className="card product-header" aria-label="Product">
      {/* плавающая панель под навбаром, когда этот блок ушёл за экран: Retailer, Category, Tags, Published */}
      <StickyProductBar anchorRef={headerRef} f={f} upd={upd} published={PUBLISHED} />
      <div className="ph-toolbar">
        <a href="#" className="btn">
          <Icon name="arrowLeft" size={14} strokeWidth={2} />
          List of bags
        </a>
        <button ref={sameBtnRef} type="button" className={`btn ${panel === 'same' ? 'is-on' : ''}`} aria-expanded={panel === 'same'} onClick={() => togglePanel('same')}>
          Products with same name
          <span className="count-badge">{sameNameItems.length}</span>
        </button>
        <span className="ph-divider" />
        <button ref={exBtnRef} type="button" className="disclosure-btn" aria-expanded={panel === 'examples'} onClick={() => togglePanel('examples')}>
          Product Examples
          <Icon name="chevronDown" size={14} strokeWidth={2.2} className={panel === 'examples' ? 'rot' : ''} />
        </button>
        <button
          ref={apBtnRef}
          type="button"
          className="disclosure-btn"
          aria-expanded={apOpen}
          onClick={() => togglePanel('ap')}
        >
          Additional Properties
          <Icon name="chevronDown" size={14} strokeWidth={2.2} className={apOpen ? 'rot' : ''} />
        </button>
        <CopyMenu />
      </div>

      <div className="ap-anchor">
        <AdditionalProperties open={apOpen} onClose={closePanel} toggleRef={apBtnRef} />
        {/* товары с тем же именем — поверх шапки */}
        <HeaderOverlay open={panel === 'same'} onClose={closePanel} toggleRef={sameBtnRef} title={`Products with same name · ${sameNameItems.length}`}>
          {sameNameItems.length ? (
            <ul className="hov-list">
              {sameNameItems.map((it) => (
                <li key={it.id} className="hov-row">
                  <span className="hov-thumb">
                    <Thumb src={it.src} size={48} />
                  </span>
                  <span className="hov-main">
                    <span className="hov-name">{it.title}</span>
                    <span className="hov-sub">{it.locale}</span>
                  </span>
                  <span className="hov-status">
                    <span className="pk-dot pk-dot--green" /> Approved
                  </span>
                  <a href="#" className="btn btn--xs" onClick={(e) => e.preventDefault()}>
                    <Icon name="external" size={13} />
                    Open
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="hov-empty">Других товаров с таким именем нет</div>
          )}
        </HeaderOverlay>
        {/* примеры продукта — поверх шапки (содержимое в моке условное, уточнить) */}
        <HeaderOverlay open={panel === 'examples'} onClose={closePanel} toggleRef={exBtnRef} title="Product Examples">
          <div className="hov-examples">
            {product.images.slice(0, 4).map((img, i) => (
              <figure key={img.id} className="hov-ex">
                <span className="hov-ex-img">
                  <Thumb src={img.src} size={120} />
                </span>
                <figcaption>Example {i + 1} · .{img.ext}</figcaption>
              </figure>
            ))}
          </div>
          <div className="hov-note">Мок: какие именно примеры здесь показываются — уточнить.</div>
        </HeaderOverlay>
      </div>


      <div className="ph-grid">
        {/* ряд 1 */}
        <PickerField label="Retailer" items={RETAILERS} value={f.retailer} onChange={upd('retailer')} search />
        <TextField label="Brand" value={f.brand} onChange={upd('brand')} />
        <PickerField
          label="Category"
          items={getCategories(true)}
          value={f.category}
          onChange={upd('category')}
          tree
          search="auto"
          searchThreshold={12}
        />
        {/* Комментарий для БП — на две колонки (бывший Notes переехал во 2-й ряд под Category) */}
        <PickerField
          className="ph-bp"
          label="Комментарий для БП"
          placeholder="-- Комментарий для БП --"
          items={BP_COMMENTS}
          value={f.bpComments}
          onChange={upd('bpComments')}
          multiple
          chipMode="chips"
          search
          popWidth={420}
          align="right"
        />

        {/* левая часть, ряды 2-4 */}
        <div className="ph-left">
          <div className="ph-row ph-row--comments">
            <TextField label="Comments" value={f.comments} onChange={upd('comments')} />
            {/* поле «Комментарии» (MOD_COMMENTS) убрано — на его месте Notes */}
            <TextField label="Notes" value={f.notes} onChange={upd('notes')} />
          </div>
          <div className="ph-row ph-row--3">
            <PickerField
              label="Status"
              items={STATUSES}
              value={f.status}
              onChange={upd('status')}
              search={false}
              showColors={lab.statusColors}
            />
            <TextField label="External Id" value={f.externalId} onChange={upd('externalId')} />
            <TextField label="Name" value={f.name} onChange={upd('name')} />
          </div>
          {/* Tags · Published · Weight — компактно под Status и External Id; под Name — имя от парсера */}
          <div className="ph-row ph-meta-row">
            <div className="ph-meta">
              <div className="ph-meta-item">
                <span className="ph-meta-label" id="tags-label">Tags</span>
                {/* клик по тегу — окно выбора (кнопки Edit больше нет) */}
                <TagButton labelId="tags-label" value={f.tag} onChange={upd('tag')} />
              </div>
              <div className="ph-meta-item">
                <span className="ph-meta-label" id="published-label">Published</span>
                <div className="ph-published">
                  <Picker labelId="published-label" items={PUBLISHED} value={f.published} onChange={upd('published')} search={false} />
                </div>
              </div>
              <label className="ph-meta-item">
                <span className="ph-meta-label">Weight</span>
                <span className="ph-weight">
                  <input className="control" inputMode="decimal" aria-label="Weight, ct" value={f.weight} onChange={(e) => upd('weight')(e.target.value)} />
                  <span className="ph-weight-unit" aria-hidden="true">ct</span>
                </span>
              </label>
            </div>
            <div className="ph-parsed-name">
              {/* имя, которое определил парсер; подпись parsed убрана — пояснение в тултипе */}
              <Tooltip text={PARSED_NAME} hint="Name от парсера — определено при поступлении продукта" placement="bottom">
                <span className="pk-ellipsis ph-parsed-text">{PARSED_NAME}</span>
              </Tooltip>
              {f.name !== PARSED_NAME && (
                <button type="button" className="ph-restore" onClick={() => upd('name')(PARSED_NAME)}>
                  Restore
                </button>
              )}
            </div>
          </div>
        </div>

        {/* правая часть, ряды 2-4 */}
        <div className="ph-dims">
          <DimensionsTable cm={cm} inch={inch} setCm={setCm} setInch={setInch} parsed={product.parsed} />
        </div>
      </div>
    </section>
  );
}
