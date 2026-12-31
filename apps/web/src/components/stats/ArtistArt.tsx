import { useMemo } from 'react';
import { normalizeText } from '../../lib/format';
import { useLibrary } from '../../stores/library';
import { Cover } from '../Cover';
import { GeneratedArt } from '../art/GeneratedArt';

const SIZE = 40;

interface Props {
  artist: string;
  /** Given: the picture of that record; otherwise, of any song of the artist. */
  album?: string;
}

/** Picture for an artist or a record known only by name: a cover of one of its songs. */
export function ArtistArt({ artist, album }: Props) {
  const tracks = useLibrary((s) => s.tracks);
  const track = useMemo(() => {
    const wantedArtist = normalizeText(artist);
    const wantedAlbum = album === undefined ? null : normalizeText(album);
    return Object.values(tracks).find(
      (x) =>
        x.hasCover &&
        normalizeText(x.artist) === wantedArtist &&
        (wantedAlbum === null || normalizeText(x.album) === wantedAlbum),
    );
  }, [tracks, artist, album]);
  const className = album === undefined ? 'cover artist-art' : 'cover';

  if (track) return <Cover trackId={track.id} hasCover size={SIZE} className={className} />;
  const seed = album === undefined ? artist : `${album}|${artist}`;
  return <GeneratedArt seed={seed} kind="song" size={SIZE} className={className} />;
}
