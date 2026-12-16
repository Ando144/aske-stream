import { useState } from 'react';
import { Copy } from 'lucide-react';
import { TOKEN_MANUAL_PERMISSIONS } from '../../cloudflare/types';
import { useT } from '../../i18n';
import { toast } from '../../stores/ui';
import { HelpButton } from '../HelpSheet';

function CopyLink({ link }: { link: string }) {
  const t = useT();
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setFailed(false);
      toast(t('cfsetup.stuck.copied'));
    } catch {
      // Clipboard access can be denied (or missing in a WebView): offer the link as text.
      setFailed(true);
    }
  };
  return (
    <>
      <button type="button" className="btn" onClick={() => void copy()}>
        <Copy size={16} /> {t('cfsetup.stuck.copy')}
      </button>
      {failed && (
        <>
          <p className="error-text" role="alert">
            {t('cfsetup.stuck.copyFailed')}
          </p>
          <code className="small">{link}</code>
        </>
      )}
    </>
  );
}

function ManualCreate() {
  const t = useT();
  return (
    <>
      <h3>{t('cfsetup.stuck.manualTitle')}</h3>
      <ol className="cfsetup-list">
        <li>{t('cfsetup.stuck.manual1')}</li>
        <li>{t('cfsetup.stuck.manual2')}</li>
        <li>
          {t('cfsetup.stuck.manual3')}
          <ul>
            {TOKEN_MANUAL_PERMISSIONS.map((permission) => (
              <li key={permission}>{permission}</li>
            ))}
          </ul>
        </li>
        <li>{t('cfsetup.stuck.manual4')}</li>
        <li>{t('cfsetup.stuck.manual5')}</li>
      </ol>
    </>
  );
}

/** Way out for when the Cloudflare page keeps reloading or answers "Rate limit exceeded". */
export function StuckHelp({
  link,
  manual,
}: {
  /** What "Copy the link" copies. */
  link: string;
  manual: 'create' | 'delete' | null;
}) {
  const t = useT();
  return (
    <details className="cfsetup-stuck">
      <summary>{t('cfsetup.stuck.summary')}</summary>
      <p>{t('cfsetup.stuck.why')}</p>
      <ol className="cfsetup-list">
        <li>{t('cfsetup.stuck.do1')}</li>
        <li>{t('cfsetup.stuck.do2')}</li>
        <li>{t(manual === null ? 'cfsetup.stuck.do3NoSteps' : 'cfsetup.stuck.do3')}</li>
        <li>{t('cfsetup.stuck.do4')}</li>
      </ol>
      <CopyLink link={link} />
      {manual === 'create' && <ManualCreate />}
      {manual === 'delete' && <p>{t('cfsetup.stuck.deleteManual')}</p>}
      <HelpButton id="cloudflare-stuck" label={t('cfsetup.stuck.help')} />
    </details>
  );
}
