import { useState } from 'react';
import { useT } from '../i18n';
import { BackupPanel } from '../components/backup/BackupPanel';
import { LazyOtherDeviceSheet } from '../components/otherDevice/LazyOtherDeviceSheet';
import { useSetup } from '../stores/setup';
import { CopyPanel } from '../components/CopyPanel';
import { AppUpdatePanel } from '../components/AppUpdatePanel';
import { ServerUpdatePanel } from '../components/ServerUpdatePanel';
import { StoragePanel } from '../components/StoragePanel';
import { StatsSettingsPanel } from '../components/stats/StatsSettingsPanel';
import {
  AppearanceSection,
  LanguageSection,
  PlaybackSection,
} from '../components/settings/GeneralSections';
import { GroupsSection } from '../components/settings/GroupsSection';
import { DeviceSection } from '../components/settings/DeviceSection';
import { RecommendationsSection } from '../components/settings/RecommendationsSection';
import { SessionsPanel } from '../components/settings/SessionsPanel';
import { AboutSection, HelpSection } from '../components/settings/HelpAboutSections';

export function SettingsView() {
  const t = useT();
  const home = useSetup((s) => s.config?.home);
  const [otherOpen, setOtherOpen] = useState(false);

  return (
    <div className="page">
      <header className="page-header">
        <h1>{t('settings.title')}</h1>
      </header>

      <LanguageSection />
      <AppearanceSection />
      <PlaybackSection />
      <RecommendationsSection />

      <h2 className="section-title">{t('stats.settings.section')}</h2>
      <StatsSettingsPanel />

      <GroupsSection />

      <h2 className="section-title">{t('storage.title')}</h2>
      <StoragePanel />
      <CopyPanel />

      <DeviceSection />

      {home === 'cloudflare' && <SessionsPanel />}
      {home === 'cloudflare' && <ServerUpdatePanel />}

      <h2 className="section-title">{t('otherDevice.section')}</h2>
      <section className="panel">
        <button type="button" className="btn" onClick={() => setOtherOpen(true)}>
          {t('otherDevice.open')}
        </button>
      </section>
      <BackupPanel />
      <LazyOtherDeviceSheet
        open={otherOpen}
        onClose={() => setOtherOpen(false)}
        context="settings"
      />

      <h2 className="section-title">{t('settings.app')}</h2>
      <AppUpdatePanel />

      <HelpSection />
      <AboutSection />
    </div>
  );
}
