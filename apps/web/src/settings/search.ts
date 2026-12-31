import type { MessageKey } from '../i18n';
import { normalizeText } from '../lib/format';
import type { SettingsItem } from './registry';

/** Settings whose label or hint contain every word of the query; matching labels come first. */
export function searchSettings(
  query: string,
  items: SettingsItem[],
  translate: (key: MessageKey) => string,
): SettingsItem[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored = items.flatMap((item) => {
    const label = normalizeText(translate(item.labelKey));
    const hint = normalizeText(translate(item.hintKey));
    if (!words.every((word) => label.includes(word) || hint.includes(word))) return [];
    return [{ item, score: words.filter((word) => label.includes(word)).length }];
  });
  return scored.sort((a, b) => b.score - a.score).map((entry) => entry.item);
}
