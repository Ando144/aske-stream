import { useLocation } from 'wouter';
import { useT } from '../../i18n';
import '../../stories.css';

/** The way into the stories, from the year view of the Recap. */
export function YearCard({ year }: { year: number }) {
  const t = useT();
  const [, navigate] = useLocation();

  function open() {
    // Closing the stories comes back to this year, not to the current month.
    navigate(`/recap?year=${year}`, { replace: true });
    navigate(`/recap/${year}`);
  }

  if (new Date().getFullYear() <= year) {
    return (
      <section className="panel year-card">
        <h2>{t('stories.card.title', { year })}</h2>
        <p>{t('stories.card.soon')}</p>
      </section>
    );
  }
  return (
    <button className="panel year-card" onClick={open}>
      <strong>{t('stories.card.title', { year })}</strong>
      <span>{t('stories.card.text')}</span>
    </button>
  );
}
