import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api/client';
import { HubError } from '../src/hub/client';
import { classifyError } from '../src/telemetry/errorCause';

describe('classifyError', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it.each([
    [new TypeError('Failed to fetch'), 'network'],
    [new TypeError('x is not a function'), 'other'],
    [new ApiError(0, 'network_error', 'No connection'), 'network'],
    [new HubError('network', 0), 'network'],
    [{ code: 'network', error: 'timed out' }, 'network'],
    [new ApiError(401, 'unauthorized', ''), 'auth'],
    [new HubError('internal_error', 403), 'auth'],
    [new ApiError(404, 'not_found', ''), 'not_found'],
    [new ApiError(507, 'storage_full', ''), 'storage_full'],
    [{ code: 'drive_full' }, 'storage_full'],
    [{ code: 'youtube_changed' }, 'youtube_changed'],
    [new DOMException('full', 'QuotaExceededError'), 'storage_full'],
    [new ApiError(500, 'http_error', ''), 'other'],
    [undefined, 'other'],
    [null, 'other'],
    ['boom', 'other'],
  ])('%o -> %s', (err, cause) => {
    expect(classifyError(err, true)).toBe(cause);
  });

  it('is offline whatever the error when there is no connection', () => {
    expect(classifyError(new ApiError(401, 'unauthorized', ''), false)).toBe('offline');
  });

  it.each([
    [2, 'other'],
    [3, 'format'],
    [4, 'format'],
  ])('MediaError %i -> %s', (code, cause) => {
    class FakeMediaError {
      code = code;
    }
    vi.stubGlobal('MediaError', FakeMediaError);
    expect(classifyError(new FakeMediaError(), true)).toBe(cause);
  });
});
