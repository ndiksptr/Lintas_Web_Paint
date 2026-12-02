// Properties panel (PRD §6.5): left side on desktop, bottom sheet on phones.
// Shows only the options that make sense for the selection / active tool.

import { useMemo, useState } from 'react';
import { useStore } from '../scene/store.js';
import {
  applyProps, reorderSelected, duplicateSelected, deleteSelected, groupSelected, ungroupSelected,
} from '../scene/actions.js';
import {
  STROKE_COLORS, BACKGROUND_COLORS, STROKE_WIDTHS, FONT_SIZES, ARROWHEADS, SHAPE_TYPES, LINEAR_TYPES,
} from '../scene/elements.js';
import { DRAWING_TOOLS } from '../tools/toolList.js';
import { useT } from '../i18n/index.js';
import ColorPicker from './ColorPicker.jsx';
import IconButton from './IconButton.jsx';
import { Icon } from './Icons.jsx';

function common(elements, key, fallback) {
  if (!elements.length) return fallback;
  const v = elements[0][key];
  return elements.every((e) => e[key] === v) ? v : null;
}

function Section({ title, children }) {
  return (
    <fieldset className="prop-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

function Options({ options, value, onChange, label }) {
  return (
    <div className="option-row" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.label}
          data-tooltip={o.label}
          className={`option-btn ${value === o.value ? 'is-active' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.content}
        </button>
      ))}
    </div>
  );
}

const Preview = {
  fill: (style) => (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="3" y="3" width="16" height="16" rx="3" fill={style === 'solid' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" />
      {(style === 'hachure' || style === 'cross-hatch') && (
        <path d="M5 13l8-8M5 18l13-13M10 18l8-8" stroke="currentColor" strokeWidth="1.2" />
      )}
      {style === 'cross-hatch' && <path d="M5 9l8 8M5 4.5l13 13M10 4.5l8 8" stroke="currentColor" strokeWidth="1.2" />}
    </svg>
  ),
  width: (w) => (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <path d="M3 11h16" stroke="currentColor" strokeWidth={w === 1 ? 1.2 : w === 2 ? 2.5 : 4.5} strokeLinecap="round" />
    </svg>
  ),
  style: (s) => (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <path d="M3 11h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray={s === 'dashed' ? '5 4' : s === 'dotted' ? '0.5 4' : undefined} />
    </svg>
  ),
  slop: (r) => (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      {r === 0 && <path d="M3 15c4-6 10-6 16-6" />}
      {r === 1 && <path d="M3 15c4-6 10-6 16-6M3.5 16c4-7 9-6.5 15-7.5" />}
      {r === 2 && <path d="M3 15c3-4 4-8 8-6s4-2 8 0M3.5 17c4-6 6-5 8-8s6 1 7-2" />}
    </svg>
  ),
  edge: (round) => (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      {round ? <path d="M4 18V10a6 6 0 0 1 6-6h8" /> : <path d="M4 18V4h14" />}
    </svg>
  ),
  head: (type, flip) => (
    <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M3 11h18" />
      {type === 'arrow' && <path d="M15 6l6 5-6 5" />}
      {type === 'triangle' && <path d="M15 6l6 5-6 5z" fill="currentColor" />}
      {type === 'dot' && <circle cx="19" cy="11" r="3" fill="currentColor" />}
      {type === 'bar' && <path d="M21 5.5v11" />}
    </svg>
  ),
};

export default function PropertiesPanel() {
  const t = useT();
  const elements = useStore((s) => s.elements);
  const selectedIds = useStore((s) => s.selectedIds);
  const tool = useStore((s) => s.tool);
  const item = useStore((s) => s.currentItem);
  const editingText = useStore((s) => s.editingTextId);
  const [sheetOpen, setSheetOpen] = useState(false);

  const selected = useMemo(() => elements.filter((e) => selectedIds[e.id]), [elements, selectedIds]);
  const boundTexts = useMemo(() => {
    const ids = new Set(selected.map((e) => e.id));
    return elements.filter((e) => e.containerId && ids.has(e.containerId));
  }, [elements, selected]);

  const hasSelection = selected.length > 0;
  const editingEl = editingText ? elements.find((e) => e.id === editingText) : null;
  const visible = hasSelection || DRAWING_TOOLS.has(tool) || !!editingEl;
  if (!visible) return null;

  // which kinds of elements the panel is about
  const subject = hasSelection ? selected : editingEl ? [editingEl] : [{ type: tool === 'draw' ? 'draw' : tool, ...item }];
  const types = new Set(subject.map((e) => e.type));
  const textTargets = hasSelection ? [...selected.filter((e) => e.type === 'text'), ...boundTexts] : subject.filter((e) => e.type === 'text');
  const has = (pred) => [...types].some(pred);

  const v = (key, list = subject) => (hasSelection || editingEl ? common(list, key, item[key]) : item[key]);

  const showStroke = has((tp) => tp !== 'image');
  const showBg = has((tp) => SHAPE_TYPES.has(tp));
  const showWidth = has((tp) => SHAPE_TYPES.has(tp) || LINEAR_TYPES.has(tp) || tp === 'draw');
  const showStyle = has((tp) => SHAPE_TYPES.has(tp) || LINEAR_TYPES.has(tp));
  const showEdges = has((tp) => tp === 'rectangle' || tp === 'diamond' || LINEAR_TYPES.has(tp));
  const showArrowheads = types.has('arrow');
  const showText = textTargets.length > 0 || types.has('text');
  const showAlign = has((tp) => tp === 'text') && !textTargets.every((e) => e.containerId);
  const groupable = selected.length > 1;
  const grouped = selected.some((e) => e.groupIds.length);
  const set = (patch) => applyProps(patch);
  const fontSizeValue = textTargets.length ? common(textTargets, 'fontSize', item.fontSize) : item.fontSize;
  const fontFamilyValue = textTargets.length ? common(textTargets, 'fontFamily', item.fontFamily) : item.fontFamily;

  return (
    <>
      <button
        type="button"
        className={`props-sheet-toggle island ${sheetOpen ? 'is-active' : ''}`}
        aria-label={sheetOpen ? t('props.hide') : t('props.show')}
        aria-expanded={sheetOpen}
        onClick={() => setSheetOpen(!sheetOpen)}
      >
        <Icon name="sliders" />
      </button>
      <aside className={`properties island ${sheetOpen ? 'sheet-open' : ''}`} aria-label={t('props.title')}>
        <div className="sheet-header">
          <strong>{t('props.title')}</strong>
          <button type="button" className="icon-btn" aria-label={t('props.hide')} onClick={() => setSheetOpen(false)}>
            <Icon name="close" />
          </button>
        </div>
        {showStroke && (
          <Section title={t('props.stroke')}>
            <ColorPicker colors={STROKE_COLORS} value={v('strokeColor')} onChange={(c) => set({ strokeColor: c })} label={t('props.stroke')} />
          </Section>
        )}
        {showBg && (
          <Section title={t('props.background')}>
            <ColorPicker
              colors={BACKGROUND_COLORS}
              value={v('backgroundColor', subject.filter((e) => SHAPE_TYPES.has(e.type)))}
              onChange={(c) => set({ backgroundColor: c })}
              label={t('props.background')}
            />
          </Section>
        )}
        {showBg && (
          <Section title={t('props.fill')}>
            <Options
              label={t('props.fill')}
              value={v('fillStyle', subject.filter((e) => SHAPE_TYPES.has(e.type)))}
              onChange={(fillStyle) => set({ fillStyle })}
              options={['none', 'hachure', 'cross-hatch', 'solid'].map((f) => ({ value: f, label: t(`fill.${f}`), content: Preview.fill(f) }))}
            />
          </Section>
        )}
        {showWidth && (
          <Section title={t('props.strokeWidth')}>
            <Options
              label={t('props.strokeWidth')}
              value={v('strokeWidth', subject.filter((e) => e.type !== 'text' && e.type !== 'image'))}
              onChange={(strokeWidth) => set({ strokeWidth })}
              options={STROKE_WIDTHS.map((w, i) => ({ value: w, label: t(`width.${['thin', 'medium', 'bold'][i]}`), content: Preview.width(w) }))}
            />
          </Section>
        )}
        {showStyle && (
          <Section title={t('props.strokeStyle')}>
            <Options
              label={t('props.strokeStyle')}
              value={v('strokeStyle', subject.filter((e) => SHAPE_TYPES.has(e.type) || LINEAR_TYPES.has(e.type)))}
              onChange={(strokeStyle) => set({ strokeStyle })}
              options={['solid', 'dashed', 'dotted'].map((s) => ({ value: s, label: t(`style.${s}`), content: Preview.style(s) }))}
            />
          </Section>
        )}
        {showStyle && (
          <Section title={t('props.sloppiness')}>
            <Options
              label={t('props.sloppiness')}
              value={v('roughness', subject.filter((e) => SHAPE_TYPES.has(e.type) || LINEAR_TYPES.has(e.type)))}
              onChange={(roughness) => set({ roughness })}
              options={['architect', 'artist', 'cartoonist'].map((s, i) => ({ value: i, label: t(`slop.${s}`), content: Preview.slop(i) }))}
            />
          </Section>
        )}
        {showEdges && (
          <Section title={t('props.edges')}>
            <Options
              label={t('props.edges')}
              value={v('roundness', subject.filter((e) => e.type === 'rectangle' || e.type === 'diamond' || LINEAR_TYPES.has(e.type)))}
              onChange={(roundness) => set({ roundness })}
              options={[
                { value: 'sharp', label: t('edges.sharp'), content: Preview.edge(false) },
                { value: 'round', label: t('edges.round'), content: Preview.edge(true) },
              ]}
            />
          </Section>
        )}
        {showArrowheads && (
          <Section title={t('props.arrowheads')}>
            <div className="arrowheads">
              <label className="select-wrap">
                <span>{t('arrowhead.start')}</span>
                <select
                  value={String(v('startArrowhead', subject.filter((e) => e.type === 'arrow')) ?? 'null')}
                  onChange={(e) => set({ startArrowhead: e.target.value === 'null' ? null : e.target.value })}
                >
                  {ARROWHEADS.map((a) => (
                    <option key={String(a)} value={String(a)}>{t(`arrowhead.${a || 'none'}`)}</option>
                  ))}
                </select>
              </label>
              <label className="select-wrap">
                <span>{t('arrowhead.end')}</span>
                <select
                  value={String(v('endArrowhead', subject.filter((e) => e.type === 'arrow')) ?? 'null')}
                  onChange={(e) => set({ endArrowhead: e.target.value === 'null' ? null : e.target.value })}
                >
                  {ARROWHEADS.map((a) => (
                    <option key={String(a)} value={String(a)}>{t(`arrowhead.${a || 'none'}`)}</option>
                  ))}
                </select>
              </label>
            </div>
          </Section>
        )}
        {showText && (
          <Section title={t('props.fontFamily')}>
            <Options
              label={t('props.fontFamily')}
              value={fontFamilyValue}
              onChange={(fontFamily) => set({ fontFamily })}
              options={[
                { value: 'hand', label: t('font.hand'), content: <span className="font-sample hand">Aa</span> },
                { value: 'normal', label: t('font.normal'), content: <span className="font-sample normal">Aa</span> },
                { value: 'code', label: t('font.code'), content: <span className="font-sample code">{'</>'}</span> },
              ]}
            />
          </Section>
        )}
        {showText && (
          <Section title={t('props.fontSize')}>
            <Options
              label={t('props.fontSize')}
              value={fontSizeValue}
              onChange={(fontSize) => set({ fontSize })}
              options={Object.entries(FONT_SIZES).map(([k, size]) => ({ value: size, label: `${k} (${size}px)`, content: <span className="size-label">{k}</span> }))}
            />
          </Section>
        )}
        {showAlign && (
          <Section title={t('props.textAlign')}>
            <Options
              label={t('props.textAlign')}
              value={v('textAlign', subject.filter((e) => e.type === 'text'))}
              onChange={(textAlign) => set({ textAlign })}
              options={['left', 'center', 'right'].map((a) => ({
                value: a,
                label: t(`align.${a}`),
                content: <Icon name={`align${a[0].toUpperCase()}${a.slice(1)}`} size={18} />,
              }))}
            />
          </Section>
        )}
        <Section title={t('props.opacity')}>
          <div className="opacity-row">
            <input
              type="range"
              min="0"
              max="100"
              step="10"
              aria-label={t('props.opacity')}
              value={v('opacity') ?? 100}
              onChange={(e) => set({ opacity: Number(e.target.value) })}
            />
            <span className="opacity-value">{v('opacity') ?? '–'}</span>
          </div>
        </Section>
        {hasSelection && (
          <Section title={t('props.layers')}>
            <div className="option-row">
              <IconButton icon="toBack" label={t('layer.back')} shortcut="Ctrl+Shift+[" onClick={() => reorderSelected('back')} tooltip="top" />
              <IconButton icon="backward" label={t('layer.backward')} shortcut="Ctrl+[" onClick={() => reorderSelected('backward')} tooltip="top" />
              <IconButton icon="forward" label={t('layer.forward')} shortcut="Ctrl+]" onClick={() => reorderSelected('forward')} tooltip="top" />
              <IconButton icon="toFront" label={t('layer.front')} shortcut="Ctrl+Shift+]" onClick={() => reorderSelected('front')} tooltip="top" />
            </div>
          </Section>
        )}
        {hasSelection && (
          <Section title={t('props.actions')}>
            <div className="option-row">
              <IconButton icon="copy" label={t('action.duplicate')} shortcut="Ctrl+D" onClick={duplicateSelected} tooltip="top" />
              <IconButton icon="trash" label={t('action.delete')} shortcut="Delete" onClick={deleteSelected} tooltip="top" />
              {groupable && <IconButton icon="group" label={t('action.group')} shortcut="Ctrl+G" onClick={groupSelected} tooltip="top" />}
              {grouped && <IconButton icon="ungroup" label={t('action.ungroup')} shortcut="Ctrl+Shift+G" onClick={ungroupSelected} tooltip="top" />}
            </div>
          </Section>
        )}
      </aside>
    </>
  );
}
