import { Trash2 } from 'lucide-react';
import { useT } from '../../i18n';
import { isNative } from '../../native/platform';
import { useMixes } from '../../stores/mixes';
import { usePrefs } from '../../stores/prefs';
import { useTaste } from '../../stores/taste';
import { confirmDialog, toast } from '../../stores/ui';

/** Learning your taste and the daily and weekly mixes. Only in the Android app. */
export function RecommendationsSection() {
  const t = useT();
  const learning = useTaste((s) => s.consent === 'on');
  const mixes = usePrefs((s) => s.mixesEnabled);
  if (!isNative) return null;
  return (
    <>
      <h2 className="section-title">{t('recommend.section')}</h2>
      <div className="panel">
        <TasteSetting />
        {learning && <ClearSetting />}
        <MixesSetting />
        {mixes && <MixesMobileDataSetting />}
      </div>
    </>
  );
}

function TasteSetting() {
  const t = useT();
  const enabled = useTaste((s) => s.consent === 'on');

  async function onToggle(on: boolean) {
    // Turning off deletes what was learnt, so ask first; cancelling leaves the switch on.
    if (!on && !(await confirmDialog(t('taste.offConfirm'), t('taste.offButton'), true))) return;
    await useTaste.getState().setEnabled(on);
  }

  return (
    <div className="setting">
      <label className="grow" htmlFor="taste-enable">
        <div>{t('taste.setting')}</div>
        <div className="faint small">{t('taste.settingHint')}</div>
      </label>
      <span className="toggle">
        <input
          id="taste-enable"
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

function ClearSetting() {
  const t = useT();

  async function onClear() {
    const confirmed = await confirmDialog(t('taste.clearConfirm'), t('taste.clearButton'), true);
    if (confirmed && (await useTaste.getState().clear())) toast(t('taste.cleared'));
  }

  return (
    <div className="setting" id="setting-taste-clear">
      <Trash2 size={20} className="muted" />
      <div className="grow">
        <div>{t('taste.clear')}</div>
        <div className="faint small">{t('taste.clearHint')}</div>
      </div>
      <button className="btn small danger" onClick={() => void onClear()}>
        {t('taste.clearButton')}
      </button>
    </div>
  );
}

function MixesMobileDataSetting() {
  const t = useT();
  const allowed = usePrefs((s) => s.mixesOnMobileData);

  function onToggle(on: boolean) {
    usePrefs.getState().set({ mixesOnMobileData: on });
    void useMixes.getState().refresh();
  }

  return (
    <div className="setting">
      <label className="grow" htmlFor="mixes-mobile-data">
        <div>{t('mixes.mobileData')}</div>
        <div className="faint small">{t('mixes.mobileDataHint')}</div>
      </label>
      <span className="toggle">
        <input
          id="mixes-mobile-data"
          type="checkbox"
          role="switch"
          checked={allowed}
          onChange={(e) => onToggle(e.target.checked)}
        />
        <span />
      </span>
    </div>
  );
}

function MixesSetting() {
  const t = useT();
  const enabled = usePrefs((s) => s.mixesEnabled);

  async function onToggle(on: boolean) {
    if (!on && !(await confirmDialog(t('mixes.offConfirm'), t('mixes.offButton'), true))) return;
    await useMixes.getState().setEnabled(on);
  }

  return (
    <div className="setting">
      <label className="grow" htmlFor="mixes-enable">
        <div>{t('mixes.setting')}</div>
        <div className="faint small">{t('mixes.settingHint')}</div>
      </label>
      <span className="toggle">
        <input
          id="mixes-enable"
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
