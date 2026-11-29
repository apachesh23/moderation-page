import { useEffect, useId, useRef, useState } from 'react';
import { Help, Checkbox, TagInput } from './Controls.jsx';
import { Picker } from './Picker.jsx';
import { CopyProduct } from './CopyProduct.jsx';
import { useLab } from '../lab/LabContext.jsx';

/*
 * Additional Properties: перенос макета из userscript «Admin CompareBag — Additional Properties redesign 6.0.0».
 * Слева сетка 3 колонки + блок Info, справа галочки по группам + Edit Attributes.
 * Подсветка изменённых значений (жёлтым), как non-default-value в оригинале.
 */

const DEFAULTS = {
  groupNames: [],
  excludeStacking: '',
  excludeLBXL: '',
  locations: [],
  volumeRatio: '',
  catalogItemId: '',
  stickyPoints: [],
  volumeCoefficient: '',
  relativeItems: '',
  disabledFeatures: [],
  deviceFitCoefficient: '',
  variationIds: '',
  rotationEnabled: '',
  sleeveSize: '',
  referenceNumber: '',
  disclaimerTags: [],
  price: '',
  basePrice: '',
  ready3d: false,
  is3dBased: false,
  aiGenerated: false,
  excludeStaticImagery: false,
  disableRotation: false,
  excludeDeviceFit: false,
  excludeFixedSize: false,
  disableProductUpdate: false,
  excludeFromCount: false,
  excludeFromDiscount: false,
  stackBack: false,
  stackFront: false,
  stackOther: false,
  hideProductLink: false,
};

// значения «от сервиса» для select'ов с переопределением (мок)
const SERVICE = { excludeStacking: false, excludeLBXL: false, rotationEnabled: true };

function Field({ label, help, changed, children, labelFor, labelId, prefix }) {
  return (
    <div className={`ap-field ${changed ? 'is-changed' : ''}`}>
      <div className="ap-label">
        {prefix}
        <label id={labelId} htmlFor={labelFor}>{label}</label>
        {help && <Help />}
      </div>
      {children}
    </div>
  );
}

export function AdditionalProperties({ open, onClose, toggleRef }) {
  const { lab } = useLab();
  const [v, setV] = useState(DEFAULTS);
  const set = (k) => (val) => setV((p) => ({ ...p, [k]: val }));
  const changed = (k) => JSON.stringify(v[k]) !== JSON.stringify(DEFAULTS[k]);
  const uid = useId();
  const fid = (k) => `${uid}-${k}`;
  const rootRef = useRef(null);

  // открывается поверх страницы: закрытие по клику вне блока и по Esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (rootRef.current?.contains(e.target) || toggleRef?.current?.contains(e.target)) return;
      if (e.target.closest?.('.lab-panel, .lab-tab')) return;
      onClose();
    };
    const onKey = (e) => {
      // Esc внутри открытого дропдауна закрывает только дропдаун
      if (e.key === 'Escape' && !e.target.closest?.('.picker.is-open')) onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, toggleRef]);

  if (!open) return null;

  const text = (k, label, help = true, type = 'text') => (
    <Field label={label} help={help} changed={changed(k)} labelFor={fid(k)}>
      <input
        id={fid(k)}
        className="control"
        type={type}
        inputMode={type === 'number' ? 'decimal' : undefined}
        value={v[k]}
        onChange={(e) => set(k)(e.target.value)}
      />
    </Field>
  );

  const tags = (k, label, { help = true, add = false } = {}) => (
    <Field label={label} help={help} changed={changed(k)} labelFor={fid(k)}>
      <TagInput id={fid(k)} value={v[k]} onChange={set(k)} placeholder={label} addButton={add} />
    </Field>
  );

  // select с переопределением: disabled-галочка рядом с подписью = итоговое значение (в т.ч. от сервиса)
  const tri = (k, label, empty = 'Set by service') => {
    const effective = v[k] === '' ? SERVICE[k] : v[k] === 'True';
    const items = [
      { id: '', label: empty },
      { id: 'True', label: 'True' },
      { id: 'False', label: 'False' },
    ];
    return (
      <Field
        label={label}
        help
        changed={changed(k)}
        labelId={fid(k)}
        prefix={<input type="checkbox" className="ap-inherited" checked={effective} disabled readOnly aria-label={`${label}: effective value`} />}
      >
        <Picker labelId={fid(k)} items={items} value={v[k]} onChange={set(k)} search={false} placeholder={empty} />
      </Field>
    );
  };

  const cb = (k, label, help) => <Checkbox label={label} checked={v[k]} onChange={set(k)} help={help} changed={changed(k)} />;

  return (
    <div ref={rootRef} className="ap ap--overlay" role="region" aria-label="Additional Properties">
      <div className="ap-left">
        <div className="ap-main">
          {tags('groupNames', 'Group Names', { add: true })}
          {tri('excludeStacking', 'Exclude Stacking')}
          {tri('excludeLBXL', 'Exclude LB/XL')}

          {tags('locations', 'Product Locations', { add: true })}
          {text('volumeRatio', 'Volume Ratio', true, 'number')}
          {text('catalogItemId', 'Catalog Item Id')}

          {tags('stickyPoints', 'Available Sticky Points', { help: false })}
          {text('volumeCoefficient', 'Volume Coefficient', true, 'number')}
          {text('relativeItems', 'Relative Items')}

          {tags('disabledFeatures', 'Disabled Features')}
          {text('deviceFitCoefficient', 'Device Fit Coefficient', true, 'number')}
          {text('variationIds', 'Variation Ids')}

          {tri('rotationEnabled', 'Rotation Enabled', 'Not Set')}
          {text('sleeveSize', 'Sleeve Size')}
          {text('referenceNumber', 'Reference Number')}

          {tags('disclaimerTags', 'Disclaimer Tags')}
          {text('price', 'Price', false, 'number')}
          {text('basePrice', 'Base Price', false, 'number')}
        </div>

        <div className="ap-info">
          <div className="sec">Info</div>
          <div className="ap-info-grid">
            <div className="ap-info-row">
              <span className="ap-info-k">Projections Generation</span>
              <span className="ap-ok">done · 03/11/2026 08:50:05</span>
            </div>
            <div className="ap-info-row">
              <span className="ap-info-k">Available Extensions <Help /></span>
              <span>Front: webp</span>
            </div>
            <div className="ap-info-row">
              <span className="ap-info-k">Widget Thumbs Generation</span>
              <span className="ap-ok">done · 22/11/2026 02:03:15</span>
            </div>
            <div className="ap-info-row">
              <span className="ap-info-k">List of composite items</span>
              <span className="ap-muted">No composite items</span>
            </div>
          </div>
        </div>
      </div>

      <div className="ap-right">
        <div className="ap-side">
          <div className="ap-group">
            <div className="ap-gtitle">3D &amp; media</div>
            {cb('ready3d', 'Ready for 3D')}
            {cb('is3dBased', 'Is 3D-based', true)}
            {cb('aiGenerated', 'AI Generated')}
            {cb('excludeStaticImagery', 'Exclude Static Imagery', true)}
          </div>
          <div className="ap-group">
            <div className="ap-gtitle">Behavior</div>
            {cb('disableRotation', 'Disable Rotation')}
            {cb('excludeDeviceFit', 'Exclude Device Fit', true)}
            {cb('excludeFixedSize', 'Exclude FixedSize')}
            {cb('disableProductUpdate', 'Disable product update', true)}
          </div>
          <div className="ap-group">
            <div className="ap-gtitle">Pricing</div>
            {cb('excludeFromCount', 'Exclude from Count', true)}
            {cb('excludeFromDiscount', 'Exclude from Discount', true)}
          </div>
          <div className="ap-group">
            <div className="ap-gtitle">Stacking Position</div>
            <div className="ap-inline-checks">
              {cb('stackBack', 'Back')}
              {cb('stackFront', 'Front')}
              {cb('stackOther', 'Other')}
            </div>
          </div>
          <div className="ap-group">
            <div className="ap-gtitle">Other</div>
            {cb('hideProductLink', 'Hide Product Link', true)}
          </div>
        </div>
        <button type="button" className="btn btn--primary ap-edit">Edit Attributes</button>
        {lab.copyPlacement === 'additional' && (
          <div className="ap-admin">
            <CopyProduct />
          </div>
        )}
      </div>
    </div>
  );
}
