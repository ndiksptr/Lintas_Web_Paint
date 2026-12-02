// Floating toolbar: top center on desktop, bottom on phones (PRD §6.4).

import { useStore } from '../scene/store.js';
import { toggleToolLock } from '../scene/actions.js';
import { selectTool } from '../tools/controller.js';
import { TOOLS } from '../tools/toolList.js';
import { useT } from '../i18n/index.js';
import IconButton from './IconButton.jsx';

export default function Toolbar() {
  const tool = useStore((s) => s.tool);
  const locked = useStore((s) => s.toolLocked);
  const t = useT();

  return (
    <div className="toolbar island" role="toolbar" aria-label={t('tool.toolbar')}>
      <IconButton
        icon={locked ? 'lock' : 'unlock'}
        label={t('tool.lock')}
        shortcut="Q"
        active={locked}
        onClick={toggleToolLock}
        className="tool-lock"
      />
      <span className="toolbar-divider" aria-hidden="true" />
      {TOOLS.map((tl) => (
        <IconButton
          key={tl.id}
          icon={tl.id}
          label={t(tl.label)}
          shortcut={tl.shortcut}
          keyHint={tl.keys.find((k) => /\d/.test(k))}
          active={tool === tl.id}
          onClick={() => selectTool(tl.id)}
          className={`tool-${tl.id}`}
        />
      ))}
    </div>
  );
}
