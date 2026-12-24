import Image from 'next/image';
import type { ReactNode } from 'react';

type StoryHeroProps = {
  index: string;
  label: string;
  title: ReactNode;
  description: string;
  action?: ReactNode;
  image: { src: string; alt: string };
};

export function StoryHero({ index, label, title, description, action, image }: StoryHeroProps) {
  return (
    <section className="page-hero" data-story-hero>
      <div className="container">
        <div className="page-hero-meta" data-story-copy>
          <span>{label}</span>
          <span className="num">{index}</span>
        </div>
        <div className="page-hero-grid">
          <div className="page-hero-copy">
            <h1 data-story-title>{title}</h1>
            <p data-story-copy>{description}</p>
            {action ? <div className="page-hero-action" data-story-cta>{action}</div> : null}
          </div>
          <div className="page-hero-visual" data-story-media>
            <Image src={image.src} alt={image.alt} fill sizes="(max-width: 768px) 100vw, 44vw" priority />
          </div>
        </div>
      </div>
    </section>
  );
}
