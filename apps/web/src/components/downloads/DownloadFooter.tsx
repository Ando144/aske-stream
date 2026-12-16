import { useEffect, useState } from 'react';
import { useT, type MessageKey } from '../../i18n';
import { hubAvailable } from '../../hub/client';
import { isNative } from '../../native/platform';
import { useImportHelp } from '../../stores/importHelp';
import { useParcel } from '../../stores/parcel';
import { useSetup } from '../../stores/setup';
import { AppLogos } from '../art/AppLogos';
import { ScreenTip } from '../ScreenTip';
import { ReceiveSheet } from '../send/ReceiveSheet';
import type { SendVia } from './SearchResultRow';

const WHERE_KEYS: Record<string, MessageKey> = {
  cloudflare: 'dlh.where.cloud',
  drive: 'dlh.where.drive',
};

/** Phone: opens the "receive songs" sheet, also by itself when a #send= link arrives. */
function ReceiveLink() {
  const t = useT();
  const [code, setCode] = useState<string | null>(null);
  const pendingCode = useParcel((s) => s.pendingCode);

  useEffect(() => {
    if (!pendingCode) return;
    setCode(pendingCode);
    useParcel.getState().setPendingCode(null);
  }, [pendingCode]);

  return (
    <>
      <button type="button" className="dlh-small-link" onClick={() => setCode('')}>
        {t('parcel.receive')}
      </button>
      {code !== null && <ReceiveSheet initialCode={code} onClose={() => setCode(null)} />}
    </>
  );
}

function PhoneLine({ onOpenSettings }: { onOpenSettings: () => void }) {
  const t = useT();
  const home = useSetup((s) => s.config?.home);
  const receive = hubAvailable();
  return (
    <>
      <div className="dlh-footer-line muted">
        <span>{t(WHERE_KEYS[home ?? ''] ?? 'dlh.where.device')}</span>
        <span aria-hidden>·</span>
        <button type="button" className="dlh-small-link" onClick={onOpenSettings}>
          {t('dlh.settings')}
        </button>
        {receive && (
          <>
            <span aria-hidden>·</span>
            <ReceiveLink />
          </>
        )}
      </div>
      {receive && <ScreenTip id="dl-send-2" text="parcel.tipSend" helpId="send-with-code" />}
    </>
  );
}

export function DownloadFooter(props: { via: SendVia; onOpenSettings: () => void }) {
  const t = useT();
  return (
    <footer className={`dlh-footer${props.via ? ' dlh-footer-web' : ''}`}>
      <button type="button" className="dlh-other-apps" onClick={useImportHelp.getState().show}>
        <AppLogos size={22} />
        {t('dlh.otherApps')}
      </button>
      {isNative && <PhoneLine onOpenSettings={props.onOpenSettings} />}
    </footer>
  );
}
