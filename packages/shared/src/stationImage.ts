import { LIMITS } from './index';

const JPEG_DATA_URL = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

/**
 * What a station may keep as its image: nothing, a web address, or a small JPEG chosen by the
 * user and stored in the station itself.
 */
export function isStationImage(value: string): boolean {
  if (value === '') return true;
  if (value.startsWith('data:')) {
    return value.length <= LIMITS.stationImageMax && JPEG_DATA_URL.test(value);
  }
  if (value.length > LIMITS.urlMax) return false;
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}
