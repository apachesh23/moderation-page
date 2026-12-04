import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { Tooltip } from './Tooltip.jsx';
import './picker.css';

/**
 * Универсальный дропдаун: single / multi, поиск (on / off / auto по порогу), дерево.
 *
 * items: [{ id, label, description?, disabled?, selectable?, color?, depth?, parent?, hasChildren? }]
 * value: id (single) | id[] (multi)
 * search: true | false | 'auto'
 * descMode: 'inline' | 'tooltip'  (как показывать description)
 * chipMode: 'chips' | 'count'     (как показывать выбранное в multi)
 */
export function Picker({
  labelId,
  items,
  value,
  onChange,
  multiple = false,
  search = 'auto',
  searchThreshold = 10,
  tree = false,
  placeholder = 'Select…',
  descMode = 'inline',
  chipMode = 'count', // в поле — первый выбранный + «+N» (запечатано из Lab); 'chips' — чипы в строку
  showColors = true,
  popWidth,
  align = 'left',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const listId = useRef(`pk-${Math.random().toString(36).slice(2, 8)}`).current;

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const selected = multiple ? value : value ? [value] : [];
  const isSelected = (id) => selected.includes(id);
  const canPick = (i) => !i.disabled && i.selectable !== false;
  const showSearch = search === true || (search === 'auto' && items.length > searchThreshold);

  const ancestors = (item) => {
    const out = [];
    let p = item.parent;
    while (p) {
      out.push(p);
      p = byId.get(p)?.parent;
    }
    return out;
  };

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => {
    if (q) {
      const keep = new Set();
      for (const i of items) {
        if (i.label.toLowerCase().includes(q)) {
          keep.add(i.id);
          ancestors(i).forEach((a) => keep.add(a));
        }
      }
      return items.filter((i) => keep.has(i.id));
    }
    if (tree) return items.filter((i) => !ancestors(i).some((a) => collapsed.has(a)));
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, q, collapsed, tree]);

  // закрытие по клику снаружи
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // фокус и активный пункт при открытии
  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const idx = visible.findIndex((i) => isSelected(i.id));
    setActive(idx >= 0 ? idx : 0);
    requestAnimationFrame(() => (showSearch ? searchRef.current : listRef.current)?.focus());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  useEffect(() => setActive(0), [q]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const pick = (item) => {
    if (!canPick(item)) return;
    if (multiple) {
      onChange(isSelected(item.id) ? value.filter((v) => v !== item.id) : [...value, item.id]);
    } else {
      onChange(item.id);
      close();
    }
  };

  const toggleCollapse = (id) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const onKeyDown = (e) => {
    if (!open) {
      if (['ArrowDown', 'Enter', ' '].includes(e.key) && e.target === triggerRef.current) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    const cur = visible[active];
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, visible.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); cur && pick(cur); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (tree && !q && cur?.hasChildren && e.key === 'ArrowRight' && collapsed.has(cur.id)) toggleCollapse(cur.id);
    else if (tree && !q && cur?.hasChildren && e.key === 'ArrowLeft' && !collapsed.has(cur.id)) toggleCollapse(cur.id);
  };

  const highlight = (text) => {
    if (!q) return text;
    const i = text.toLowerCase().indexOf(q);
    if (i < 0) return text;
    return (
      <>
        {text.slice(0, i)}
        <mark>{text.slice(i, i + q.length)}</mark>
        {text.slice(i + q.length)}
      </>
    );
  };

  const dot = (item) => showColors && item?.color && <span className={`pk-dot pk-dot--${item.color}`} />;

  // --- trigger content ---
  let triggerContent;
  if (!selected.length) {
    triggerContent = <span className="pk-placeholder">{placeholder}</span>;
  } else if (!multiple) {
    const it = byId.get(selected[0]);
    triggerContent = (
      <span className="pk-value">
        {dot(it)}
        <span className="pk-ellipsis">{it?.label}</span>
      </span>
    );
  } else if (chipMode === 'count') {
    // через запятую — сколько помещается, остальное «+N»
    triggerContent = <TextFit labels={selected.map((id) => byId.get(id)?.label ?? id)} />;
  } else {
    // чипы в одну строку: сколько влезает по ширине, остальное — «+N» (поле не растёт и не ломает раскладку)
    triggerContent = <ChipsFit ids={selected} byId={byId} onRemove={(id) => onChange(value.filter((v) => v !== id))} />;
  }

  return (
    <div ref={rootRef} className={`picker ${open ? 'is-open' : ''}`} onKeyDown={onKeyDown}>
      <div
        ref={triggerRef}
        role="combobox"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        className={`control pk-trigger ${multiple && chipMode === 'chips' && selected.length ? 'has-chips' : ''}`}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {triggerContent}
        <Icon name="chevronDown" size={14} className="pk-chevron" />
      </div>

      {open && (
        <div className={`pk-pop pk-pop--${align}`} style={popWidth ? { width: popWidth } : undefined}>
          {showSearch && (
            <div className="pk-search">
              <Icon name="search" size={14} />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                aria-label="Search options"
                aria-controls={listId}
                aria-activedescendant={visible[active] ? `${listId}-${active}` : undefined}
              />
            </div>
          )}

          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            tabIndex={-1}
            className="pk-list"
            aria-activedescendant={!showSearch && visible[active] ? `${listId}-${active}` : undefined}
          >
            {visible.map((item, idx) => {
              const sel = isSelected(item.id);
              const pickable = canPick(item);
              return (
                <li
                  key={item.id}
                  id={`${listId}-${idx}`}
                  data-idx={idx}
                  role="option"
                  aria-selected={sel}
                  aria-disabled={!pickable || undefined}
                  className={`pk-opt ${idx === active ? 'is-active' : ''} ${sel ? 'is-selected' : ''} ${!pickable ? 'is-disabled' : ''} ${item.selectable === false ? 'is-group' : ''}`}
                  style={{ paddingLeft: 8 + (item.depth ?? 0) * 18 }}
                  title={descMode === 'tooltip' ? item.description : undefined}
                  onMouseEnter={() => setActive(idx)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => (pickable ? pick(item) : item.hasChildren && !q && toggleCollapse(item.id))}
                >
                  {tree && (
                    item.hasChildren ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        className={`pk-caret ${collapsed.has(item.id) && !q ? '' : 'is-open'}`}
                        aria-label={collapsed.has(item.id) ? 'Expand' : 'Collapse'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCollapse(item.id);
                        }}
                      >
                        <Icon name="chevronRight" size={12} strokeWidth={2.2} />
                      </button>
                    ) : (
                      <span className="pk-caret-spacer" />
                    )
                  )}
                  {multiple && (
                    <span className={`pk-check ${sel ? 'on' : ''}`}>
                      {sel && <Icon name="check" size={11} strokeWidth={3} />}
                    </span>
                  )}
                  {dot(item)}
                  <span className="pk-text">
                    <span className="pk-label">{highlight(item.label)}</span>
                    {descMode === 'inline' && item.description && <span className="pk-desc">{item.description}</span>}
                  </span>
                  {!multiple && sel && <Icon name="check" size={14} strokeWidth={2.2} className="pk-tick" />}
                </li>
              );
            })}
            {!visible.length && <li className="pk-empty">Nothing found</li>}
          </ul>

          {multiple && (
            <div className="pk-foot">
              <span>{selected.length} selected</span>
              <button type="button" className="pk-link" disabled={!selected.length} onClick={() => onChange([])}>
                Clear
              </button>
              <button type="button" className="pk-link pk-link--strong" onClick={close}>
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/*
 * Выбранное в multi (chipMode = 'chips') — одной строкой: видно столько чипов, сколько помещается по ширине поля,
 * остальные — счётчиком «+N» (наведение — тултип со списком скрытых). Первый чип при нехватке места обрезается «…».
 * Ширины меряются по невидимой копии всех чипов; пересчёт при изменении ширины поля (ResizeObserver).
 */
const MORE_W = 34; // место под «+N»
const CHIP_GAP = 4;

function ChipsFit({ ids, byId, onRemove }) {
  const boxRef = useRef(null);
  const measureRef = useRef(null);
  const [fit, setFit] = useState(ids.length);
  const key = ids.join('|');

  useLayoutEffect(() => {
    const box = boxRef.current;
    const m = measureRef.current;
    if (!box || !m) return;
    const calc = () => {
      const W = box.clientWidth;
      const widths = [...m.children].map((c) => c.offsetWidth);
      let used = 0;
      let n = 0;
      for (let i = 0; i < widths.length; i++) {
        const add = (n ? CHIP_GAP : 0) + widths[i];
        const rest = widths.length - (i + 1);
        if (used + add + (rest ? CHIP_GAP + MORE_W : 0) > W) break;
        used += add;
        n++;
      }
      setFit(Math.max(1, n));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(box);
    return () => ro.disconnect();
  }, [key]);

  const label = (id) => byId.get(id)?.label ?? id;
  const chip = (id, live) => (
    <span key={id} className="pk-chip" title={live ? label(id) : undefined}>
      <span className="pk-ellipsis">{label(id)}</span>
      {live ? (
        <button
          type="button"
          className="pk-chip-x"
          aria-label={`Remove ${label(id)}`}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(id);
          }}
        >
          <Icon name="x" size={11} strokeWidth={2.2} />
        </button>
      ) : (
        <span className="pk-chip-x" />
      )}
    </span>
  );
  const hidden = ids.slice(fit);

  return (
    <span className="pk-chips" ref={boxRef}>
      <span className="pk-chips-measure" ref={measureRef} aria-hidden="true">
        {ids.map((id) => chip(id, false))}
      </span>
      {ids.slice(0, fit).map((id) => chip(id, true))}
      {hidden.length > 0 && (
        <Tooltip
          text={`Ещё ${hidden.length}`}
          hint={
            <span className="pk-more-list">
              {hidden.map((id) => (
                <span key={id}>{label(id)}</span>
              ))}
            </span>
          }
          placement="bottom"
        >
          <span className="pk-more">+{hidden.length}</span>
        </Tooltip>
      )}
    </span>
  );
}

/*
 * Выбранное в multi (chipMode = 'count') — текстом через запятую: сколько помещается по ширине поля,
 * остальное — «+N» (наведение — тултип со списком скрытых). Если не помещается даже первый — он обрезается «…».
 * Ширины меряются по невидимой копии; пересчёт при изменении ширины поля.
 */
function TextFit({ labels }) {
  const boxRef = useRef(null);
  const measureRef = useRef(null);
  const [fit, setFit] = useState(labels.length);
  const key = labels.join('|');

  useLayoutEffect(() => {
    const box = boxRef.current;
    const m = measureRef.current;
    if (!box || !m) return;
    const calc = () => {
      const W = box.clientWidth;
      // ширина первых k пунктов вместе с запятыми — по правому краю k-го элемента копии
      const ends = [...m.children].map((c) => c.offsetLeft + c.offsetWidth);
      let n = 0;
      for (let k = 1; k <= ends.length; k++) {
        const rest = ends.length - k;
        if (ends[k - 1] + (rest ? CHIP_GAP + MORE_W : 0) > W) break;
        n = k;
      }
      setFit(Math.max(1, n));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(box);
    return () => ro.disconnect();
  }, [key]);

  const hidden = labels.slice(fit);
  return (
    <span className="pk-textfit" ref={boxRef}>
      <span className="pk-textfit-measure" ref={measureRef} aria-hidden="true">
        {labels.map((l, i) => (
          <span key={i}>
            {i ? ', ' : ''}
            {l}
          </span>
        ))}
      </span>
      <span className="pk-ellipsis pk-textfit-shown">{labels.slice(0, fit).join(', ')}</span>
      {hidden.length > 0 && (
        <Tooltip
          text={`Ещё ${hidden.length}`}
          hint={
            <span className="pk-more-list">
              {hidden.map((l, i) => (
                <span key={i}>{l}</span>
              ))}
            </span>
          }
          placement="bottom"
        >
          <span className="pk-more">+{hidden.length}</span>
        </Tooltip>
      )}
    </span>
  );
}
