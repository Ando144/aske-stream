import { useEffect, useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { useSearch } from 'wouter';
import { SettingsLink } from '../components/SettingsLink';
import { RELEASES_URL } from '../config';
import { useT } from '../i18n';
import { loadValue, savePref } from '../lib/storage';
import { isNative } from '../native/platform';
import { useSetup } from '../stores/setup';
import { hubAvailable } from '../hub/client';
import { HelpButton } from '../components/HelpSheet';
import { RepairBanner } from '../components/downloads/RepairBanner';
import { PendingRestoreBanner } from '../components/backup/PendingRestoreBanner';
import { useBackup } from '../stores/backup';
import { DownloadFooter } from '../components/downloads/DownloadFooter';
import { DownloadSettingsSheet } from '../components/downloads/DownloadSettingsSheet';
import { QueueSheet } from '../components/downloads/QueueSheet';
import { QueueSummaryCard } from '../components/downloads/QueueSummaryCard';
import { RecentArrivals } from '../components/downloads/RecentArrivals';
import { SearchPanel } from '../components/downloads/SearchPanel';
import type { SendVia } from '../components/downloads/SearchResultRow';
import { Outbox } from '../components/send/Outbox';
import { ParcelPanel } from '../components/send/ParcelPanel';
import { ImportJobsCard } from '../components/spotify/ImportJobsCard';
import '../downloadsHome.css';

function sendViaFor(home: string | undefined): SendVia {
  if (isNative) return null;
  if (home === 'cloudflare') return 'cloudflare';
  return hubAvailable() ? 'hub' : null;
}

type OpenSheet = 'queue' | 'settings' | null;

function PhoneDownloads({ initialQuery }: { initialQuery: string | undefined }) {
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [close] = useState(() => () => setSheet(null));
  const openQueue = () => setSheet('queue');
  const openSettings = () => setSheet('settings');
  return (
    <>
      {/* The key makes another `?q=` start a new search. */}
      <SearchPanel key={initialQuery} via={null} initialQuery={initialQuery}>
        <QueueSummaryCard onSeeQueue={openQueue} onOpenSettings={openSettings} />
        <ImportJobsCard />
        <RecentArrivals onSeeAll={openQueue} />
      </SearchPanel>
      <DownloadFooter via={null} onOpenSettings={openSettings} />
      {sheet === 'queue' && <QueueSheet onClose={close} />}
      {sheet === 'settings' && <DownloadSettingsSheet onClose={close} />}
    </>
  );
}

function WebDownloads({ via, initialQuery }: { via: SendVia; initialQuery: string | undefined }) {
  const t = useT();
  return (
    <>
      {via ? (
        <>
          <SearchPanel key={initialQuery} via={via} initialQuery={initialQuery}>
            {null}
          </SearchPanel>
          {via === 'cloudflare' && <Outbox />}
          {via === 'hub' && <ParcelPanel />}
        </>
      ) : (
        <div className="panel dl-explain">
          <Smartphone size={28} color="var(--accent)" />
          <p style={{ margin: 0 }}>{t('send.needsApp')}</p>
          <a className="btn small" href={RELEASES_URL} target="_blank" rel="noreferrer">
            {t('android.download')}
          </a>
        </div>
      )}
      {/* Settings only exist on the phone, so the web footer never asks to open them. */}
      <DownloadFooter via={via} onOpenSettings={() => undefined} />
    </>
  );
}

/**
 * Find music on YouTube and get it into the library: download on the phone, or from a
 * computer send it to the phone (Cloudflare library) or with a code through the Hub.
 */
export function DownloadView() {
  const t = useT();
  const home = useSetup((s) => s.config?.home);
  const sendVia = sendViaFor(home);
  const initialQuery = new URLSearchParams(useSearch()).get('q') ?? undefined;
  useEffect(() => {
    void useBackup.getState().init();
  }, []);

  return (
    <div className="page">
      <header className="page-header">
        <h1>{isNative ? t('dl.title') : t('send.title')}</h1>
        <SettingsLink />
      </header>
      <PendingRestoreBanner />
      <RepairBanner />
      <Intro via={sendVia} />
      {isNative ? (
        <PhoneDownloads initialQuery={initialQuery} />
      ) : (
        <WebDownloads via={sendVia} initialQuery={initialQuery} />
      )}
    </div>
  );
}

function Intro({ via }: { via: SendVia }) {
  const t = useT();
  const [open, setOpen] = useState(() => !loadValue<boolean>('dl-intro-seen', false));
  if (!open) return null;
  const close = () => {
    savePref('dl-intro-seen', true);
    setOpen(false);
  };
  const hub = via === 'hub';
  return (
    <div className="banner accent dl-intro">
      <div className="grow">
        <strong>
          {isNative ? t('dl.introTitle') : hub ? t('parcel.introTitle') : t('send.introTitle')}
        </strong>
        <p>{isNative ? t('dl.introText') : hub ? t('parcel.introText') : t('send.introText')}</p>
        <p className="small">{t('dl.legal')}</p>
        <HelpButton id={isNative ? 'download-youtube' : hub ? 'send-with-code' : 'send-to-phone'} />
      </div>
      <button className="icon-btn" aria-label={t('common.close')} onClick={close}>
        <X size={18} />
      </button>
    </div>
  );
}
