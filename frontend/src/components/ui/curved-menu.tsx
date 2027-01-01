"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useIsPresent, useMotionValue, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

export interface CurvedNavItem {
  heading: string;
  href: string;
  subheading?: string;
}

interface NavLinkProps extends CurvedNavItem {
  setIsActive: (isActive: boolean) => void;
  index: number;
}

interface CurvedMenuDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navItems: CurvedNavItem[];
  footer?: React.ReactNode;
  brandLabel?: string;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
  menuRef?: React.RefObject<HTMLDivElement | null>;
}

const EASE_CURVE = [0.76, 0, 0.24, 1] as const;

const MENU_SLIDE_ANIMATION = {
  initial: { x: "calc(100% + 100px)" },
  enter: { x: "0", transition: { duration: 0.72, ease: EASE_CURVE } },
  exit: {
    x: "calc(100% + 100px)",
    transition: { duration: 0.65, ease: EASE_CURVE },
  },
};

const NavLink: React.FC<NavLinkProps> = ({ heading, href, setIsActive, index }) => {
  const ref = useRef<HTMLAnchorElement | null>(null);
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const isExternal = href.startsWith("http");

  return (
    <motion.div
      initial="initial"
      whileHover={reduceMotion ? undefined : "whileHover"}
      className="group relative flex items-center justify-between border-b border-white/25 py-3.5 transition-colors duration-300 md:py-5"
    >
      <Link
        ref={ref}
        href={href}
        onClick={() => setIsActive(false)}
        onMouseMove={handleMouseMove}
        {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="flex w-full items-baseline justify-between gap-3 text-[var(--color-accent-ink)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-accent-ink)]"
      >
        <div className="relative flex items-baseline">
          <span className="mr-3 text-sm font-medium opacity-80 num">
            {String(index).padStart(2, "0")}
          </span>
          <motion.span
            variants={
              reduceMotion
                ? undefined
                : {
                    initial: { x: 0 },
                    whileHover: { x: -8 },
                  }
            }
            transition={{
              type: "spring",
              staggerChildren: 0.035,
              delayChildren: 0.05,
            }}
            className="relative z-10 block font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--color-accent-ink)] sm:text-3xl"
          >
            {heading.split("").map((letter, i) => (
              <motion.span
                key={`${index}-${i}`}
                variants={
                  reduceMotion
                    ? undefined
                    : {
                        initial: { x: 0 },
                        whileHover: { x: 8 },
                      }
                }
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                className="inline-block"
              >
                {letter === " " ? "\u00A0" : letter}
              </motion.span>
            ))}
          </motion.span>
        </div>
      </Link>
    </motion.div>
  );
};

const Curve: React.FC = () => {
  const [height, setHeight] = useState(844);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const update = () => setHeight(window.innerHeight || 844);
    update();
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  if (reduceMotion) return null;

  const initialPath = `M100 0 L200 0 L200 ${height} L100 ${height} Q-100 ${height / 2} 100 0`;
  const targetPath = `M100 0 L200 0 L200 ${height} L100 ${height} Q100 ${height / 2} 100 0`;

  const curve = {
    initial: { d: initialPath },
    enter: {
      d: targetPath,
      transition: { duration: 0.9, ease: EASE_CURVE },
    },
    exit: {
      d: initialPath,
      transition: { duration: 0.65, ease: EASE_CURVE },
    },
  };

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 -left-[99px] h-full w-[100px] stroke-none"
      style={{ fill: "var(--color-accent)" }}
    >
      <motion.path variants={curve} initial="initial" animate="enter" exit="exit" />
    </svg>
  );
};

function DrawerPanel({
  menuRef,
  reduceMotion,
  brandLabel,
  onOpenChange,
  triggerRef,
  navItems,
  footer,
}: {
  menuRef?: React.RefObject<HTMLDivElement | null>;
  reduceMotion: boolean | null;
  brandLabel: string;
  onOpenChange: (open: boolean) => void;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
  navItems: CurvedNavItem[];
  footer?: React.ReactNode;
}) {
  const isPresent = useIsPresent();

  return (
    <motion.div
      ref={menuRef}
      key="curved-menu-drawer"
      id="site-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Main menu"
      aria-hidden={!isPresent || undefined}
      inert={!isPresent ? true : undefined}
      variants={reduceMotion ? undefined : MENU_SLIDE_ANIMATION}
      initial={reduceMotion ? { opacity: 0 } : "initial"}
      animate={reduceMotion ? { opacity: 1 } : "enter"}
      exit={reduceMotion ? { opacity: 0 } : "exit"}
      className="fixed inset-y-0 right-0 z-[var(--z-modal)] w-screen max-w-md bg-[var(--color-accent)] text-[var(--color-accent-ink)] shadow-2xl"
    >
      <Curve />
      <div className="relative z-10 flex h-[100dvh] flex-col justify-between overflow-y-auto px-6 pb-8 pt-5 sm:px-10">
        <div>
          <div className="flex min-h-[52px] items-center justify-between border-b border-white/25 pb-3">
            <span className="text-sm font-semibold tracking-tight">{brandLabel}</span>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                triggerRef?.current?.focus();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[var(--color-accent-ink)] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent-ink)]"
            >
              <span>Close</span>
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile navigation" className="mt-4">
            {navItems.map((item, index) => (
              <NavLink
                key={item.href}
                {...item}
                setIsActive={onOpenChange}
                index={index + 1}
              />
            ))}
          </nav>
        </div>

        {footer ? (
          <div className="mt-6 border-t border-white/25 pt-4">{footer}</div>
        ) : null}
      </div>
    </motion.div>
  );
}

export function CurvedMenuDrawer({
  open,
  onOpenChange,
  navItems,
  footer,
  brandLabel = "Maths With Swapnil",
  triggerRef,
  menuRef,
}: CurvedMenuDrawerProps) {
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait">
      {open ? (
        <DrawerPanel
          menuRef={menuRef}
          reduceMotion={reduceMotion}
          brandLabel={brandLabel}
          onOpenChange={onOpenChange}
          triggerRef={triggerRef}
          navItems={navItems}
          footer={footer}
        />
      ) : null}
    </AnimatePresence>
  );
}

export default CurvedMenuDrawer;
