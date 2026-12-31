import { useState } from 'react';
import {
  BarChart3,
  ChevronRight,
  CircleHelp,
  Library,
  Music,
  Search,
  Smartphone,
  Users,
} from 'lucide-react';
import { Link } from 'wouter';
import { useT } from '../../i18n';
import {
  SECTION_INFO,
  visibleItems,
  visibleSections,
  type SettingsContext,
  type SettingsSection,
} from '../../settings/registry';
import { searchSettings } from '../../settings/search';
import { useSettingsContext } from './useSettingsContext';

const ICONS: Record<SettingsSection, typeof Music> = {
  music: Music,
  library: Library,
  recap: BarChart3,
  groups: Users,
  app: Smartphone,
  help: CircleHelp,
};

/** Tells the section page that "back" can simply go back to the menu. */
const FROM_MENU = { fromMenu: true };

function SectionRows({ ctx }: { ctx: SettingsContext }) {
  const t = useT();
  return (
    <ul className="settings-rows">
      {visibleSections(ctx).map((section) => {
        const Icon = ICONS[section];
        const { titleKey, hintKey } = SECTION_INFO[section];
        return (
          <li key={section}>
            <Link href={`/settings/${section}`} state={FROM_MENU} className="settings-row">
              <Icon size={28} className="settings-row-icon" aria-hidden="true" />
              <span className="settings-row-text">
                <strong>{t(titleKey)}</strong>
                <span className="faint small">{t(hintKey)}</span>
              </span>
              <ChevronRight size={20} className="faint" aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SearchResults({ ctx, query }: { ctx: SettingsContext; query: string }) {
  const t = useT();
  const results = searchSettings(query, visibleItems(ctx), t);
  if (!results.length) {
    return (
      <p className="muted" role="status">
        {t('settingsMenu.noResults')}
      </p>
    );
  }
  return (
    <ul className="settings-rows" aria-label={t('settingsMenu.results')}>
      {results.map((entry) => (
        <li key={entry.id}>
          <Link
            href={`/settings/${entry.section}?item=${entry.id}`}
            state={FROM_MENU}
            className="settings-row"
          >
            <span className="settings-row-text">
              <strong>{t(entry.labelKey)}</strong>
              <span className="faint small">{t(SECTION_INFO[entry.section].titleKey)}</span>
            </span>
            <ChevronRight size={20} className="faint" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Settings: a search box and one big row per category. */
export function SettingsMenu() {
  const t = useT();
  const ctx = useSettingsContext();
  const [query, setQuery] = useState('');

  return (
    <div className="page settings-page">
      <header className="page-header settings-header">
        <h1>{t('settings.title')}</h1>
      </header>
      <div className="search settings-search">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          className="input"
          value={query}
          aria-label={t('settingsMenu.searchLabel')}
          placeholder={t('settingsMenu.searchPlaceholder')}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {query.trim() ? <SearchResults ctx={ctx} query={query} /> : <SectionRows ctx={ctx} />}
    </div>
  );
}
