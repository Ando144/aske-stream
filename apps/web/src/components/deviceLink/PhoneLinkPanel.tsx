import { useEffect, useRef, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { DEVICE_LINK, deviceLinkText } from '@aske/shared/deviceLink';
import { HubError, createDeviceLink, hubAvailable, readDeviceLink } from '../../hub/client';
import { useT } from '../../i18n';
import { createLinkKeys, openPairingEnvelope, type LinkKeys } from '../../lib/deviceLink';
import { QrCode } from '../QrCode';

const POLL_MS = 2000;

type Phase =
  | { name: 'idle' }
  | { name: 'waiting'; text: string }
  | { name: 'expired' | 'unavailable' | 'invalid' };

interface Props {
  /** Called with the address and one-time code the phone sent. */
  onReceived: (baseUrl: string, code: string) => void;
}

/** Waits for the phone to drop its envelope; stops by itself when the QR expires. */
function useMailbox(onReceived: Props['onReceived']) {
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const run = useRef(0);
  const received = useRef(onReceived);
  received.current = onReceived;

  const stop = () => {
    run.current += 1;
    setPhase({ name: 'idle' });
  };

  const poll = async (keys: LinkKeys, id: string, expiresAt: number, mine: number) => {
    while (run.current === mine) {
      await new Promise((resolve) => window.setTimeout(resolve, POLL_MS));
      if (run.current !== mine) return;
      if (Date.now() > expiresAt) return setPhase({ name: 'expired' });
      try {
        const answer = await readDeviceLink(id);
        if (answer.status === 'waiting') continue;
        const opened = await openPairingEnvelope(keys.privateKey, id, answer.envelope);
        if (run.current !== mine) return;
        if (!opened) return setPhase({ name: 'invalid' });
        run.current += 1;
        setPhase({ name: 'idle' });
        return received.current(opened.baseUrl, opened.code);
      } catch (err) {
        if (err instanceof HubError && (err.status === 410 || err.status === 404))
          return setPhase({ name: 'expired' });
        if (!(err instanceof HubError && err.code === 'network')) {
          return setPhase({ name: 'unavailable' });
        }
      }
    }
  };

  const start = async () => {
    const mine = ++run.current;
    try {
      const keys = await createLinkKeys();
      const link = await createDeviceLink();
      if (run.current !== mine) return;
      setPhase({
        name: 'waiting',
        text: deviceLinkText({ id: link.id, publicKey: keys.publicKey }),
      });
      // The browser clock may differ from the Hub's, so the deadline is measured locally.
      await poll(keys, link.id, Date.now() + DEVICE_LINK.ttlMs, mine);
    } catch {
      if (run.current === mine) setPhase({ name: 'unavailable' });
    }
  };

  useEffect(() => () => void (run.current += 1), []);
  return { phase, start: () => void start(), stop };
}

/** Web only: shows a QR for the phone to scan, like WhatsApp Web, and connects by itself. */
export function PhoneLinkPanel({ onReceived }: Props) {
  const t = useT();
  const { phase, start, stop } = useMailbox(onReceived);
  if (!hubAvailable()) return null;

  if (phase.name === 'waiting') {
    return (
      <section className="phone-link" aria-live="polite">
        <QrCode text={phase.text} label={t('deviceLink.web.qrLabel')} />
        <p className="small muted">{t('deviceLink.web.steps')}</p>
        <p className="faint small">{t('deviceLink.web.waiting')}</p>
        <button type="button" className="btn" onClick={stop}>
          {t('deviceLink.web.cancel')}
        </button>
      </section>
    );
  }
  return (
    <section className="phone-link">
      <p className="small muted">{t('deviceLink.web.intro')}</p>
      {phase.name !== 'idle' && (
        <p className="error-text" role="alert">
          {t(`deviceLink.web.${phase.name}` as const)}
        </p>
      )}
      <button type="button" className="btn primary" onClick={start}>
        <Smartphone size={18} />{' '}
        {t(phase.name === 'idle' ? 'deviceLink.web.button' : 'deviceLink.web.newQr')}
      </button>
    </section>
  );
}
