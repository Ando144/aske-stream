import { Suspense, useState } from 'react';
import { LazyHelpSheetDialog } from '../help/lazy';
import { useT } from '../i18n';

/** A help article in a sheet; the articles load apart from the rest of the app. */
export function HelpSheet({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <Suspense fallback={null}>
      <LazyHelpSheetDialog id={id} onClose={onClose} />
    </Suspense>
  );
}

/** A small "Learn more" link that opens an article in a sheet. */
export function HelpButton({ id, label }: { id: string; label?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="help-link" onClick={() => setOpen(true)}>
        {label ?? t('help.learnMore')}
      </button>
      {open && <HelpSheet id={id} onClose={() => setOpen(false)} />}
    </>
  );
}
