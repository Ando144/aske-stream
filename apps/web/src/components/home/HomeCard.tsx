import type { ReactNode } from 'react';
import '../../homeCards.css';

/** The frame shared by the cards. */
export function HomeCard({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel home-card" aria-label={title}>
      <h2>{title}</h2>
      {text && <p className="muted small">{text}</p>}
      <div className="home-card-actions">{children}</div>
    </section>
  );
}
