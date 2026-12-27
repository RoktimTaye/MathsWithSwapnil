"use client";

import { InfiniteRibbon } from "@/components/ui/infinite-ribbon";
import { marqueeItems } from "@/content/site";

export function TrackMarquee() {
  const text = marqueeItems.join("  •  ") + "  •";

  return (
    <section
      className="relative h-36 w-full overflow-x-clip sm:h-44"
      aria-label="Learning focus areas"
    >
      <div className="absolute top-1/2 left-1/2 z-10 w-[120vw] -ml-[60vw] -translate-y-1/2">
        <InfiniteRibbon
          className="max-w-none bg-[#ff0000] py-2.5 text-sm font-semibold tracking-wide text-white shadow-[0_12px_32px_rgba(255,0,0,0.22)] sm:text-base"
          duration={78}
          repeat={5}
          rotation={3}
        >
          {text}
        </InfiniteRibbon>
      </div>
      <div className="absolute top-1/2 left-1/2 z-20 w-[120vw] -ml-[60vw] -translate-y-1/2">
        <InfiniteRibbon
          className="max-w-none bg-[#ff0000] py-2.5 text-sm font-semibold tracking-wide text-white shadow-[0_14px_36px_rgba(0,0,0,0.45)] sm:text-base"
          duration={86}
          repeat={5}
          reverse={true}
          rotation={-3}
        >
          {text}
        </InfiniteRibbon>
      </div>
    </section>
  );
}
