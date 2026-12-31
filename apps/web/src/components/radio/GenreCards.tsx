import { Link } from 'wouter';
import { useT } from '../../i18n';
import { GENRES } from '../../lib/radioGenres';

/** Each card opens the catalog already filtered. */
export function GenreCards() {
  const t = useT();
  return (
    <div className="radio-grid">
      {GENRES.map((g) => (
        <Link
          key={g.tag}
          href={`/radio/explore?tag=${g.tag}`}
          className="radio-genre"
          style={{ background: g.background, color: g.color }}
        >
          {t(g.label)}
        </Link>
      ))}
    </div>
  );
}
