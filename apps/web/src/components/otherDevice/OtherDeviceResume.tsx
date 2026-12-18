import { useEffect, useState } from 'react';
import { loadValue, savePref } from '../../lib/storage';
import { LazyOtherDeviceSheet } from './LazyOtherDeviceSheet';
import { OTHER_DEVICE_RESUME_KEY, type OtherDeviceStep } from './resume';

/** Reopens the assistant where it was left, once, after the storage was changed. */
export function OtherDeviceResume() {
  const [step, setStep] = useState(() =>
    loadValue<OtherDeviceStep | null>(OTHER_DEVICE_RESUME_KEY, null),
  );
  // Cleared after mount so a double render in development still sees the saved step.
  useEffect(() => savePref(OTHER_DEVICE_RESUME_KEY, null), []);
  if (!step) return null;
  return (
    <LazyOtherDeviceSheet
      open
      context="settings"
      initialStep={step}
      onClose={() => setStep(null)}
    />
  );
}
