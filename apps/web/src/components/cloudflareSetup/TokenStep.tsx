import { useState } from 'react';
import { useT } from '../../i18n';
import { CF_LOGIN_URL, TOKEN_CREATE_URL } from '../../cloudflare/types';
import type { SetupMode } from '../../stores/cloudflareSetup';
import { ExternalButton, StepFrame } from './StepFrame';
import { StuckHelp } from './StuckHelp';

const MIN_TOKEN_LENGTH = 30;

function KeyInstructions({ mode }: { mode: SetupMode }) {
  const t = useT();
  return (
    <>
      <p>{t('cfsetup.token.what')}</p>
      <h2>{t('cfsetup.token.loginStep')}</h2>
      <p>{t('cfsetup.token.loginText')}</p>
      {mode === 'setup' && <p>{t('cfsetup.token.loginTextSetup')}</p>}
      <ExternalButton
        href={CF_LOGIN_URL}
        label={t('cfsetup.token.loginOpen')}
        variant="secondary"
      />
      <details className="cfsetup-stuck">
        <summary>{t('cfsetup.token.loginStuck.summary')}</summary>
        <p>{t('cfsetup.token.loginStuck.why')}</p>
        <ol className="cfsetup-list">
          <li>{t('cfsetup.token.loginStuck.do1')}</li>
          <li>{t('cfsetup.token.loginStuck.do2')}</li>
          <li>{t('cfsetup.token.loginStuck.do3')}</li>
          <li>{t('cfsetup.token.loginStuck.do4')}</li>
        </ol>
      </details>
      <h2>{t('cfsetup.token.createStep')}</h2>
      <ExternalButton href={TOKEN_CREATE_URL} label={t('cfsetup.token.open')} />
      <ol className="cfsetup-list">
        <li>{t('cfsetup.token.step1')}</li>
        <li>{t('cfsetup.token.step2')}</li>
        <li>{t('cfsetup.token.step3')}</li>
      </ol>
      <StuckHelp link={TOKEN_CREATE_URL} manual="create" />
    </>
  );
}

interface TokenStepProps {
  mode: SetupMode;
  onSubmit: (token: string) => void;
  onBack: () => void;
}

export function TokenStep({ mode, onSubmit, onBack }: TokenStepProps) {
  const t = useT();
  const [value, setValue] = useState('');
  const valid = value.trim().length >= MIN_TOKEN_LENGTH;

  const submit = () => {
    if (!valid) return;
    const token = value.trim();
    // Do not keep the key in the screen state once it has been handed over.
    setValue('');
    onSubmit(token);
  };

  return (
    <StepFrame title={t('cfsetup.token.title')} onBack={onBack} helpId="cloudflare-token">
      <KeyInstructions mode={mode} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="cf-token" className="small muted">
          {t('cfsetup.token.label')}
        </label>
        <input
          id="cf-token"
          className="input"
          type="password"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button className="btn primary" type="submit" disabled={!valid}>
          {t('cfsetup.token.submit')}
        </button>
      </form>
    </StepFrame>
  );
}
