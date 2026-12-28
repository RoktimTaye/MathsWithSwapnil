"use client";

import {
  useMotionValue,
  motion,
  useMotionTemplate,
  useReducedMotion,
} from "motion/react";
import React, { MouseEvent as ReactMouseEvent, useState } from "react";
import { CanvasRevealEffect } from "@/components/ui/canvas-reveal-effect";
import { cn } from "@/lib/utils";

export const CardSpotlight = ({
  children,
  radius = 320,
  color = "rgba(255, 0, 0, 0.14)",
  dotColors = [
    [255, 0, 0],
    [255, 90, 36],
  ],
  className,
  ...props
}: {
  radius?: number;
  color?: string;
  dotColors?: number[][];
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) => {
  const reduceMotion = useReducedMotion();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  function handleMouseMove({
    currentTarget,
    clientX,
    clientY,
  }: ReactMouseEvent<HTMLDivElement>) {
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  }

  const [isHovering, setIsHovering] = useState(false);
  const maskImage = useMotionTemplate`
    radial-gradient(
      ${radius}px circle at ${mouseX}px ${mouseY}px,
      white,
      transparent 80%
    )
  `;

  return (
    <div
      className={cn(
        "group/spotlight relative overflow-hidden rounded-xl border border-[var(--color-rule)] bg-[var(--color-surface-card)] p-7 transition-colors hover:border-[var(--color-accent)]/40",
        className
      )}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      {...props}
    >
      <motion.div
        className="pointer-events-none absolute -inset-px z-0 rounded-xl opacity-0 transition duration-300 group-hover/spotlight:opacity-100"
        style={{
          backgroundColor: color,
          maskImage,
          WebkitMaskImage: maskImage,
        }}
      >
        {isHovering && !reduceMotion && (
          <CanvasRevealEffect
            animationSpeed={5}
            containerClassName="pointer-events-none absolute inset-0 bg-transparent"
            colors={dotColors}
            dotSize={3}
            showGradient={false}
          />
        )}
      </motion.div>
      <div className="relative z-10">{children}</div>
    </div>
  );
};
