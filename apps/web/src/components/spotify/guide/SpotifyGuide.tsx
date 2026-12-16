import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useT, type MessageKey } from '../../../i18n';
import { Illustration, type IllustrationId } from './illustrations';
import '../../../spotifyGuide.css';

export type GuideTopic = 'copyLink' | 'makePublic' | 'exportify' | 'liked';

export const EXPORTIFY_URL = 'https://exportify.app/';

interface Slide {
  art: IllustrationId;
  text: MessageKey;
  label?: MessageKey;
  exportifyLink?: boolean;
}

const LOGIN: Slide = { art: 'login', text: 'spGuide.exportify.login' };
const SAVED: Slide = {
  art: 'savedFile',
  text: 'spGuide.exportify.saved',
  label: 'spGuide.label.downloads',
};
const PICK: Slide = {
  art: 'pickFile',
  text: 'spGuide.exportify.pick',
  label: 'spGuide.label.pickFile',
};

const GUIDES: Record<GuideTopic, { title: MessageKey; slides: Slide[] }> = {
  copyLink: {
    title: 'spGuide.copyLink.title',
    slides: [
      { art: 'more', text: 'spGuide.copyLink.more' },
      { art: 'menu', text: 'spGuide.copyLink.share', label: 'spGuide.label.share' },
      { art: 'shareSheet', text: 'spGuide.copyLink.copy', label: 'spGuide.label.copyLink' },
      { art: 'paste', text: 'spGuide.copyLink.paste', label: 'spGuide.label.paste' },
    ],
  },
  makePublic: {
    title: 'spGuide.makePublic.title',
    slides: [
      { art: 'more', text: 'spGuide.makePublic.more' },
      { art: 'menu', text: 'spGuide.makePublic.choose', label: 'spGuide.label.makePublic' },
      { art: 'public', text: 'spGuide.makePublic.done' },
      { art: 'paste', text: 'spGuide.makePublic.retry', label: 'spGuide.label.paste' },
    ],
  },
  exportify: {
    title: 'spGuide.exportify.title',
    slides: [
      { art: 'website', text: 'spGuide.exportify.open', exportifyLink: true },
      LOGIN,
      { art: 'exportList', text: 'spGuide.exportify.export' },
      SAVED,
      PICK,
    ],
  },
  liked: {
    title: 'spGuide.liked.title',
    slides: [
      { art: 'website', text: 'spGuide.liked.open', exportifyLink: true },
      LOGIN,
      { art: 'exportList', text: 'spGuide.liked.export', label: 'spGuide.label.likedSongs' },
      SAVED,
      PICK,
    ],
  },
};

interface GuideProps {
  topic: GuideTopic;
  onDone(): void;
  onBack(): void;
}

export function SpotifyGuide(props: GuideProps) {
  // Keyed so that switching topic starts again from its first slide.
  return <GuideSlides key={props.topic} {...props} />;
}

function GuideSlides({ topic, onDone, onBack }: GuideProps) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const { title, slides } = GUIDES[topic];
  const slide = slides[index]!;
  const last = index === slides.length - 1;

  return (
    <section className="sp-guide">
      <h2>{t(title)}</h2>
      <p className="faint small">{t('spGuide.step', { n: index + 1, total: slides.length })}</p>
      <div className="sp-guide-progress" aria-hidden>
        {slides.map((_, i) => (
          <span key={i} className={i <= index ? 'on' : ''} />
        ))}
      </div>
      <SlideBody slide={slide} />
      <div className="sp-guide-actions">
        <button className="btn" onClick={index === 0 ? onBack : () => setIndex(index - 1)}>
          {t('spGuide.back')}
        </button>
        <button className="btn primary" onClick={last ? onDone : () => setIndex(index + 1)}>
          {t(last ? 'spGuide.done' : 'spGuide.next')}
        </button>
      </div>
      {!last && (
        <button className="sp-guide-skip" onClick={onDone}>
          {t('spGuide.skip')}
        </button>
      )}
    </section>
  );
}

function SlideBody({ slide }: { slide: Slide }) {
  const t = useT();
  return (
    <div className="sp-guide-slide" aria-live="polite">
      <Illustration id={slide.art} label={slide.label && t(slide.label)} />
      <p>{t(slide.text)}</p>
      {slide.exportifyLink && (
        <a className="btn" href={EXPORTIFY_URL} target="_blank" rel="noreferrer">
          <ExternalLink size={16} aria-hidden /> {t('spGuide.openExportify')}
        </a>
      )}
    </div>
  );
}
