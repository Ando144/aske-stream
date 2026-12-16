import { useState } from 'react';
import { ArrowLeft, ArrowRightLeft, Check, ChevronRight, Download, Share2 } from 'lucide-react';
import { useLocation } from 'wouter';
import { useT, type MessageKey } from '../../i18n';
import { isNative } from '../../native/platform';
import { useImportHelp } from '../../stores/importHelp';
import { HelpButton } from '../HelpSheet';
import { PasteLink } from './PasteLink';

interface OptionRowProps {
  Icon: typeof Check;
  title: MessageKey;
  hint: MessageKey;
  expanded?: boolean;
  onClick(): void;
}

function OptionRow({ Icon, title, hint, expanded, onClick }: OptionRowProps) {
  const t = useT();
  return (
    <button type="button" className="imp-option" aria-expanded={expanded} onClick={onClick}>
      <span className="imp-option-icon">
        <Icon size={18} aria-hidden />
      </span>
      <span className="imp-option-text">
        <strong>{t(title)}</strong>
        <span>{t(hint)}</span>
      </span>
      <ChevronRight className="imp-option-chevron" size={18} aria-hidden />
    </button>
  );
}

export function MoreOptions({ onBack }: { onBack(): void }) {
  const t = useT();
  const [, navigate] = useLocation();
  const [pasting, setPasting] = useState(false);
  const go = (path: string) => {
    useImportHelp.getState().hide();
    navigate(path);
  };
  return (
    <>
      <div className="imp-more-head">
        <button type="button" className="icon-btn" aria-label={t('common.back')} onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <h2>{t('imp.more.title')}</h2>
      </div>
      {isNative && (
        <OptionRow
          Icon={Share2}
          title="imp.more.paste"
          hint="imp.more.pasteHint"
          expanded={pasting}
          onClick={() => setPasting(!pasting)}
        />
      )}
      {isNative && pasting && <PasteLink />}
      <OptionRow
        Icon={ArrowRightLeft}
        title="imp.more.long"
        hint="imp.more.longHint"
        onClick={() => go('/spotify?guide=viaYtMusic')}
      />
      <OptionRow
        Icon={Download}
        title="imp.more.file"
        hint="imp.more.fileHint"
        onClick={() => go('/spotify')}
      />
      <OptionRow
        Icon={Check}
        title="imp.more.private"
        hint="imp.more.privateHint"
        onClick={() => go('/spotify?guide=makePublic')}
      />
      <div className="imp-more-help">
        <HelpButton id="spotify-import" label={t('imp.more.help')} />
      </div>
    </>
  );
}
