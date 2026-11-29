import { useState } from 'react';
import { Picker } from './Picker.jsx';
import { Icon } from './Icon.jsx';
import { RETAILERS } from '../data/mock.js';
import { useProduct } from '../data/useProduct.js';

/*
 * Копирование товара в другого ретейлера.
 * Защита от случайного нажатия: выбор ретейлера → кнопка «Copy…» → явное подтверждение с названием.
 */
export function CopyProduct() {
  const product = useProduct();
  const sku = product.externalId;
  const TARGETS = RETAILERS.filter((r) => r.id !== product.retailer);
  const [target, setTarget] = useState('');
  const [step, setStep] = useState('select'); // select | confirm | done

  if (step === 'done') {
    return (
      <div className="cp cp--done" role="status">
        <Icon name="check" size={14} strokeWidth={2.4} />
        <span>Copied to <b>{target}</b> (mock)</span>
        <button type="button" className="pk-link" onClick={() => { setTarget(''); setStep('select'); }}>OK</button>
      </div>
    );
  }

  return (
    <div className="cp">
      <div className="cp-title">
        <span className="sec">Copy product to retailer</span>
      </div>

      {step === 'select' ? (
        <div className="cp-row">
          <div className="cp-picker">
            <span id="cp-label" className="sr-only">Target retailer</span>
            <Picker labelId="cp-label" items={TARGETS} value={target} onChange={setTarget} search placeholder="Select retailer…" />
          </div>
          <button type="button" className="btn" disabled={!target} onClick={() => setStep('confirm')}>
            Copy…
          </button>
        </div>
      ) : (
        <div className="cp-confirm" role="alertdialog" aria-label="Confirm copy">
          <p>
            Create a copy of <b>{sku}</b> in <b>{target}</b>?
          </p>
          <div className="cp-row cp-row--end">
            <button type="button" className="btn" onClick={() => setStep('select')}>Cancel</button>
            <button type="button" className="btn btn--warn" onClick={() => setStep('done')}>Copy product</button>
          </div>
        </div>
      )}
    </div>
  );
}
