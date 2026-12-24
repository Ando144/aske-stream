import { lazy, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../i18n';

/** Shown instead of a part whose files could not be loaded; in a sheet if it can be closed. */
function LoadFailed({ onClose }: { onClose?: () => void }) {
  const t = useT();
  const message = (
    <>
      <p>{t('part.loadFailed')}</p>
      <div className="row">
        <button className="btn primary" onClick={() => location.reload()}>
          {t('part.reload')}
        </button>
        {onClose && (
          <button className="btn" onClick={onClose}>
            {t('common.close')}
          </button>
        )}
      </div>
    </>
  );
  if (!onClose) return <div className="page">{message}</div>;
  return createPortal(
    <div className="backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        {message}
      </div>
    </div>,
    document.body,
  );
}

/** `lazy()` that explains a failed load instead of leaving the whole app blank. */
export function lazyPart<P extends object>(load: () => Promise<ComponentType<P>>) {
  return lazy(async (): Promise<{ default: ComponentType<P> }> => {
    try {
      return { default: await load() };
    } catch (err) {
      console.error('Could not load a part of the app', err);
      return { default: LoadFailed as ComponentType<P> };
    }
  });
}
