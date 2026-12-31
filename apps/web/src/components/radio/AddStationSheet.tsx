import { useState } from 'react';
import { useT } from '../../i18n';
import { useRadio } from '../../stores/radio';
import { Sheet } from '../Sheet';

export function AddStationSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = name.trim() && /^https?:\/\/\S+$/.test(url.trim());

  return (
    <Sheet className="dialog" label={t('radio.addCustom')} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          setBusy(true);
          const ok = await useRadio.getState().addCustom(name.trim(), url.trim());
          setBusy(false);
          if (ok) onClose();
        }}
      >
        <h2>{t('radio.addCustom')}</h2>
        <label className="small muted" htmlFor="st-name">
          {t('radio.customName')}
        </label>
        <input
          id="st-name"
          className="input"
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <label className="small muted" htmlFor="st-url" style={{ display: 'block', marginTop: 12 }}>
          {t('radio.customUrl')}
        </label>
        <input
          id="st-url"
          className="input"
          value={url}
          inputMode="url"
          placeholder="https://"
          onChange={(e) => setUrl(e.target.value)}
        />
        <p className="faint small">{t('radio.customUrlHint')}</p>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn primary" disabled={!valid || busy}>
            {t('common.save')}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
