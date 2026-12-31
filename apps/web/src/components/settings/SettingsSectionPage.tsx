import { useRef } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useLocation, useSearch } from 'wouter';
import { useT } from '../../i18n';
import { SECTION_INFO, type SettingsSection } from '../../settings/registry';
import { SectionContent } from './SectionContent';
import { useSettingHighlight } from './useSettingHighlight';

/** One category of Settings, at /settings/:section. */
export function SettingsSectionPage({ section }: { section: SettingsSection }) {
  const t = useT();
  const [, navigate] = useLocation();
  const itemId = new URLSearchParams(useSearch()).get('item');
  const page = useRef<HTMLDivElement>(null);
  useSettingHighlight(page, itemId);

  function goBack() {
    // Coming from the menu, going back keeps Android's Back button in step.
    if ((history.state as { fromMenu?: boolean } | null)?.fromMenu) history.back();
    else navigate('/settings', { replace: true });
  }

  return (
    <div className="page settings-page" ref={page}>
      <header className="page-header settings-header">
        <button type="button" className="icon-btn" aria-label={t('common.back')} onClick={goBack}>
          <ChevronLeft size={24} />
        </button>
        <h1 className="grow">{t(SECTION_INFO[section].titleKey)}</h1>
      </header>
      <SectionContent section={section} />
    </div>
  );
}
