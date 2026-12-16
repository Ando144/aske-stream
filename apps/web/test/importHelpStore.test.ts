import { beforeEach, describe, expect, it } from 'vitest';
import { useImportHelp } from '../src/stores/importHelp';

describe('useImportHelp', () => {
  beforeEach(() => useImportHelp.setState(useImportHelp.getInitialState(), true));

  it('starts closed', () => {
    expect(useImportHelp.getState().open).toBe(false);
  });

  it('opens with show()', () => {
    useImportHelp.getState().show();
    expect(useImportHelp.getState().open).toBe(true);
  });

  it('closes with hide()', () => {
    useImportHelp.getState().show();
    useImportHelp.getState().hide();
    expect(useImportHelp.getState().open).toBe(false);
  });
});
