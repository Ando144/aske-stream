import { useState, type FormEvent } from 'react';
import { ClipboardPaste } from 'lucide-react';
import { useLocation } from 'wouter';
import { useT, type MessageKey } from '../../i18n';
import { isNative } from '../../native/platform';
import { routePastedText } from '../../share/pastedLink';
import { useImportHelp } from '../../stores/importHelp';
import { useShareIn } from '../../stores/shareIn';

function usePasteLink() {
  const [, navigate] = useLocation();
  const [text, setText] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);

  const change = (value: string) => {
    setText(value);
    setError(null);
  };

  async function paste() {
    setError(null);
    try {
      const copied = (await navigator.clipboard.readText()).trim();
      if (copied) setText(copied);
      else setError('imp.paste.pasteFailed');
    } catch (err) {
      console.warn('Could not read the clipboard', err);
      setError('imp.paste.pasteFailed');
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const route = routePastedText(text, isNative);
    if (route.to === 'invalid') {
      setError('imp.paste.invalid');
      return;
    }
    useImportHelp.getState().hide();
    if (route.to === 'share') useShareIn.getState().receive(route.text);
    else navigate(`/download?q=${encodeURIComponent(route.url)}`);
  }

  return { text, error, change, paste, submit };
}

/** Field for a Spotify or YouTube link; it ends up in the same place as "Share → Aske Stream". */
export function PasteLink() {
  const t = useT();
  const { text, error, change, paste, submit } = usePasteLink();
  return (
    <form className="imp-paste" onSubmit={submit}>
      <input
        className="input"
        inputMode="url"
        aria-label={t('imp.paste.label')}
        placeholder={t('imp.paste.placeholder')}
        value={text}
        onChange={(e) => change(e.target.value)}
      />
      {error && (
        <p className="error-text imp-paste-error" role="alert">
          {t(error)}
        </p>
      )}
      <div className="imp-paste-actions">
        <button type="button" className="btn" onClick={() => void paste()}>
          <ClipboardPaste size={18} aria-hidden /> {t('imp.paste.paste')}
        </button>
        <button type="submit" className="btn primary" disabled={!text.trim()}>
          {t('imp.paste.go')}
        </button>
      </div>
    </form>
  );
}
