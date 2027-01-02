"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

export function LoaderThree({ className }: { className?: string }) {
  const reduceMotion = useReducedMotion();
  const mounted = React.useSyncExternalStore(emptySubscribe, () => true, () => false);
  const shouldAnimate = mounted && !reduceMotion;
  const shouldReduce = !shouldAnimate;

  const draw = shouldReduce
    ? {}
    : {
        initial: { pathLength: 0, fillOpacity: 0 },
        animate: {
          pathLength: [0, 1, 1],
          fillOpacity: [0, 0.15, 1],
        },
        transition: {
          duration: 1.8,
          ease: "easeInOut" as const,
          repeat: Infinity,
          repeatType: "reverse" as const,
        },
      };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="Loading"
      className={cn("h-14 w-14 text-[var(--color-ink)]", className)}
    >
      {/* Top-left minus key */}
      <motion.rect
        x="10"
        y="10"
        width="20"
        height="20"
        rx="4"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="currentColor"
        {...draw}
      />
      <motion.path
        d="M15.5 20h9"
        stroke="var(--color-paper)"
        strokeWidth="2.8"
        strokeLinecap="round"
        initial={shouldReduce ? false : { pathLength: 0 }}
        animate={shouldReduce ? undefined : { pathLength: 1 }}
        transition={{
          duration: 1.8,
          ease: "easeInOut",
          repeat: Infinity,
          repeatType: "reverse",
        }}
      />

      {/* Bottom-left plus key */}
      <motion.rect
        x="10"
        y="34"
        width="20"
        height="20"
        rx="4"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="currentColor"
        {...draw}
      />
      <motion.path
        d="M15.5 44h9M20 39.5v9"
        stroke="var(--color-paper)"
        strokeWidth="2.8"
        strokeLinecap="round"
        initial={shouldReduce ? false : { pathLength: 0 }}
        animate={shouldReduce ? undefined : { pathLength: 1 }}
        transition={{
          duration: 1.8,
          ease: "easeInOut",
          repeat: Infinity,
          repeatType: "reverse",
        }}
      />

      {/* Right equals tall key */}
      <motion.rect
        x="34"
        y="10"
        width="20"
        height="44"
        rx="4"
        stroke="#ff0000"
        strokeWidth="2.5"
        fill="#ff0000"
        {...draw}
      />
      <motion.path
        d="M39.5 28.5h9M39.5 35.5h9"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinecap="round"
        initial={shouldReduce ? false : { pathLength: 0 }}
        animate={shouldReduce ? undefined : { pathLength: 1 }}
        transition={{
          duration: 1.8,
          ease: "easeInOut",
          repeat: Infinity,
          repeatType: "reverse",
        }}
      />
    </svg>
  );
}
