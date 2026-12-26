'use client';

import { useEffect, useState } from 'react';
import { faqItems } from '@/content/site';

function TypingAnswer({ text }: { text: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const id = window.setTimeout(() => setCount(text.length), 0);
      return () => window.clearTimeout(id);
    }

    let current = 0;
    const stepMs = Math.max(10, Math.min(20, Math.floor(850 / Math.max(1, text.length))));
    const timer = window.setInterval(() => {
      current += 2;
      if (current >= text.length) {
        setCount(text.length);
        window.clearInterval(timer);
      } else {
        setCount(current);
      }
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [text]);

  const done = count >= text.length;

  return (
    <p>
      {text.slice(0, count)}
      {!done ? <span className="typing-caret" aria-hidden="true">|</span> : null}
    </p>
  );
}

export function Faq() {
  const [active, setActive] = useState<number | null>(0);

  return (
    <div className="faq-list">
      {faqItems.map(({ q, a }, index) => {
        const isOpen = active === index;
        return (
          <div className={`faq-item${isOpen ? ' is-open' : ''}`} key={q}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-answer-${index}`}
                onClick={() => setActive(isOpen ? null : index)}
              >
                <span>{q}</span>
                <span className="faq-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M3.5 8H12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                    {!isOpen ? <path d="M8 3.5V12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /> : null}
                  </svg>
                </span>
              </button>
            </h3>
            <div id={`faq-answer-${index}`} hidden={!isOpen} className="faq-panel">
              {isOpen ? <TypingAnswer key={`${index}-${q}`} text={a} /> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
