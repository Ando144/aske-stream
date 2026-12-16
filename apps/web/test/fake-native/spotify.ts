/** Fake Spotify reads for browser tests: one known public playlist and one missing id. */
const TEST_ID = '37i9dQZF1DXcBWIGoYBM5M';
const MISSING_ID = '0000000000000000000000';

const track = (n: number, title: string, subtitle: string, duration: number) => ({
  uri: `spotify:track:${String(n).padStart(22, '0')}`,
  title,
  subtitle,
  duration,
});

function embedHtml(): string {
  const entity = {
    type: 'playlist',
    name: 'Test Spotify',
    trackList: [
      track(1, 'Sure Song', 'Band', 200_000),
      track(2, 'Doubt Song', 'Band', 180_000),
      track(3, 'Nothing Song', 'Nobody', 150_000),
    ],
  };
  const data = { props: { pageProps: { state: { data: { entity } } } } };
  return `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>`;
}

export async function fetchSpotifyEmbedHtml(id: string): Promise<{ status: number; html: string }> {
  if (id === TEST_ID) return { status: 200, html: embedHtml() };
  if (id === MISSING_ID) return { status: 404, html: '' };
  throw new Error(`The fake Spotify does not know the playlist ${id}`);
}

/** Every short link leads to the test playlist. */
export async function resolveSpotifyShortLink(_code: string): Promise<string> {
  return `https://open.spotify.com/playlist/${TEST_ID}\n`;
}
