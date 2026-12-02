// Help dialog with all keyboard shortcuts grouped by category (F-170).

import { setState } from '../scene/store.js';
import { TOOLS } from '../tools/toolList.js';
import { useT } from '../i18n/index.js';
import Modal from './Modal.jsx';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const mod = (s) => (isMac ? s.replace(/Ctrl/g, '⌘').replace(/Alt/g, '⌥') : s);

function Keys({ value }) {
  return (
    <span className="keys">
      {value.split(' / ').map((combo, i) => (
        <span key={i}>
          {i > 0 && <span className="keys-or">/</span>}
          {combo.split('+').filter(Boolean).map((k, j) => (
            <kbd key={j}>{mod(k)}</kbd>
          ))}
          {combo.endsWith('++') && <kbd>+</kbd>}
        </span>
      ))}
    </span>
  );
}

export default function HelpDialog() {
  const t = useT();
  const groups = [
    {
      title: t('help.tools'),
      rows: [
        ...TOOLS.map((tl) => [t(tl.label), tl.shortcut]),
        [t('help.lock'), 'Q'],
      ],
    },
    {
      title: t('help.editing'),
      rows: [
        [t('help.undo'), 'Ctrl+Z'],
        [t('help.redo'), 'Ctrl+Shift+Z / Ctrl+Y'],
        [t('help.copy'), 'Ctrl+C'],
        [t('help.paste'), 'Ctrl+V'],
        [t('help.cut'), 'Ctrl+X'],
        [t('help.duplicate'), 'Ctrl+D'],
        [t('help.selectAll'), 'Ctrl+A'],
        [t('help.delete'), 'Delete / Backspace'],
        [t('help.group'), 'Ctrl+G'],
        [t('help.ungroup'), 'Ctrl+Shift+G'],
        [t('help.forward'), 'Ctrl+]'],
        [t('help.backward'), 'Ctrl+['],
        [t('help.front'), 'Ctrl+Shift+]'],
        [t('help.back'), 'Ctrl+Shift+['],
        [t('help.nudge'), '← / ↑ / → / ↓'],
        [t('help.proportions'), 'Shift'],
        [t('help.editText'), `${t('help.doubleClick')} / Enter`],
        [t('help.editLine'), `${t('help.doubleClick')} / Enter`],
        [t('help.label'), t('help.doubleClick')],
        [t('help.multiPoint'), `${t('help.click')} / Enter / Esc`],
      ],
    },
    {
      title: t('help.view'),
      rows: [
        [t('help.zoomIn'), 'Ctrl++'],
        [t('help.zoomOut'), 'Ctrl+-'],
        [t('help.zoomReset'), 'Ctrl+0'],
        [t('help.zoomFit'), 'Shift+1'],
        [t('help.pan'), `${t('help.space')}+${t('help.drag')} / ${t('help.wheel')}`],
        [t('help.dark'), 'Shift+Alt+D'],
        [t('help.grid'), "Ctrl+'"],
      ],
    },
    {
      title: t('help.file'),
      rows: [
        [t('help.saveFile'), 'Ctrl+S'],
        [t('help.openFile'), 'Ctrl+O'],
        [t('help.export'), 'Ctrl+Shift+E'],
        [t('help.copyPng'), 'Ctrl+Shift+C'],
      ],
    },
    {
      title: t('help.other'),
      rows: [
        [t('help.help'), '?'],
        [t('help.cancel'), 'Esc'],
      ],
    },
  ];

  return (
    <Modal title={t('help.title')} onClose={() => setState({ dialog: null })} className="help-dialog" closeLabel={t('export.close')}>
      <div className="help-grid">
        {groups.map((g) => (
          <section key={g.title} className="help-group">
            <h3>{g.title}</h3>
            <table>
              <tbody>
                {g.rows.map(([label, keys]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td><Keys value={keys} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </Modal>
  );
}
