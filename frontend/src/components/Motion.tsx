'use client';

import { useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { usePathname } from 'next/navigation';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function Motion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useGSAP(() => {
    const media = gsap.matchMedia();

    media.add(
      {
        reduced: '(prefers-reduced-motion: reduce)',
        desktop: '(min-width: 769px) and (prefers-reduced-motion: no-preference)',
        mobile: '(max-width: 768px) and (prefers-reduced-motion: no-preference)'
      },
      (context) => {
        const conditions = context.conditions as { reduced: boolean; desktop: boolean; mobile: boolean };
        if (conditions.reduced) return;

        const distance = conditions.mobile ? 16 : 26;
        const duration = conditions.mobile ? 0.48 : 0.72;

        // 1. Sticky header scroll progress bar
        const progressBar = document.querySelector<HTMLElement>('[data-scroll-progress]');
        if (progressBar) {
          gsap.fromTo(
            progressBar,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: document.documentElement,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 0.15
              }
            }
          );
        }

        // 2. Hero staggered entrance + bounding-box pop + corner handle pulse
        const hero = root.current?.querySelector('[data-story-hero]');
        const heroItems = hero?.querySelectorAll<HTMLElement>('[data-hero-reveal], [data-story-title], [data-story-copy], [data-story-cta]');
        const heroMedia = hero?.querySelector<HTMLElement>('[data-story-media]');
        const selectBoxes = root.current?.querySelectorAll<HTMLElement>('.shery-select-box');
        const corners = root.current?.querySelectorAll<HTMLElement>('.shery-select-box .corner');

        if (heroItems?.length) {
          gsap.fromTo(
            heroItems,
            { autoAlpha: 0, y: distance },
            {
              autoAlpha: 1,
              y: 0,
              duration,
              stagger: conditions.mobile ? 0.05 : 0.08,
              ease: 'power3.out',
              clearProps: 'opacity,visibility,transform'
            }
          );
        }

        if (selectBoxes?.length) {
          gsap.from(selectBoxes, {
            scale: 0.9,
            duration: 0.6,
            delay: 0.25,
            ease: 'back.out(1.8)',
            clearProps: 'transform'
          });
        }

        if (corners?.length && conditions.desktop) {
          gsap.to(corners, {
            scale: 1.35,
            duration: 1.4,
            repeat: -1,
            yoyo: true,
            stagger: 0.15,
            ease: 'sine.inOut'
          });
        }

        if (heroMedia) {
          gsap.fromTo(
            heroMedia,
            { clipPath: 'inset(0 0 100% 0)', y: 20 },
            {
              clipPath: 'inset(0 0 0% 0)',
              y: 0,
              duration: conditions.mobile ? 0.65 : 0.95,
              delay: conditions.mobile ? 0.08 : 0.18,
              ease: 'power3.inOut',
              clearProps: 'clipPath,transform'
            }
          );
        }

        // 3. ScrollTrigger reveals — animate smoothly on both scroll down and scroll up
        const revealSections = root.current?.querySelectorAll<HTMLElement>('[data-story-step], [data-motion]') ?? [];
        revealSections.forEach((section) => {
          const childrenTargets = section.querySelectorAll<HTMLElement>('[data-story-child]');
          const targets = childrenTargets.length ? Array.from(childrenTargets) : [section];
          const tween = gsap.fromTo(
            targets,
            { y: distance, opacity: 0.12 },
            {
              y: 0,
              opacity: 1,
              duration,
              stagger: conditions.mobile ? 0.05 : 0.075,
              ease: 'power3.out',
              paused: true
            }
          );

          const st = ScrollTrigger.create({
            trigger: section,
            start: conditions.mobile ? 'top 95%' : 'top 88%',
            end: 'bottom 8%',
            onEnter: () => tween.play(),
            onLeave: () => tween.reverse(),
            onEnterBack: () => tween.play(),
            onLeaveBack: () => tween.reverse()
          });

          if (st.isActive || section.getBoundingClientRect().top < window.innerHeight * 0.9) {
            tween.progress(1);
          }
        });

        // 4. Desktop closing floating cards parallax + magnetic CTA + 3D perspective card tilt
        if (conditions.desktop) {
          root.current?.querySelectorAll<HTMLElement>('[data-float-card]').forEach((card, idx) => {
            gsap.to(card, {
              y: idx % 2 === 0 ? -36 : 36,
              ease: 'none',
              scrollTrigger: {
                trigger: '.shery-closing',
                start: 'top bottom',
                end: 'bottom top',
                scrub: true
              }
            });
          });

          const cleanups: Array<() => void> = [];

          root.current?.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((btn) => {
            const xTo = gsap.quickTo(btn, 'x', { duration: 0.3, ease: 'power3.out' });
            const yTo = gsap.quickTo(btn, 'y', { duration: 0.3, ease: 'power3.out' });
            const onMove = (e: MouseEvent) => {
              const rect = btn.getBoundingClientRect();
              xTo((e.clientX - (rect.left + rect.width / 2)) * 0.2);
              yTo((e.clientY - (rect.top + rect.height / 2)) * 0.24);
            };
            const onLeave = () => {
              xTo(0);
              yTo(0);
            };
            btn.addEventListener('mousemove', onMove);
            btn.addEventListener('mouseleave', onLeave);
            cleanups.push(() => {
              btn.removeEventListener('mousemove', onMove);
              btn.removeEventListener('mouseleave', onLeave);
            });
          });

          root.current?.querySelectorAll<HTMLElement>('[data-tilt-card]').forEach((card) => {
            gsap.set(card, { transformPerspective: 900, transformStyle: 'preserve-3d' });
            const rxTo = gsap.quickTo(card, 'rotationX', { duration: 0.35, ease: 'power2.out' });
            const ryTo = gsap.quickTo(card, 'rotationY', { duration: 0.35, ease: 'power2.out' });
            const onMove = (e: MouseEvent) => {
              const rect = card.getBoundingClientRect();
              const px = (e.clientX - rect.left) / rect.width - 0.5;
              const py = (e.clientY - rect.top) / rect.height - 0.5;
              ryTo(px * 6);
              rxTo(py * -5);
            };
            const onLeave = () => {
              rxTo(0);
              ryTo(0);
            };
            card.addEventListener('mousemove', onMove);
            card.addEventListener('mouseleave', onLeave);
            cleanups.push(() => {
              card.removeEventListener('mousemove', onMove);
              card.removeEventListener('mouseleave', onLeave);
            });
          });

          root.current
            ?.querySelectorAll<HTMLElement>('.course-card, .shery-course-card, .shery-pillar-card')
            .forEach((card) => {
              const onSpotMove = (e: MouseEvent) => {
                const rect = card.getBoundingClientRect();
                card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                card.style.setProperty('--my', `${e.clientY - rect.top}px`);
              };
              card.addEventListener('mousemove', onSpotMove);
              cleanups.push(() => card.removeEventListener('mousemove', onSpotMove));
            });

          return () => {
            cleanups.forEach((fn) => fn());
          };
        }
      }
    );

    return () => media.revert();
  }, { scope: root, dependencies: [pathname], revertOnUpdate: true });

  return <div ref={root}>{children}</div>;
}
