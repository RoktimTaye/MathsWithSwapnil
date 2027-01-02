"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import gsap from "gsap";

export type CaseCard = {
  title: string;
  category: string;
  image?: string;
  href?: string;
};

export type CaseStackScrollProps = {
  cards: CaseCard[];
  tagline?: [string, string];
  ctaLabel?: string;
  ctaHref?: string;
  countLabel?: string;
  cursorLabel?: string;
  onSelect?: (card: CaseCard, index: number) => void;
  height?: string;
  className?: string;
};

const FACE_W = 1280;
const FACE_H = 800;

export const slotOf = (k: number, roll: number) => k - roll;

export function cardPose(k: number, roll: number, hover: number, lift: number, n: number) {
  const s = slotOf(k, roll);
  let y: number;
  let z: number;
  let rot: number;
  if (s >= 0) {
    y = -s * 0.15 - s * s * 0.003;
    z = -s * 0.15;
    rot = Math.min(s, 1) * 13;
  } else {
    y = -s * 0.75;
    z = -s * 0.04;
    rot = 0;
  }
  if (hover >= 0 && lift > 0) {
    if (k === hover) {
      rot *= 1 - lift;
      y -= lift * 0.1;
      z += lift * 0.08;
    } else if (s < slotOf(hover, roll)) {
      y += lift * 0.62;
    } else {
      y -= lift * 0.05;
    }
  }
  const back = Math.min(13, n);
  const opacity =
    s < -0.6
      ? 0
      : s < 0
        ? Math.max(0, 1 + s / 0.6)
        : s > back - 1.5
          ? Math.max(0, (back - s) / 1.5)
          : 1;
  return { y, z, rot, opacity, slot: s };
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function CaseStackScroll({
  cards,
  tagline,
  ctaLabel,
  ctaHref,
  countLabel,
  cursorLabel = "Open",
  onSelect,
  height = "460px",
  className = "",
}: CaseStackScrollProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const cursorRef = useRef<HTMLDivElement>(null);
  const state = useRef({
    roll: 0,
    target: 0,
    hover: -1,
    lifts: [] as number[],
    ch: 240,
    cw: 360,
    front: 0,
  });
  const [front, setFront] = useState(0);
  const [hover, setHover] = useState(-1);
  const n = cards.length;

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || n === 0) return;
    const st = state.current;
    st.lifts = cards.map((_, i) => st.lifts[i] ?? 0);

    const size = () => {
      const w = root.clientWidth;
      const h = root.clientHeight;
      const narrow = w < 720;
      st.cw = Math.min(narrow ? w * 0.86 : w * 0.46, (h * 0.62 * FACE_W) / FACE_H);
      st.ch = (st.cw * FACE_H) / FACE_W;
      root.style.setProperty("--cs-cw", `${st.cw}px`);
      root.style.setProperty("--cs-ch", `${st.ch}px`);
    };

    const place = () => {
      for (let k = 0; k < n; k++) {
        const el = cardRefs.current[k];
        if (!el) continue;
        const p = cardPose(k, st.roll, st.hover, st.hover >= 0 ? st.lifts[st.hover] : 0, n);
        el.style.transform =
          `translate3d(-50%,${(p.y * st.ch).toFixed(2)}px,${(p.z * st.ch).toFixed(2)}px) ` +
          `rotateX(${(-p.rot).toFixed(2)}deg)`;
        el.style.opacity = p.opacity.toFixed(3);
        el.style.zIndex = String(Math.round(1000 - p.slot * 10));
        el.style.visibility = p.opacity <= 0 ? "hidden" : "visible";
        el.style.setProperty(
          "--cs-shade",
          Math.min(0.24, Math.max(0, (p.slot - 2) * 0.03)).toFixed(3)
        );
      }
    };

    const tick = () => {
      const ease = reduced() ? 1 : 0.09;
      st.roll += (st.target - st.roll) * ease;
      if (Math.abs(st.target - st.roll) < 0.0005) st.roll = st.target;
      for (let k = 0; k < n; k++) {
        const goal = k === st.hover ? 1 : 0;
        st.lifts[k] += (goal - st.lifts[k]) * (reduced() ? 1 : 0.14);
      }
      const f = Math.min(n - 1, Math.max(0, Math.round(st.roll)));
      if (f !== st.front) {
        st.front = f;
        setFront(f);
      }
      place();
    };

    size();
    place();
    const ro = new ResizeObserver(() => {
      size();
      place();
    });
    ro.observe(root);

    let tickerActive = false;
    const startTicker = () => {
      if (tickerActive) return;
      tickerActive = true;
      gsap.ticker.add(tick);
    };
    const stopTicker = () => {
      if (!tickerActive) return;
      tickerActive = false;
      gsap.ticker.remove(tick);
    };

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (entry?.isIntersecting) {
                place();
                startTicker();
              } else {
                stopTicker();
              }
            },
            { threshold: 0 }
          )
        : null;

    if (io) {
      io.observe(root);
    } else {
      startTicker();
    }

    return () => {
      ro.disconnect();
      io?.disconnect();
      stopTicker();
    };
  }, [n, cards]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || n === 0) return;
    const st = state.current;
    let snap = 0;
    let suppressTimer = 0;
    let drag: { id: number; x: number; t: number; moved: boolean } | null = null;

    const clampTarget = (val: number) => Math.min(Math.max(0, n - 1), Math.max(0, val));

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const pageH = root.clientHeight || window.innerHeight || 667;
      const px = e.deltaMode === 1 ? d * 32 : e.deltaMode === 2 ? d * pageH : d;
      const next = clampTarget(st.target + px / 420);
      if (next === st.target) return;
      e.preventDefault();
      st.target = next;
      clearTimeout(snap);
      snap = window.setTimeout(() => {
        st.target = clampTarget(Math.round(st.target));
      }, 160);
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, t: st.target, moved: false };
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (e.pointerType === "mouse" && (e.buttons & 1) === 0) {
        drag = null;
        return;
      }
      const d = drag.x - e.clientX;
      if (!drag.moved && Math.abs(d) > 6) {
        drag.moved = true;
        root.setPointerCapture(e.pointerId);
      }
      if (drag.moved) st.target = clampTarget(drag.t + d / (st.cw * 0.42));
    };

    const suppressNextClick = (c: MouseEvent) => c.stopPropagation();

    const onUp = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (drag.moved) {
        st.target = clampTarget(Math.round(st.target));
        root.addEventListener("click", suppressNextClick, {
          capture: true,
          once: true,
        });
        clearTimeout(suppressTimer);
        suppressTimer = window.setTimeout(() => {
          root.removeEventListener("click", suppressNextClick, { capture: true });
        }, 400);
      }
      drag = null;
    };

    const onCancel = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      drag = null;
    };

    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onCancel);

    const onPageScroll = () => {
      if (drag?.moved) return;
      const rect = root.getBoundingClientRect();
      const vh = window.innerHeight || 667;
      // Compute progress from the first card's visible position (top: 72% inside .cs-root)
      const firstCardCenter = rect.top + rect.height * 0.72;
      const progress = Math.min(1, Math.max(0, (vh * 0.78 - firstCardCenter) / (vh * 0.55)));
      st.target = clampTarget(progress * (n - 1));
    };
    window.addEventListener("scroll", onPageScroll, { passive: true });
    onPageScroll();

    return () => {
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onCancel);
      root.removeEventListener("click", suppressNextClick, { capture: true });
      window.removeEventListener("scroll", onPageScroll);
      clearTimeout(snap);
      clearTimeout(suppressTimer);
    };
  }, [n]);

  const setLift = (k: number) => {
    state.current.hover = k;
    setHover(k);
  };

  const go = (d: number) => {
    const nextIdx = Math.min(Math.max(0, n - 1), Math.max(0, Math.round(state.current.target) + d));
    state.current.target = nextIdx;
    state.current.roll = nextIdx;
    const el = cardRefs.current[nextIdx];
    if (el) {
      el.style.visibility = "visible";
      el.focus({ preventScroll: true });
    }
  };

  const shown = hover >= 0 ? hover : front;
  const card = cards[shown];

  return (
    <div
      ref={rootRef}
      className={`cs-root${hover >= 0 ? " cs-lifting" : ""}${className ? ` ${className}` : ""}`}
      style={{ "--cs-h": height } as CSSProperties}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "PageDown") {
          e.preventDefault();
          go(1);
        } else if (e.key === "ArrowUp" || e.key === "PageUp") {
          e.preventDefault();
          go(-1);
        }
      }}
    >
      <style>{CSS}</style>

      <div className="cs-stage">
        {cards.map((c, k) => {
          const isHeroPortrait = c.image?.includes("swapnil-hero");
          const inner = (
            <span
              className="cs-card-in"
              style={
                isHeroPortrait
                  ? { background: "radial-gradient(circle at 28% 35%, #b80000 0%, #6b0000 100%)" }
                  : undefined
              }
            >
              {c.image ? (
                <img
                  src={c.image}
                  alt={c.title}
                  draggable={false}
                  style={
                    isHeroPortrait
                      ? { objectFit: "contain", objectPosition: "right bottom" }
                      : undefined
                  }
                />
              ) : (
                <span className="cs-fallback">
                  <strong>{c.title}</strong>
                  <span>{c.category}</span>
                </span>
              )}
              <span className="cs-card-caption">
                <strong>{c.title}</strong>
                <span>{c.category}</span>
              </span>
            </span>
          );

          const sharedProps = {
            className: `cs-card${k === hover ? " cs-on" : ""}`,
            "aria-label": `${c.title}, ${c.category}`,
            tabIndex: k === front ? 0 : -1,
            onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setLift(k),
            onPointerLeave: (e: React.PointerEvent) =>
              e.pointerType === "mouse" && state.current.hover === k && setLift(-1),
            onFocus: () => setLift(k),
            onBlur: () => setLift(-1),
          };

          if (c.href) {
            return (
              <Link
                key={`${c.title}-${k}`}
                draggable={false}
                ref={(el) => {
                  cardRefs.current[k] = el;
                }}
                href={c.href}
                {...sharedProps}
                onClick={(e) => {
                  if (hover !== k) {
                    e.preventDefault();
                    setLift(k);
                    return;
                  }
                  onSelect?.(c, k);
                }}
              >
                {inner}
              </Link>
            );
          }

          return (
            <button
              key={`${c.title}-${k}`}
              ref={(el) => {
                cardRefs.current[k] = el;
              }}
              type="button"
              {...sharedProps}
              onClick={() => {
                if (hover !== k) return setLift(k);
                onSelect?.(c, k);
              }}
            >
              {inner}
            </button>
          );
        })}
      </div>

      <div className="cs-label cs-left" aria-live="polite">
        <span className="cs-mono">
          {hover >= 0 ? card?.category : countLabel || `${shown + 1} / ${n}`}
        </span>
        <span className="cs-big">
          {tagline ? `${tagline[0]} ${tagline[1]}` : card?.title}
        </span>
      </div>
      <div className="cs-label cs-right">
        {ctaLabel && ctaHref ? (
          <Link href={ctaHref} className="cs-mono pointer-events-auto underline">
            {ctaLabel}
          </Link>
        ) : (
          <span className="cs-mono">Swipe or scroll</span>
        )}
      </div>

      <div ref={cursorRef} className="cs-cursor" aria-hidden="true">
        <span>{cursorLabel}</span>
      </div>
    </div>
  );
}

const CSS = `
.cs-root{position:relative;height:var(--cs-h);min-height:380px;width:100%;overflow:hidden;background:transparent;color:var(--color-collage-ink,var(--color-ink));font-family:var(--font-body);container:cs/inline-size;user-select:none;-webkit-user-select:none}
.cs-root img{max-width:none}
.cs-stage{position:absolute;inset:0;perspective:1100px;perspective-origin:50% 0%;touch-action:pan-y pinch-zoom}
.cs-card{position:absolute;left:50%;top:72%;width:var(--cs-cw);height:var(--cs-ch);margin-top:calc(var(--cs-ch) / -2);padding:0;border:var(--rule-hair) solid var(--color-collage-rule,var(--color-rule-2));border-radius:var(--radius-sm);overflow:hidden;background:var(--color-collage-card,var(--color-surface-card));cursor:pointer;transform-origin:50% 50%;backface-visibility:hidden;will-change:transform;outline:none;box-shadow:0 -1px 0 rgb(0 0 0 / .08),0 18px 36px -18px rgb(0 0 0 / .45)}
.cs-card::after{content:"";position:absolute;inset:0;background:#000;opacity:var(--cs-shade,0);pointer-events:none;transition:opacity .2s}
.cs-card:focus-visible{outline:2px solid var(--color-accent);outline-offset:4px}
.cs-card-in{position:absolute;inset:0;overflow:hidden;display:block}
.cs-card-in img{width:100%;height:100%;object-fit:cover;object-position:center;display:block}
.cs-card-caption{position:absolute;left:0;right:0;bottom:0;padding:12px 14px;background:linear-gradient(180deg,transparent,rgb(6 6 8 / .84));color:#faf7f7;display:flex;flex-direction:column;gap:2px;text-align:left}
.cs-card-caption strong{font-size:14px;font-weight:700;line-height:1.2}
.cs-card-caption span{font-size:11px;opacity:.82}
.cs-fallback{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:20px;background:var(--color-accent);color:var(--color-accent-ink);text-align:center}
.cs-fallback strong{font-size:18px;font-weight:700}
.cs-fallback span{font-size:12px;opacity:.85;margin-top:4px}
.cs-label{position:absolute;top:8px;display:flex;flex-direction:column;gap:2px;pointer-events:none;z-index:20}
.cs-left{left:4px}
.cs-right{right:4px;text-align:right}
.cs-big{font-size:14px;font-weight:700;letter-spacing:-.01em;line-height:1.2;color:var(--color-collage-ink,var(--color-ink))}
.cs-mono{font-size:10px;letter-spacing:.05em;text-transform:uppercase;line-height:1.4;color:var(--color-collage-muted,var(--color-muted))}
.cs-cursor{display:none}
@media (prefers-reduced-motion: reduce){
  .cs-card::after{transition:none}
}
`;
