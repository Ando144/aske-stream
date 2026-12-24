import { lazyPart } from '../components/lazyPart';

const loadView = () => import('../views/HelpView').then((m) => m.HelpView);
const loadDialog = () => import('../components/HelpSheetDialog').then((m) => m.HelpSheetDialog);

/** The articles, in three languages, are a big part of the app: they do not slow down opening it. */
export const LazyHelpView = lazyPart(loadView);
export const LazyHelpSheetDialog = lazyPart(loadDialog);

const PRELOAD_DELAY_MS = 5000;

/**
 * Loads the help shortly after opening, so it is there at once and still works if the
 * connection drops or a new version replaces the files. Returns how to cancel it.
 */
export function scheduleHelpPreload(): () => void {
  const timer = setTimeout(() => {
    Promise.all([loadView(), loadDialog()]).catch((err: unknown) =>
      console.warn('Help not loaded ahead', err),
    );
  }, PRELOAD_DELAY_MS);
  return () => clearTimeout(timer);
}
