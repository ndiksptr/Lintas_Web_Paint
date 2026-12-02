// Quick swatches plus a custom colour (native picker + hex input).

import { useEffect, useState } from 'react';
import { useT } from '../i18n/index.js';

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeHex(v) {
  if (!HEX.test(v)) return null;
  if (v.length === 4) return '#' + v.slice(1).split('').map((c) => c + c).join('');
  return v.toLowerCase();
}

export default function ColorPicker({ colors, value, onChange, label }) {
  const t = useT();
  const [hex, setHex] = useState(value && value !== 'transparent' ? value : '');
  useEffect(() => {
    setHex(value && value !== 'transparent' ? value : '');
  }, [value]);

  const isCustom = value && !colors.includes(value);

  return (
    <div className="color-picker" role="group" aria-label={label}>
      <div className="swatches">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            className={`swatch ${c === 'transparent' ? 'swatch-transparent' : ''} ${value === c ? 'is-active' : ''}`}
            style={c === 'transparent' ? undefined : { background: c }}
            aria-label={c === 'transparent' ? t('props.transparent') : c}
            aria-pressed={value === c}
            data-tooltip={c === 'transparent' ? t('props.transparent') : c}
            onClick={() => onChange(c)}
          />
        ))}
        <span className="swatch-sep" aria-hidden="true" />
        <label
          className={`swatch swatch-custom ${isCustom ? 'is-active' : ''}`}
          style={isCustom ? { background: value } : undefined}
          data-tooltip={t('props.custom')}
        >
          <input
            type="color"
            aria-label={t('props.custom')}
            value={normalizeHex(value || '') || '#000000'}
            onChange={(e) => onChange(e.target.value)}
          />
        </label>
      </div>
      <div className="hex-input">
        <span aria-hidden="true">#</span>
        <input
          type="text"
          aria-label={`${label} (hex)`}
          value={hex.replace('#', '')}
          maxLength={6}
          spellCheck={false}
          placeholder="—"
          onChange={(e) => {
            const v = '#' + e.target.value.replace(/[^0-9a-f]/gi, '');
            setHex(v);
            const n = normalizeHex(v);
            if (n && (v.length === 7 || v.length === 4)) onChange(n);
          }}
        />
      </div>
    </div>
  );
}
