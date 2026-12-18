import { useState } from 'react';
import { QrCode as QrIcon } from 'lucide-react';
import { parseDeviceLinkText } from '@aske/shared/deviceLink';
import { pairingLink } from '@aske/shared/pairing';
import { api } from '../../api/client';
import { HubError, sendDeviceLink } from '../../hub/client';
import { useT, type MessageKey } from '../../i18n';
import { sealPairingLink } from '../../lib/deviceLink';
import { isNative } from '../../native/platform';
import { scanQr } from '../../native/qrScanner';
import { useSetup } from '../../stores/setup';
import { toast } from '../../stores/ui';

type Problem = 'notQr' | 'used' | 'expired' | 'failed';

function problemOf(err: unknown): Problem {
  if (err instanceof HubError && err.status === 409) return 'used';
  if (err instanceof HubError && (err.status === 410 || err.status === 404)) return 'expired';
  return 'failed';
}

/** Phone side: scans the QR of a browser and sends it a one-time code, encrypted. */
async function connectBrowser(text: string): Promise<Problem | null> {
  const request = parseDeviceLinkText(text);
  if (!request) return 'notQr';
  try {
    const base = useSetup.getState().config?.cloudflare?.baseUrl || location.origin;
    const { code } = await api.createPairingCode();
    const envelope = await sealPairingLink(request.publicKey, request.id, pairingLink(base, code));
    await sendDeviceLink(request.id, envelope);
    return null;
  } catch (err) {
    return problemOf(err);
  }
}

/** Only in the Android app, which can open the camera, and only when the music is in Cloudflare. */
export function ScanBrowserButton() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  if (!isNative) return null;

  const scan = async () => {
    setBusy(true);
    try {
      const text = await scanQr();
      if (text === null) return;
      const problem = await connectBrowser(text);
      if (problem) toast(t(`deviceLink.scan.${problem}` as MessageKey), 'error');
      else toast(t('deviceLink.scan.done'));
    } catch {
      toast(t('pairing.scannerUnavailable'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="faint small">{t('deviceLink.scan.hint')}</p>
      <button type="button" className="btn" disabled={busy} onClick={() => void scan()}>
        <QrIcon size={18} /> {t('deviceLink.scan.button')}
      </button>
    </>
  );
}
