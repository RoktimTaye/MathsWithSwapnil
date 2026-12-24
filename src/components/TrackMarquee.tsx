import { marqueeItems } from '@/content/site';

export function TrackMarquee() {
  return (
    <section className="marquee-band" aria-label="Learning focus areas">
      <div className="marquee-viewport">
        <div className="marquee-track">
          <ul className="marquee-group">
            {marqueeItems.map((item) => (
              <li key={item} className="marquee-item">
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <ul className="marquee-group" aria-hidden="true">
            {marqueeItems.map((item) => (
              <li key={`dup-${item}`} className="marquee-item">
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
