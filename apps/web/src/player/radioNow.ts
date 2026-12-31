/** Asks the station what it is playing while it sounds. */

export interface RadioNowDeps {
  /** Null when the read failed. */
  read: (url: string) => Promise<{ supported: boolean; title: string | null } | null>;
  dataSaver: () => boolean;
  hidden: () => boolean;
  publish: (key: string, title: string | null) => void;
}

const VISIBLE_GAP_MS = 30_000;
const HIDDEN_GAP_MS = 60_000;
const MAX_FAILURES = 3;

function readTitle(deps: RadioNowDeps, url: string): ReturnType<RadioNowDeps['read']> {
  return deps.read(url).catch((err: unknown) => {
    console.warn('[aske-radio] could not read the title', err);
    return null;
  });
}

export function createRadioNow(deps: RadioNowDeps) {
  let current: { key: string; url: string } | null = null;
  /** Station that does not answer; not asked again until it is put on again. */
  let gaveUp: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Changes on every start and stop, so a late answer is dropped. */
  let generation = 0;
  let failures = 0;

  async function poll(mine: number): Promise<void> {
    const { key, url } = current!;
    if (deps.dataSaver()) deps.publish(key, null);
    else {
      const answer = await readTitle(deps, url);
      if (mine !== generation) return;
      failures = answer ? 0 : failures + 1;
      if (answer) deps.publish(key, answer.title);
      if (answer?.supported === false || failures >= MAX_FAILURES) return void (gaveUp = key);
    }
    timer = setTimeout(() => void poll(mine), deps.hidden() ? HIDDEN_GAP_MS : VISIBLE_GAP_MS);
  }

  function stop() {
    generation++;
    clearTimeout(timer);
    if (current) deps.publish(current.key, null);
    current = null;
  }

  return {
    stop,
    /** The station sounds. Calling it again for the same stream changes nothing. */
    play(key: string, url: string) {
      if (current?.key === key && current.url === url) return;
      stop();
      if (gaveUp === key) return;
      current = { key, url };
      failures = 0;
      void poll(generation);
    },
    /** A station was put on: ask again even if it did not answer before. */
    forget() {
      stop();
      gaveUp = null;
    },
  };
}
