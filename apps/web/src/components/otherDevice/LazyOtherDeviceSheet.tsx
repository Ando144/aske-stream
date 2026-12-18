import { Suspense, lazy, type ComponentProps } from 'react';

const OtherDeviceSheet = lazy(() =>
  import('./OtherDeviceSheet').then((m) => ({ default: m.OtherDeviceSheet })),
);

export type OtherDeviceSheetProps = ComponentProps<typeof OtherDeviceSheet>;

/** The assistant pulls in the whole library store, so it loads only when it is opened. */
export function LazyOtherDeviceSheet(props: OtherDeviceSheetProps) {
  if (!props.open) return null;
  return (
    <Suspense fallback={null}>
      <OtherDeviceSheet {...props} />
    </Suspense>
  );
}
