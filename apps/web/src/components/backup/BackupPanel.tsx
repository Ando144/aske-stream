import { useEffect } from 'react';
import { useT } from '../../i18n';
import { useBackup } from '../../stores/backup';
import { HelpButton } from '../HelpSheet';
import { BackupOpenButton, BackupSaveButton } from './BackupButtons';
import { PendingRestoreBanner } from './PendingRestoreBanner';

export function BackupPanel() {
  const t = useT();
  useEffect(() => {
    void useBackup.getState().init();
  }, []);
  return (
    <section className="panel">
      <h3>{t('backup.title')}</h3>
      <p className="faint small">{t('backup.explain')}</p>
      <div className="row wrap backup-actions">
        <BackupSaveButton />
        <BackupOpenButton />
        <HelpButton id="backup-file" />
      </div>
      <PendingRestoreBanner />
    </section>
  );
}
