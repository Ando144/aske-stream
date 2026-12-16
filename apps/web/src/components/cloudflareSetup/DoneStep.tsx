import { useT } from '../../i18n';
import { CF_LOGIN_URL, CF_TOKENS_URL } from '../../cloudflare/types';
import type { SetupMode } from '../../stores/cloudflareSetup';
import { ExternalButton, StepFrame } from './StepFrame';
import { StuckHelp } from './StuckHelp';

export function DoneStep({ mode, onFinish }: { mode: SetupMode; onFinish: () => void }) {
  const t = useT();
  const update = mode === 'update';
  return (
    <StepFrame title={t(update ? 'cfsetup.done.updateTitle' : 'cfsetup.done.title')}>
      <p>{t(update ? 'cfsetup.done.updateText' : 'cfsetup.done.text')}</p>
      <h2>{t('cfsetup.done.loginStep')}</h2>
      <ExternalButton
        href={CF_LOGIN_URL}
        label={t('cfsetup.token.loginOpen')}
        variant="secondary"
      />
      <h2>{t('cfsetup.done.deleteStep')}</h2>
      <ExternalButton href={CF_TOKENS_URL} label={t('cfsetup.done.deleteToken')} />
      <StuckHelp link={CF_TOKENS_URL} manual="delete" />
      <button type="button" className="btn" onClick={onFinish}>
        {t('cfsetup.done.finish')}
      </button>
    </StepFrame>
  );
}
