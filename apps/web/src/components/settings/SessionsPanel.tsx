import { useCallback, useEffect, useState } from 'react';
import { Monitor, MonitorSmartphone, Smartphone } from 'lucide-react';
import { LIMITS, type SessionInfo } from '@aske/shared';
import { api, ApiError } from '../../api/client';
import { t as translateNow, useI18n, useT, type MessageKey } from '../../i18n';
import { isPhone, lastUsedText, sessionName } from '../../lib/sessions';
import { useServerUpdate } from '../../stores/serverUpdate';
import { confirmDialog, promptDialog, toast } from '../../stores/ui';
import { HelpButton } from '../HelpSheet';

type State =
  | { status: 'loading' }
  | { status: 'outdated' }
  | { status: 'failed'; message: MessageKey }
  | { status: 'ready'; sessions: SessionInfo[] };

const hasCode = (err: unknown, code: string) => err instanceof ApiError && err.code === code;

function failureKey(err: unknown, fallback: MessageKey): MessageKey {
  if (hasCode(err, 'sessions_unavailable')) return 'sessions.serverNotReady';
  return hasCode(err, 'not_found') ? 'sessions.alreadyClosed' : fallback;
}

async function loadSessions(): Promise<State> {
  try {
    const sessions = await api.sessions();
    // This device first; the rest keep the server order (last used first).
    sessions.sort((a, b) => Number(b.current) - Number(a.current));
    return { status: 'ready', sessions };
  } catch (err) {
    if (hasCode(err, 'server_outdated')) {
      useServerUpdate.getState().markOutdated('sessions');
      return { status: 'outdated' };
    }
    console.error('Could not load the connected devices', err);
    return { status: 'failed', message: failureKey(err, 'sessions.loadFailed') };
  }
}

/** The list plus `run`, which does something on the server and reloads. */
function useSessions() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  const reload = useCallback(async () => setState(await loadSessions()), []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function retry() {
    setState({ status: 'loading' });
    await reload();
  }

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      toast(done);
    } catch (err) {
      console.error('Action on a connected device failed', err);
      toast(translateNow(failureKey(err, 'sessions.actionFailed')), 'error');
    }
    await reload();
    setBusy(false);
  }

  return { state, busy, retry, run };
}

type Run = ReturnType<typeof useSessions>['run'];

async function rename(session: SessionInfo, run: Run) {
  const value = await promptDialog({
    title: translateNow('sessions.renameTitle'),
    placeholder: translateNow('sessions.renamePlaceholder'),
    initial: sessionName(session, translateNow),
    confirmLabel: translateNow('sessions.renameSave'),
  });
  const name = value?.trim().slice(0, LIMITS.sessionNameMax);
  if (!name) return;
  await run(() => api.renameSession(session.id, name), translateNow('sessions.renamed'));
}

/** A session that is no longer there counts as closed. */
async function closeSession(id: string) {
  try {
    await api.closeSession(id);
  } catch (err) {
    if (!hasCode(err, 'not_found')) throw err;
  }
}

async function close(session: SessionInfo, run: Run) {
  const name = sessionName(session, translateNow);
  const message = translateNow('sessions.closeConfirm', { name });
  if (!(await confirmDialog(message, translateNow('sessions.close'), true))) return;
  await run(() => closeSession(session.id), translateNow('sessions.closed', { name }));
}

async function closeOthers(run: Run) {
  const message = translateNow('sessions.closeOthersConfirm');
  if (!(await confirmDialog(message, translateNow('sessions.closeOthers'), true))) return;
  await run(() => api.closeOtherSessions(), translateNow('sessions.closedOthers'));
}

function SessionRow({ session, busy, run }: { session: SessionInfo; busy: boolean; run: Run }) {
  const t = useT();
  const language = useI18n((s) => s.language);
  const name = sessionName(session, t);
  const Icon = isPhone(session) ? Smartphone : Monitor;

  return (
    <li className="setting">
      <Icon size={20} className="muted" />
      <div className="grow">
        <div style={{ overflowWrap: 'anywhere' }}>{name}</div>
        {session.current && <span className="pill">{t('sessions.current')}</span>}
        <div className="faint small">
          {lastUsedText(session.lastUsedAt, Date.now(), language, t)}
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="btn small"
            disabled={busy}
            aria-label={`${t('sessions.rename')}: ${name}`}
            onClick={() => void rename(session, run)}
          >
            {t('sessions.rename')}
          </button>
          {!session.current && (
            <button
              type="button"
              className="btn small danger"
              disabled={busy}
              aria-label={`${t('sessions.close')}: ${name}`}
              onClick={() => void close(session, run)}
            >
              {t('sessions.close')}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

function SessionList({
  sessions,
  busy,
  run,
}: {
  sessions: SessionInfo[];
  busy: boolean;
  run: Run;
}) {
  const t = useT();
  return (
    <>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {sessions.map((session) => (
          <SessionRow key={session.id} session={session} busy={busy} run={run} />
        ))}
      </ul>
      {sessions.length === 1 && <p className="faint small">{t('sessions.onlyThis')}</p>}
      {/* Always offered: devices connected before the server update may not be listed yet. */}
      <button
        type="button"
        className="btn small danger"
        disabled={busy}
        onClick={() => void closeOthers(run)}
      >
        {t('sessions.closeOthers')}
      </button>
      <p className="faint small">{t('sessions.olderNote')}</p>
    </>
  );
}

/** Settings → Cloudflare: the devices that can get in, to rename them or sign them out. */
export function SessionsPanel() {
  const t = useT();
  const { state, busy, retry, run } = useSessions();

  return (
    <section className="panel" style={{ margin: '12px 0' }}>
      <div className="setting">
        <MonitorSmartphone size={20} className="muted" />
        <div className="grow">
          <div>{t('sessions.title')}</div>
          <div className="faint small">{t('sessions.intro')}</div>
        </div>
      </div>
      {state.status === 'loading' && <p className="faint small">{t('common.loading')}</p>}
      {state.status === 'failed' && (
        <div role="alert">
          <p className="faint small">{t(state.message)}</p>
          <button type="button" className="btn small" onClick={() => void retry()}>
            {t('sessions.retry')}
          </button>
        </div>
      )}
      {state.status === 'outdated' && (
        <>
          <p className="faint small">{t('sessions.outdated')}</p>
          <HelpButton id="cloudflare-update" />
        </>
      )}
      {state.status === 'ready' && <SessionList sessions={state.sessions} busy={busy} run={run} />}
      {/* An old server has its own help link above: two equal links would be confusing. */}
      {state.status !== 'outdated' && (
        <div>
          <HelpButton id="cloudflare-sessions" />
        </div>
      )}
    </section>
  );
}
