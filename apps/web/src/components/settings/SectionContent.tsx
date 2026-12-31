import { useState } from 'react';
import { useT } from '../../i18n';
import { isNative } from '../../native/platform';
import type { SettingsSection } from '../../settings/registry';
import { useSetup } from '../../stores/setup';
import { AppUpdatePanel } from '../AppUpdatePanel';
import { BackupPanel } from '../backup/BackupPanel';
import { CopyPanel } from '../CopyPanel';
import { LazyOtherDeviceSheet } from '../otherDevice/LazyOtherDeviceSheet';
import { ServerUpdatePanel } from '../ServerUpdatePanel';
import { StatsSettingsPanel } from '../stats/StatsSettingsPanel';
import { StoragePanel } from '../StoragePanel';
import { DeviceSection } from './DeviceSection';
import { AppearanceSection, LanguageSection, PlaybackSection } from './GeneralSections';
import { GroupsSection } from './GroupsSection';
import { AboutSection, HelpSection } from './HelpAboutSections';
import { RecommendationsSection } from './RecommendationsSection';
import { SessionsPanel } from './SessionsPanel';

function MusicContent() {
  return (
    <>
      <PlaybackSection />
      <RecommendationsSection />
    </>
  );
}

function OtherDeviceBlock() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div id="setting-other-device">
      <h2 className="section-title">{t('otherDevice.section')}</h2>
      <section className="panel">
        <button type="button" className="btn" onClick={() => setOpen(true)}>
          {t('otherDevice.open')}
        </button>
      </section>
      <LazyOtherDeviceSheet open={open} onClose={() => setOpen(false)} context="settings" />
    </div>
  );
}

function LibraryContent() {
  const t = useT();
  const home = useSetup((s) => s.config?.home);
  return (
    <>
      <h2 className="section-title">{t('storage.title')}</h2>
      <div id="setting-storage-space">
        <StoragePanel />
      </div>
      <div id="setting-copy-progress">
        <CopyPanel />
      </div>
      <DeviceSection />
      {home === 'cloudflare' && (
        <>
          <div id="setting-sessions">
            <SessionsPanel />
          </div>
          <div id="setting-server-update">
            <ServerUpdatePanel />
          </div>
        </>
      )}
      <OtherDeviceBlock />
      <div id="setting-backup">
        <BackupPanel />
      </div>
    </>
  );
}

function RecapContent() {
  return (
    <div id="setting-stats">
      <StatsSettingsPanel />
    </div>
  );
}

function AppContent() {
  const t = useT();
  return (
    <>
      <LanguageSection />
      <AppearanceSection />
      <h2 className="section-title">{t('settingsMenu.updates')}</h2>
      <div id={isNative ? 'setting-app-update' : 'setting-android-app'}>
        <AppUpdatePanel />
      </div>
    </>
  );
}

function HelpContent() {
  return (
    <>
      <HelpSection />
      <AboutSection />
    </>
  );
}

const CONTENT: Record<SettingsSection, () => React.ReactNode> = {
  music: MusicContent,
  library: LibraryContent,
  recap: RecapContent,
  groups: GroupsSection,
  app: AppContent,
  help: HelpContent,
};

export function SectionContent({ section }: { section: SettingsSection }) {
  const Content = CONTENT[section];
  return <Content />;
}
