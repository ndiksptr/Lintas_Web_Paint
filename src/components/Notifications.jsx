// Confirm dialog, toasts, storage warning banner and the PWA update prompt.

import { useStore, setState } from '../scene/store.js';
import { useT } from '../i18n/index.js';
import Modal from './Modal.jsx';
import { Icon } from './Icons.jsx';

export function ConfirmDialog() {
  const confirm = useStore((s) => s.confirm);
  const t = useT();
  if (!confirm) return null;
  const close = () => setState({ confirm: null });
  return (
    <Modal title={confirm.title} onClose={close} className="confirm-dialog" closeLabel={t('confirm.cancel')}>
      <p>{confirm.message}</p>
      <div className="confirm-buttons">
        <button type="button" className="btn" onClick={close}>{t('confirm.cancel')}</button>
        <button
          type="button"
          className={`btn ${confirm.danger ? 'btn-danger' : 'btn-primary'}`}
          data-autofocus
          onClick={() => {
            close();
            confirm.onConfirm();
          }}
        >
          {confirm.confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Toasts() {
  const toast = useStore((s) => s.toast);
  const update = useStore((s) => s.updateAvailable);
  const t = useT();
  return (
    <div className="toasts" aria-live="polite">
      {update && (
        <div className="toast island">
          <span>{t('toast.updateAvailable')}</span>
          <button type="button" className="btn btn-primary btn-small" onClick={() => update()}>{t('toast.reload')}</button>
          <button type="button" className="icon-btn" aria-label={t('toast.dismiss')} onClick={() => setState({ updateAvailable: null })}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      {toast && (
        <div key={toast.id} className={`toast island toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
          <span>{toast.message}</span>
          <button type="button" className="icon-btn" aria-label={t('toast.dismiss')} onClick={() => setState({ toast: null })}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

export function StorageBanner() {
  const warn = useStore((s) => s.storageWarning);
  const t = useT();
  if (!warn) return null;
  return (
    <div className="storage-banner" role="alert">
      <span>{t('banner.storage')}</span>
      <button type="button" className="icon-btn" aria-label={t('toast.dismiss')} onClick={() => setState({ storageWarning: null })}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
