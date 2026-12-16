import { X } from 'lucide-react';
import { useT } from '../../i18n';
import { Sheet } from '../Sheet';
import { Queue } from './DownloadQueue';

export function QueueSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Sheet label={t('dlh.queue.sheetTitle')} onClose={onClose}>
      <div className="dlh-sheet">
        <header className="dlh-sheet-head">
          <h2>{t('dlh.queue.sheetTitle')}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('common.close')}
            onClick={onClose}
          >
            <X size={20} aria-hidden />
          </button>
        </header>
        <Queue />
      </div>
    </Sheet>
  );
}
