import { isVideoId } from '@aske/shared/hub';

/** Links to a song for people who do not have Aske Stream. */
export interface SongToShare {
  title: string;
  artist: string;
  videoId?: string | null;
}

export interface OutLinks {
  youtube: string;
  /** True when `youtube` is a search: the song has no known video. */
  youtubeIsSearch: boolean;
  /** Always a search: Aske knows no Spotify ids. */
  spotify: string;
}

function searchTerms({ title, artist }: SongToShare): string {
  const words = `${title} ${artist}`.replace(/\s+/g, ' ').trim();
  // A lone half of an emoji (a title cut short) would make encodeURIComponent throw.
  return encodeURIComponent(words.replace(/\p{Surrogate}/gu, ''));
}

export function songOutLinks(song: SongToShare): OutLinks {
  const terms = searchTerms(song);
  const videoId = song.videoId && isVideoId(song.videoId) ? song.videoId : null;
  return {
    youtube: videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : `https://www.youtube.com/results?search_query=${terms}`,
    youtubeIsSearch: videoId === null,
    spotify: `https://open.spotify.com/search/${terms}`,
  };
}
