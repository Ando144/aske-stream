import type { ReactNode } from 'react';
import { useT, type MessageKey } from '../../i18n';
import { isNative } from '../../native/platform';
import { savePref } from '../../lib/storage';
import { useSetup } from '../../stores/setup';
import { useWorkerFeature } from '../../stores/workerFeatures';
import { BackupOpenButton, BackupSaveButton } from '../backup/BackupButtons';
import { HelpButton } from '../HelpSheet';
import { ScanBrowserButton } from '../deviceLink/ScanBrowserButton';
import { LinkDevicePanel } from '../LinkDevicePanel';
import { OTHER_DEVICE_RESUME_KEY } from './resume';

export type Way = 'sync' | 'lists';
export type Context = 'setup' | 'settings';

function Choice(props: { title: string; desc?: string; onClick: () => void }) {
  return (
    <button type="button" className="btn" onClick={props.onClick}>
      <span>
        <strong>{props.title}</strong>
        {props.desc && (
          <>
            <br />
            <span className="faint small">{props.desc}</span>
          </>
        )}
      </span>
    </button>
  );
}

function Stack({ children }: { children: ReactNode }) {
  return <div className="other-device-stack">{children}</div>;
}

export function ChooseStep({ onPick }: { onPick: (way: Way) => void }) {
  const t = useT();
  return (
    <Stack>
      <p className="muted">{t('otherDevice.choose.intro')}</p>
      {(['sync', 'lists'] as const).map((way) => (
        <Choice
          key={way}
          title={t(`otherDevice.choose.${way}.title` as MessageKey)}
          desc={t(`otherDevice.choose.${way}.desc` as MessageKey)}
          onClick={() => onPick(way)}
        />
      ))}
      <HelpButton id="other-device" />
    </Stack>
  );
}

export function RoleStep({ onPick }: { onPick: (role: 'old' | 'new') => void }) {
  const t = useT();
  return (
    <Stack>
      <p className="muted">{t('otherDevice.role.title')}</p>
      <Choice title={t('otherDevice.role.old')} onClick={() => onPick('old')} />
      <Choice title={t('otherDevice.role.new')} onClick={() => onPick('new')} />
    </Stack>
  );
}

function MoveToCloudflare({ onClose }: { onClose: () => void }) {
  const t = useT();
  const saved = useSetup((s) => s.savedCloudflare);
  if (!saved && !isNative) {
    return (
      <>
        <p>{t('otherDevice.syncOld.needsApp')}</p>
        <HelpButton id="cloudflare-connect" />
      </>
    );
  }
  const move = () => {
    // The app restarts on the new storage; the resume key reopens this step there.
    savePref(OTHER_DEVICE_RESUME_KEY, 'syncOld');
    onClose();
    const setup = useSetup.getState();
    if (saved) void setup.chooseCloudflare();
    else setup.openCloudflareSetup();
  };
  return (
    <>
      <p className="faint small">{t('otherDevice.syncOld.afterSwitch')}</p>
      <button type="button" className="btn primary" onClick={move}>
        {t('otherDevice.syncOld.toCloudflare')}
      </button>
    </>
  );
}

export function SyncOldStep({ onClose }: { onClose: () => void }) {
  const t = useT();
  const home = useSetup((s) => s.config?.home);
  const canPair = useWorkerFeature('pairing');
  return (
    <Stack>
      <p>{t(`otherDevice.syncOld.${home ?? 'device'}` as MessageKey)}</p>
      {home === 'cloudflare' && canPair && <LinkDevicePanel />}
      {home === 'cloudflare' && canPair && <ScanBrowserButton />}
      {home === 'device' && <MoveToCloudflare onClose={onClose} />}
    </Stack>
  );
}

export function SyncNewStep({ context, onClose }: { context: Context; onClose: () => void }) {
  const t = useT();
  const chooseStorage = () => {
    onClose();
    if (context === 'settings') useSetup.getState().changeStorage();
  };
  return (
    <Stack>
      <p>{t('otherDevice.syncNew.intro')}</p>
      <button
        type="button"
        className="btn primary"
        onClick={() => {
          onClose();
          useSetup.getState().pairFromOtherDevice();
        }}
      >
        {t('otherDevice.syncNew.connect')}
      </button>
      <p className="faint small">{t('otherDevice.syncNew.driveNote')}</p>
      <button type="button" className="btn" onClick={chooseStorage}>
        {t('otherDevice.syncNew.driveAction')}
      </button>
    </Stack>
  );
}

export function ListsOldStep() {
  const t = useT();
  return (
    <Stack>
      <p>{t('otherDevice.listsOld.intro')}</p>
      <BackupSaveButton primary />
    </Stack>
  );
}

export function ListsNewStep({ context, onClose }: { context: Context; onClose: () => void }) {
  const t = useT();
  if (context === 'settings') {
    return (
      <Stack>
        <p>{t('otherDevice.listsNew.settings')}</p>
        <BackupOpenButton primary />
      </Stack>
    );
  }
  const later = () => {
    savePref(OTHER_DEVICE_RESUME_KEY, 'listsNew');
    onClose();
  };
  return (
    <Stack>
      <p>{t('otherDevice.listsNew.setup')}</p>
      <button type="button" className="btn primary" onClick={later}>
        {t('otherDevice.listsNew.setupAction')}
      </button>
    </Stack>
  );
}
