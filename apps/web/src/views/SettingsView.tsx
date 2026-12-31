import { Redirect } from 'wouter';
import { UpdateCard } from '../components/home/UpdateCard';
import { NoticeSwitches } from '../components/settings/NoticeSwitches';
import { SettingsMenu } from '../components/settings/SettingsMenu';
import { SettingsSectionPage } from '../components/settings/SettingsSectionPage';
import { useSettingsContext } from '../components/settings/useSettingsContext';
import { pendingVersion } from '../notices/homeCard';
import { isSettingsSection, visibleSections } from '../settings/registry';
import { useUpdater } from '../stores/updater';
import '../settingsMenu.css';

/** /settings is the menu; /settings/:section is one of its categories. */
export function SettingsView({ section }: { section?: string }) {
  const ctx = useSettingsContext();
  const version = useUpdater(pendingVersion);
  if (section === undefined) {
    return (
      <>
        {version && (
          <div className="page">
            <UpdateCard version={version} pinned />
          </div>
        )}
        <SettingsMenu />
      </>
    );
  }
  if (!isSettingsSection(section) || !visibleSections(ctx).includes(section)) {
    return <Redirect to="/settings" replace />;
  }
  return (
    <>
      <SettingsSectionPage section={section} />
      {section === 'app' && <NoticeSwitches kind="updates" />}
      {section === 'recap' && <NoticeSwitches kind="recaps" />}
    </>
  );
}
