'use client';

import Link from 'next/link';

export type GradientCardItem = {
  number?: string;
  title: string;
  desc: string;
  href?: string;
  ctaLabel?: string;
  gradientFrom: string;
  gradientTo: string;
};

const defaultCards: GradientCardItem[] = [
  {
    number: '01',
    title: 'Get the concept',
    desc: 'Start with the reasoning behind the formula so every step makes sense.',
    href: '/courses',
    ctaLabel: 'Explore courses',
    gradientFrom: '#ff0000',
    gradientTo: '#ff6b35'
  },
  {
    number: '02',
    title: 'Practise & test',
    desc: 'Apply each idea with topic-wise assignments and exam-style mock tests.',
    href: '/courses/adre',
    ctaLabel: 'View ADRE track',
    gradientFrom: '#cc0000',
    gradientTo: '#ff0058'
  },
  {
    number: '03',
    title: 'Revise with confidence',
    desc: 'Revisit recorded lectures anytime and clear doubts before exam day.',
    href: '/learn/adre',
    ctaLabel: 'Open player',
    gradientFrom: '#ff3b30',
    gradientTo: '#ffbc00'
  }
];

export default function SkewCards({
  cards = defaultCards
}: {
  cards?: GradientCardItem[];
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-16 py-10">
        {cards.map(({ number, title, desc, href = '/courses', ctaLabel = 'Explore', gradientFrom, gradientTo }, idx) => (
          <div
            key={number ?? idx}
            className="group relative flex h-[370px] w-full max-w-[330px] items-center justify-center transition-all duration-500"
            data-story-child
          >
            {/* Skewed gradient panels */}
            <span
              aria-hidden="true"
              className="absolute top-0 left-[44px] h-full w-1/2 skew-x-[15deg] rounded-2xl transition-all duration-500 group-hover:left-[18px] group-hover:w-[calc(100%-36px)] group-hover:skew-x-0"
              style={{
                background: `linear-gradient(315deg, ${gradientFrom}, ${gradientTo})`
              }}
            />
            <span
              aria-hidden="true"
              className="absolute top-0 left-[44px] h-full w-1/2 skew-x-[15deg] rounded-2xl opacity-75 blur-[30px] transition-all duration-500 group-hover:left-[18px] group-hover:w-[calc(100%-36px)] group-hover:skew-x-0"
              style={{
                background: `linear-gradient(315deg, ${gradientFrom}, ${gradientTo})`
              }}
            />

            {/* Animated floating glass squares */}
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
              <span className="animate-mws-blob absolute top-0 left-0 h-0 w-0 rounded-xl bg-white/15 opacity-0 shadow-[0_5px_15px_rgba(0,0,0,0.12)] backdrop-blur-[10px] transition-all duration-300 group-hover:-top-[28px] group-hover:left-[36px] group-hover:h-[76px] group-hover:w-[76px] group-hover:opacity-100" />
              <span className="animate-mws-blob mws-delay-1000 absolute right-0 bottom-0 h-0 w-0 rounded-xl bg-white/15 opacity-0 shadow-[0_5px_15px_rgba(0,0,0,0.12)] backdrop-blur-[10px] transition-all duration-500 group-hover:right-[36px] group-hover:-bottom-[28px] group-hover:h-[76px] group-hover:w-[76px] group-hover:opacity-100" />
            </span>

            {/* Glassmorphic content card */}
            <div className="relative z-20 left-0 w-full rounded-2xl border border-white/15 bg-black/55 p-7 text-white shadow-2xl backdrop-blur-[14px] transition-all duration-500 group-hover:left-[-12px] group-hover:py-9 sm:p-8">
              {number ? (
                <span className="num mb-3 inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold text-white">
                  {number}
                </span>
              ) : null}
              <h3 className="mb-2.5 text-2xl font-bold tracking-tight text-white">{title}</h3>
              <p className="mb-5 text-sm leading-relaxed text-white/85">{desc}</p>
              <Link
                href={href}
                className="inline-flex items-center rounded-lg bg-white px-3.5 py-2 text-xs font-bold !text-[#121215] transition-colors hover:bg-[#ff0000] hover:!text-white"
              >
                {ctaLabel}
              </Link>
            </div>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes mwsBlob {
          0%, 100% { transform: translateY(8px); }
          50% { transform: translateY(-8px); }
        }
        .animate-mws-blob { animation: mwsBlob 2.4s ease-in-out infinite; }
        .mws-delay-1000 { animation-delay: -1.2s; }
      `}</style>
    </>
  );
}
