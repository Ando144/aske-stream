import { ChevronRight, BarChart3, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'wouter';
import { useT } from '../../i18n';
import { loadValue } from '../../lib/storage';
import { useGroups } from '../../stores/groups';
import { useStats } from '../../stores/stats';
import { confirmDialog, toast } from '../../stores/ui';
import { ConsentSheet } from './ConsentSheet';

function EnableSetting({ onAsk }: { onAsk: () => void }) {
  const t = useT();
  const enabled = useStats((s) => s.consent === 'on');
  const sharing = useGroups((s) => s.consent === 'on');

  async function onToggle(on: boolean) {
    if (on) return onAsk();
    // Turning off may delete the history, so ask first; cancelling leaves the switch on.
    const confirmed = await confirmDialog(
      t(sharing ? 'stats.settings.disableConfirmSharing' : 'stats.settings.disableConfirm'),
      t(sharing ? 'stats.settings.disableButtonSharing' : 'stats.settings.disableButton'),
      true,
    );
    if (confirmed) await useStats.getState().setEnabled(false);
  }

  return (
    <div className="setting">
      <label className="grow" htmlFor="stats-enable">
        <div>{t('stats.settings.enable')}</div>
        <div className="faint small">{t('stats.settings.enableHint')}</div>
      </label>
      <span className="toggle">
        <input
          id="stats-enable"
          type="checkbox"
          role="switch"
          checked={enabled}
          onChange={(e) => void onToggle(e.target.checked)}
        />
        <span />
      </span>
    </div>
  );
}

function ExtraSetting({ onAsk }: { onAsk: () => void }) {
  const t = useT();
  const pending = useStats((s) => s.consent === 'on' && s.detail !== 'on');
  if (!pending) return null;
  return (
    <div className="setting">
      <div className="grow faint small">{t('stats.settings.extra')}</div>
      <button className="btn small" onClick={onAsk}>
        {t('stats.settings.extraButton')}
      </button>
    </div>
  );
}

function ClearSetting() {
  const t = useT();

  async function onClear() {
    const confirmed = await confirmDialog(
      t('stats.settings.clearConfirm'),
      t('stats.settings.clearButton'),
      true,
    );
    if (confirmed && (await useStats.getState().clearHistory())) toast(t('stats.cleared'));
  }

  return (
    <div className="setting">
      <Trash2 size={20} className="muted" />
      <div className="grow">
        <div>{t('stats.settings.clear')}</div>
        <div className="faint small">{t('stats.settings.clearHint')}</div>
      </div>
      <button className="btn small danger" onClick={() => void onClear()}>
        {t('stats.settings.clearButton')}
      </button>
    </div>
  );
}

export function StatsSettingsPanel() {
  const t = useT();
  const consent = useStats((s) => s.consent);
  const [asking, setAsking] = useState(false);
  const erasePending = consent !== 'on' && loadValue<boolean>('telemetry-erase-pending', false);

  return (
    <div className="panel">
      <Link href="/recap" className="setting setting-link">
        <BarChart3 size={20} className="muted" />
        <div className="grow">
          <div>{t('stats.settings.open')}</div>
          <div className="faint small">{t('stats.settings.openHint')}</div>
        </div>
        <ChevronRight size={20} className="faint" />
      </Link>
      <EnableSetting onAsk={() => setAsking(true)} />
      <ExtraSetting onAsk={() => setAsking(true)} />
      {consent === 'legacy' && (
        <div className="setting">
          <div className="grow faint small">{t('stats.settings.legacy')}</div>
          <button className="btn small primary" onClick={() => setAsking(true)}>
            {t('stats.settings.legacyButton')}
          </button>
        </div>
      )}
      {erasePending && (
        <div className="setting">
          <div className="grow faint small" role="status">
            {t('stats.settings.erasePending')}
          </div>
        </div>
      )}
      <ClearSetting />
      {asking && <ConsentSheet onClose={() => setAsking(false)} />}
    </div>
  );
}
