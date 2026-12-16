import { useState, type JSX } from 'react';
import { ArrowRightLeft, ChevronRight, Download } from 'lucide-react';
import { useLocation } from 'wouter';
import { useT, type MessageKey } from '../../i18n';
import '../../importHelp.css';

interface PathRowProps {
  Icon: typeof Download;
  title: MessageKey;
  hint: MessageKey;
  badge?: MessageKey;
  onClick(): void;
}

function PathRow({ Icon, title, hint, badge, onClick }: PathRowProps) {
  const t = useT();
  return (
    <button type="button" className="imp-option" onClick={onClick}>
      <span className="imp-option-icon">
        <Icon size={18} aria-hidden />
      </span>
      <span className="imp-option-text">
        <strong>{t(title)}</strong>
        {badge && <span className="imp-option-badge">{t(badge)}</span>}
        <span>{t(hint)}</span>
      </span>
      <ChevronRight className="imp-option-chevron" size={18} aria-hidden />
    </button>
  );
}

/** Inline rather than a sheet: one of its hosts already lives inside a sheet. */
export function TruncatedHelp({
  onLeave,
  onFile,
}: {
  onLeave?(): void;
  onFile?(): void;
}): JSX.Element {
  const t = useT();
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const leaveTo = (path: string) => {
    onLeave?.();
    navigate(path);
  };
  return (
    <div className="imp-trunc">
      <p className="small">{t('imp.trunc.text')}</p>
      <button
        type="button"
        className="btn small"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t('imp.trunc.action')}
      </button>
      {open && (
        <>
          <PathRow
            Icon={ArrowRightLeft}
            title="imp.trunc.ytMusic"
            badge="imp.trunc.recommended"
            hint="imp.trunc.ytMusicHint"
            onClick={() => leaveTo('/spotify?guide=viaYtMusic')}
          />
          <PathRow
            Icon={Download}
            title="imp.trunc.file"
            hint="imp.trunc.fileHint"
            onClick={onFile ?? (() => leaveTo('/spotify'))}
          />
        </>
      )}
    </div>
  );
}
