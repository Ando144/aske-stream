import type { AskeIcyPlugin } from '../../src/native/icy';

declare global {
  interface Window {
    /** Tests: what every station says is playing. */
    __icyTitle?: string | null;
  }
}

export async function readIcy(_url: string): Promise<{ supported: boolean; title: string | null }> {
  return { supported: true, title: window.__icyTitle ?? null };
}

export const AskeIcy: AskeIcyPlugin = {
  read: ({ url }) => readIcy(url),
};
