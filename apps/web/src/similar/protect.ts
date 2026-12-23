/**
 * Suggestions that must not be deleted (the mixes own them). Dependency-free registry, so that
 * the similar store never imports the mixes one.
 */
let provide: () => ReadonlySet<string> = () => new Set();

export function setProtectedSuggestions(provider: () => ReadonlySet<string>): void {
  provide = provider;
}

export function protectedSuggestions(): ReadonlySet<string> {
  return provide();
}
