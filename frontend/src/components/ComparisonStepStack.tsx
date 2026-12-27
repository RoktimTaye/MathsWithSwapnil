"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { StepStack, type Step } from "@/components/ui/step-stack";
import { comparisonRows } from "@/content/site";

const STEPS: Step[] = comparisonRows.map((row, i) => ({
  label: `${String(i + 1).padStart(2, "0")} ${row.topic}: Maths With Swapnil — ${row.swapnil}. Typical Coaching — ${row.typical}`,
  content: (
    <div className="h-full w-full border border-white/15 bg-[var(--step-bg,#121215)] text-[var(--step-ink,#f8fafc)] [container-type:size]">
      <div className="flex h-full flex-col px-[7.5cqw] pt-[8.5cqw] pb-[7.5cqw]">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[22cqw] leading-[0.8] font-light tracking-[-0.06em] text-[var(--step-accent,#ff0000)]">
            {String(i + 1).padStart(2, "0")}
          </span>
          <span className="rounded-full border border-[var(--step-track,rgba(255,255,255,0.16))] px-[3.2cqw] py-[1.2cqw] text-[3.3cqw] font-semibold tracking-[0.08em] uppercase text-[var(--step-mute,#a1a1aa)]">
            Maths With Swapnil
          </span>
        </div>

        <h3 className="mt-auto text-[8cqw] leading-[1.05] font-semibold tracking-[-0.03em]">
          {row.topic}
        </h3>

        <div className="mt-[3.5cqw] flex items-start gap-[2.4cqw]">
          <CheckCircle2
            className="mt-[0.6cqw] shrink-0 text-[var(--step-accent,#ff0000)]"
            style={{ width: "4.8cqw", height: "4.8cqw" }}
            aria-hidden="true"
          />
          <p className="text-[4.3cqw] leading-[1.35] font-medium text-[var(--step-ink,#f8fafc)]">
            {row.swapnil}
          </p>
        </div>

        <div
          className="mt-[3.5cqw] flex items-start gap-[2.4cqw] border-t pt-[3cqw]"
          style={{ borderColor: "var(--step-track, rgba(255,255,255,0.12))" }}
        >
          <XCircle
            className="mt-[0.5cqw] shrink-0 text-[var(--step-mute,#9ca3af)]"
            style={{ width: "4.2cqw", height: "4.2cqw" }}
            aria-hidden="true"
          />
          <p className="text-[3.7cqw] leading-[1.35] text-[var(--step-mute,#9ca3af)]">
            <span className="font-semibold">Typical:</span> {row.typical}
          </p>
        </div>

        <div className="mt-[5.5cqw] flex gap-[1.6cqw]">
          {comparisonRows.map((item, j) => (
            <span
              key={item.topic}
              className="h-[1.1cqw] flex-1 rounded-full"
              style={{
                background:
                  j <= i
                    ? "var(--step-accent, #ff0000)"
                    : "var(--step-track, rgba(255,255,255,0.14))",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  ),
}));

export function ComparisonStepStack() {
  return (
    <StepStack
      steps={STEPS}
      marquee="Maths With Swapnil"
      length={4.2}
      aspect={1.08}
      radius={22}
      tint="#ff0000"
      tintInk="#ffffff"
      curl={105}
      bounce={0.5}
      marqueeClassName="text-[clamp(4.25rem,12vw,11rem)] leading-none font-light tracking-[-0.045em] text-white/85"
      className="mt-6"
    >
      <div className="absolute inset-0 bg-[#09090b]" />
      <div className="absolute inset-x-[-20%] bottom-0 h-[70svh] bg-[radial-gradient(50%_60%_at_50%_100%,rgba(255,0,0,0.35),rgba(255,0,0,0.1)_50%,transparent_80%)]" />
    </StepStack>
  );
}
