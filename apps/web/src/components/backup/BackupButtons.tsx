import { useRef, type ChangeEvent } from 'react';
import { FileDown, FileUp } from 'lucide-react';
import { useT } from '../../i18n';
import { useBackup } from '../../stores/backup';
import { toast } from '../../stores/ui';
import { RestoreSheet } from './RestoreSheet';

export function BackupSaveButton({ primary }: { primary?: boolean }) {
  const t = useT();
  const saving = useBackup((s) => s.saving);

  async function onSave() {
    const delivered = await useBackup.getState().save();
    if (delivered) toast(t(`backup.saved.${delivered.where}`));
    else {
      const { error } = useBackup.getState();
      if (error) toast(t(`backup.error.${error}`), 'error');
    }
  }

  return (
    <button
      type="button"
      className={primary ? 'btn primary' : 'btn'}
      disabled={saving}
      onClick={() => void onSave()}
    >
      <FileDown size={18} aria-hidden /> {t(saving ? 'backup.saving' : 'backup.save')}
    </button>
  );
}

export function BackupOpenButton({ primary }: { primary?: boolean }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const hasPreview = useBackup((s) => s.preview !== null);

  async function onPicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Cleared so that picking the same file again after an error fires a change.
    e.target.value = '';
    if (!file) return;
    const ok = await useBackup.getState().open(file);
    if (ok) return;
    const { error } = useBackup.getState();
    if (error) toast(t(`backup.error.${error}`), 'error');
    useBackup.getState().clearError();
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => void onPicked(e)}
      />
      <button
        type="button"
        className={primary ? 'btn primary' : 'btn'}
        onClick={() => input.current?.click()}
      >
        <FileUp size={18} aria-hidden /> {t('backup.open')}
      </button>
      {hasPreview && <RestoreSheet />}
    </>
  );
}
