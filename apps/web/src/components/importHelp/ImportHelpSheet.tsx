import { useState, type ReactNode } from 'react';
import { useT, type MessageKey } from '../../i18n';
import { isNative } from '../../native/platform';
import { useImportHelp } from '../../stores/importHelp';
import { AppLogos } from '../art/AppLogos';
import { Sheet } from '../Sheet';
import { MoreOptions } from './MoreOptions';
import { PasteLink } from './PasteLink';
import '../../importHelp.css';

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="imp-step">
      <span className="imp-step-number" aria-hidden>
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}

function BoldText({ pre, bold, post }: { pre: MessageKey; bold: MessageKey; post: MessageKey }) {
  const t = useT();
  return (
    <>
      {t(pre)} <strong>{t(bold)}</strong>
      {t(post)}
    </>
  );
}

function NativeSteps() {
  const t = useT();
  return (
    <ol className="imp-steps">
      <Step n={1}>{t('imp.sheet.step1')}</Step>
      <Step n={2}>
        <BoldText pre="imp.sheet.step2Pre" bold="imp.sheet.step2Bold" post="imp.sheet.step2Post" />
      </Step>
      <Step n={3}>
        <BoldText pre="imp.sheet.step3Pre" bold="imp.sheet.step3Bold" post="imp.sheet.step3Post" />
      </Step>
    </ol>
  );
}

function WebSteps() {
  const t = useT();
  return (
    <>
      <ol className="imp-steps">
        <Step n={1}>{t('imp.sheet.step1')}</Step>
        <Step n={2}>
          <BoldText
            pre="imp.sheet.step2WebPre"
            bold="imp.sheet.step2WebBold"
            post="imp.sheet.step2WebPost"
          />
        </Step>
        <Step n={3}>{t('imp.sheet.step3Web')}</Step>
      </ol>
      <PasteLink />
    </>
  );
}

function MainView({ onMore }: { onMore(): void }) {
  const t = useT();
  return (
    <>
      <div className="imp-logos">
        <AppLogos size={52} />
      </div>
      <h2 className="imp-title">{t(isNative ? 'imp.sheet.title' : 'imp.sheet.titleWeb')}</h2>
      {isNative ? <NativeSteps /> : <WebSteps />}
      <p className="imp-note">{t('imp.sheet.onlyPlaylists')}</p>
      <button type="button" className="btn primary" onClick={useImportHelp.getState().hide}>
        {t('imp.sheet.ok')}
      </button>
      <button type="button" className="imp-more-link" onClick={onMore}>
        {t('imp.sheet.more')}
      </button>
    </>
  );
}

// Mounted only while open, so closing the sheet brings it back to the main view.
function OpenSheet() {
  const t = useT();
  const hide = useImportHelp((s) => s.hide);
  const [view, setView] = useState<'main' | 'more'>('main');
  return (
    <Sheet onClose={hide} className="sheet imp-sheet" label={t('imp.sheet.label')}>
      {view === 'main' ? (
        <MainView onMore={() => setView('more')} />
      ) : (
        <MoreOptions onBack={() => setView('main')} />
      )}
    </Sheet>
  );
}

/** "Bring your music": how to bring songs and playlists over from Spotify or YouTube Music. */
export function ImportHelpSheet() {
  const open = useImportHelp((s) => s.open);
  return open ? <OpenSheet /> : null;
}
