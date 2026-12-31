import { useRef, useState, type FormEvent } from 'react';
import { Camera, LoaderCircle } from 'lucide-react';
import { LIMITS, type Station } from '@aske/shared';
import { useT } from '../../i18n';
import { squareJpeg } from '../../lib/cover';
import { useRadio } from '../../stores/radio';
import { toast } from '../../stores/ui';
import { useWorkerFeature } from '../../stores/workerFeatures';
import { Sheet } from '../Sheet';
import { StationArt } from './StationArt';
import '../../groupDetail.css';

const PHOTO_SIDES = [192, 160, 128, 96];
const PREVIEW_PX = 120;

const dataUrl = (blob: Blob) =>
  new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });

/** The picture as a small square JPEG that fits in a station; null if it cannot be read. */
async function stationPhoto(file: File): Promise<string | null> {
  for (const side of PHOTO_SIDES) {
    const jpeg = await squareJpeg(file, side);
    const url = jpeg && (await dataUrl(jpeg));
    if (!url) return null;
    if (url.length <= LIMITS.stationImageMax) return url;
  }
  return null;
}

function PhotoPreview({ name, favicon }: { name: string; favicon: string }) {
  const t = useT();
  const [broken, setBroken] = useState('');
  return (
    <div className="group-look-photo">
      {favicon && broken !== favicon ? (
        <img
          src={favicon}
          alt={t('radioEdit.preview', { name })}
          width={PREVIEW_PX}
          height={PREVIEW_PX}
          style={{ objectFit: 'cover', borderRadius: 12 }}
          onError={() => setBroken(favicon)}
        />
      ) : (
        <StationArt name={name} favicon="" className="station-preview" size={PREVIEW_PX} />
      )}
    </div>
  );
}

function PhotoButtons({
  onPick,
  onRemove,
}: {
  onPick: (file: File) => void;
  onRemove?: () => void;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="group-pair">
      <button type="button" className="btn" onClick={() => input.current?.click()}>
        <Camera size={18} /> {t('radioEdit.pick')}
      </button>
      {onRemove && (
        <button type="button" className="btn danger" onClick={onRemove}>
          {t('radioEdit.remove')}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Cleared so that choosing the same file again is noticed.
          e.target.value = '';
          if (file) onPick(file);
        }}
      />
    </div>
  );
}

interface PhotoEditorProps {
  name: string;
  favicon: string;
  onChange: (favicon: string) => void;
  onError: (message: string | null) => void;
}

function PhotoEditor({ name, favicon, onChange, onError }: PhotoEditorProps) {
  const t = useT();
  const supported = useWorkerFeature('stationImage');

  const pick = async (file: File) => {
    const photo = await stationPhoto(file);
    onError(photo ? null : t('radioEdit.badPhoto'));
    if (photo) onChange(photo);
  };

  return (
    <>
      <PhotoPreview name={name} favicon={favicon} />
      {supported ? (
        <PhotoButtons
          onPick={(file) => void pick(file)}
          onRemove={favicon ? () => onChange('') : undefined}
        />
      ) : (
        <p className="muted small">{t('radioEdit.needsUpdate')}</p>
      )}
    </>
  );
}

/** What has been changed in the station and saving it. */
function useStationForm(station: Station, onClose: () => void) {
  const t = useT();
  const [name, setName] = useState(station.name);
  const [favicon, setFavicon] = useState(station.favicon);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) return setError(t('radioEdit.nameRequired'));
    const patch = {
      ...(clean !== station.name && { name: clean }),
      ...(favicon !== station.favicon && { favicon }),
    };
    if (Object.keys(patch).length === 0) return onClose();
    setSaving(true);
    const ok = await useRadio.getState().editStation(station.id, patch);
    setSaving(false);
    if (!ok) return;
    toast(t('radioEdit.saved'));
    onClose();
  };

  return { name, setName, favicon, setFavicon, error, setError, saving, save };
}

/** Name and image of one of your own stations. */
export function EditStationSheet({ station, onClose }: { station: Station; onClose: () => void }) {
  const t = useT();
  const form = useStationForm(station, onClose);
  const { name, favicon, error, saving } = form;

  return (
    <Sheet onClose={onClose} label={t('radioEdit.title')}>
      <form className="sheet-body group-look" onSubmit={(e) => void form.save(e)}>
        <h2>{t('radioEdit.title')}</h2>
        <p className="muted small">{t('radioEdit.text')}</p>
        <PhotoEditor
          name={name}
          favicon={favicon}
          onChange={form.setFavicon}
          onError={form.setError}
        />
        <label className="group-look-name">
          <strong className="small">{t('radioEdit.name')}</strong>
          <input
            className="input"
            value={name}
            maxLength={LIMITS.nameMax}
            onChange={(e) => form.setName(e.target.value)}
          />
        </label>
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn primary group-look-save" disabled={saving}>
          {saving && <LoaderCircle size={18} className="spin" />}
          {t(saving ? 'radioEdit.saving' : 'radioEdit.save')}
        </button>
        <button type="button" className="btn group-look-cancel" onClick={onClose}>
          {t('common.cancel')}
        </button>
      </form>
    </Sheet>
  );
}
