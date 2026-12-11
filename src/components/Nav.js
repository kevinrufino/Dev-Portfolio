import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  goToSection,
  SECTIONS,
  documentTop,
  revealStart,
} from '../utils/navigateToSection.js';
import ArrowBackUpIcon from './ArrowBackUpIcon.js';
import { onFrame } from '../utils/frameLoop.js';

/**
 * home / work / connect — three states per item (plain text, hovered
 * squircle, selected squircle) plus a liquid-UI micro interaction: an
 * invisible spring-follower blob and the measured item pills all live in one
 * SVG goo-filtered layer, so the follower bulges/bridges into a pill as the
 * pointer approaches instead of just fading in.
 *
 * The whole nav sits in mix-blend-mode: difference — white pills/follower
 * and black knockout text keep every state legible over both the acid
 * background and the ultra name pile, no per-section palette needed.
 */

// `key` addresses a section; the element it resolves to is SECTIONS[key].
// No URLs here on purpose — see utils/navigateToSection.js.
const NAV_LINKS = [
  { label: 'home', key: 'home' },
  { label: 'work', key: 'work' },
  { label: 'connect', key: 'contact' },
];

const GOO_PAD = 90;
const GOO_SIGMA = 7;
const FOLLOWER_SIZE = 24;
const FOLLOWER_RANGE = 300;
const FOLLOWER_TINT = '#ffd9f2';
const HOVER_PILL_TINT = '#d9e6ff';
const ACTIVE_PILL_FILL = '#ffffff';
// Fixed-height selected pill, vertically centered in the item box, so it reads
// as a compact rounded chip rather than filling the link's full padded height.
const ACTIVE_PILL_HEIGHT = 36;
const ACTIVE_TEXT = '#000000';
const HOVER_TEXT = '#1e1e1e';

const GooeyNavFilter = ({ id }) => (
  <svg aria-hidden='true' width='0' height='0' style={{ position: 'absolute' }}>
    <defs>
      <filter
        id={id}
        x='-25%'
        y='-25%'
        width='150%'
        height='150%'
        colorInterpolationFilters='sRGB'
      >
        <feGaussianBlur
          in='SourceGraphic'
          stdDeviation={GOO_SIGMA}
          result='nb'
        />
        <feColorMatrix
          in='nb'
          type='matrix'
          values='1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -7'
        />
      </filter>
    </defs>
  </svg>
);

GooeyNavFilter.propTypes = {
  id: PropTypes.string.isRequired,
};

const HomeNav = ({ setCursor }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const navRef = useRef(null);
  const followerRef = useRef(null);
  const linkRefs = useRef([]);
  const slideTimerRef = useRef(null);
  const pointerRef = useRef({
    px: 0,
    py: 0,
    tx: 0,
    ty: 0,
    vx: 0,
    vy: 0,
    near: 0,
    targetNear: 0,
    primed: false,
  });

  const [rects, setRects] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hotIndex, setHotIndex] = useState(-1);
  const [sliding, setSliding] = useState(false);
  const [shown, setShown] = useState(false);

  const filterId = useMemo(
    () => `nav-goo-${Math.random().toString(36).slice(2)}`,
    [],
  );

  useEffect(() => {
    const measure = () => {
      const nav = navRef.current;
      if (!nav) return;
      const navBox = nav.getBoundingClientRect();
      setRects(
        linkRefs.current.map(el => {
          if (!el) return { x: 0, y: 0, w: 0, h: 0 };
          const r = el.getBoundingClientRect();
          return {
            x: r.left - navBox.left,
            y: r.top - navBox.top,
            w: r.width,
            h: r.height,
          };
        }),
      );
    };
    requestAnimationFrame(measure);
    document.fonts?.ready.then(() => requestAnimationFrame(measure));
    window.addEventListener('resize', measure);

    // Active item follows scroll position; shown once the hero has scrolled
    // into the intro (~55% of the fold), hidden (and unclickable) on the hero.
    // Compared against DOCUMENT positions, not viewport rects. Two sections
    // lie about their rect: the intro is sticky, so it reports top 0 for as
    // long as it is pinned, and the footer is fixed, so it reports the same
    // box at every scroll position — which made "connect" look active from the
    // moment the page loaded.
    const onScroll = () => {
      const line = window.scrollY + window.innerHeight * 0.38;
      const works = document.getElementById(SECTIONS.work);
      const worksTop = works ? documentTop(works) : Infinity;
      const contactTop = revealStart();
      const idx = line >= contactTop ? 2 : line >= worksTop ? 1 : 0;
      setActiveIndex(prev => {
        if (idx === prev) return prev;
        setSliding(true);
        clearTimeout(slideTimerRef.current);
        slideTimerRef.current = setTimeout(() => setSliding(false), 520);
        return idx;
      });
      // The nav hides on the hero, not on the top of the page. Once the hero
      // has collapsed there is no hero to hide from, so it shows immediately —
      // keying off scroll alone kept it hidden through the first half of the
      // intro, which by then is the top of the document.
      const hero = document.getElementById('home');
      const heroGone = !hero || hero.offsetHeight === 0;
      // Measured against the hero's own height, not a viewport fraction: the
      // hero is a viewport PLUS the shrink runway, and the nav belongs to the
      // page below it rather than to the runway.
      setShown(heroGone || window.scrollY >= hero.offsetHeight * 0.55);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Follower blob: tracks the pointer and ramps up size/opacity as it nears
    // the nav, so it appears (and starts merging into pills via the goo
    // filter) well before the cursor actually arrives.
    //
    // Tracks rather than chases. On a spring it overshot every direction
    // change and swung past the pills and back, which read as the blob having
    // its own ideas. And mouse only: a tap fires one pointermove, which used
    // to prime the blob and leave it parked on the page as a stray dot.
    const reduce =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.matchMedia('(pointer: fine)').matches === false;
    const p = pointerRef.current;
    const onMove = e => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const nav = navRef.current;
      if (!nav) return;
      const navBox = nav.getBoundingClientRect();
      p.tx = e.clientX - navBox.left;
      p.ty = e.clientY - navBox.top;
      const dx = Math.max(navBox.left - e.clientX, 0, e.clientX - navBox.right);
      const dy = Math.max(navBox.top - e.clientY, 0, e.clientY - navBox.bottom);
      const d = Math.hypot(dx, dy);
      p.targetNear = d >= FOLLOWER_RANGE ? 0 : 1 - d / FOLLOWER_RANGE;
      if (!p.primed) {
        p.primed = true;
        p.px = p.tx;
        p.py = p.ty;
      }
    };
    // The last values written, so a blob at rest costs no style writes: the
    // eases converge, and re-assigning an identical transform still dirties
    // the element's style every frame.
    let drawnTransform = '';
    let drawnOpacity = '';
    const loop = () => {
      p.px += (p.tx - p.px) * 0.34;
      p.py += (p.ty - p.py) * 0.34;
      p.near += (p.targetNear - p.near) * 0.13;
      const el = followerRef.current;
      if (el && p.primed) {
        const transform = `translate3d(${(p.px - FOLLOWER_SIZE / 2 + GOO_PAD).toFixed(2)}px, ${(
          p.py -
          FOLLOWER_SIZE / 2 +
          GOO_PAD
        ).toFixed(2)}px, 0) scale(${(0.55 + 0.45 * p.near).toFixed(3)})`;
        const opacity = Math.min(1, 0.25 + p.near * 1.35).toFixed(3);
        if (transform !== drawnTransform) {
          el.style.transform = transform;
          drawnTransform = transform;
        }
        if (opacity !== drawnOpacity) {
          el.style.opacity = opacity;
          drawnOpacity = opacity;
        }
      }
    };
    let leaveLoop = () => {};
    if (!reduce) {
      window.addEventListener('pointermove', onMove, { passive: true });
      leaveLoop = onFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      leaveLoop();
      clearTimeout(slideTimerRef.current);
    };
  }, []);

  const activeRect = rects[activeIndex];
  const activePillStyle = {
    position: 'absolute',
    left: activeRect ? activeRect.x + GOO_PAD : GOO_PAD,
    top: activeRect
      ? activeRect.y + GOO_PAD + (activeRect.h - ACTIVE_PILL_HEIGHT) / 2
      : GOO_PAD,
    width: activeRect ? activeRect.w : 0,
    height: ACTIVE_PILL_HEIGHT,
    borderRadius: 9,
    background: ACTIVE_PILL_FILL,
    transformOrigin: '50% 50%',
    opacity: activeRect ? 1 : 0,
    transform: sliding ? 'scaleY(0.86)' : 'scaleY(1)',
    transition:
      'left 520ms cubic-bezier(.5,0,.18,1), width 520ms cubic-bezier(.5,0,.18,1), top 520ms cubic-bezier(.5,0,.18,1), height 300ms ease, transform 260ms ease, opacity 200ms ease',
  };

  const navColor = i =>
    i === activeIndex ? ACTIVE_TEXT : i === hotIndex ? HOVER_TEXT : '#ffffff';

  return (
    <nav
      ref={navRef}
      className='fixed top-4 left-4 z-20'
      style={{
        mixBlendMode: 'difference',
        opacity: shown ? 1 : 0,
        transform: shown ? 'translateY(0)' : 'translateY(-14px)',
        pointerEvents: shown ? 'auto' : 'none',
        transition:
          'opacity 420ms cubic-bezier(.22,.8,.2,1), transform 520ms cubic-bezier(.22,.9,.24,1)',
      }}
      onMouseEnter={() => setCursor('')}
    >
      <GooeyNavFilter id={filterId} />

      <div
        aria-hidden='true'
        style={{
          position: 'absolute',
          inset: -GOO_PAD,
          pointerEvents: 'none',
          filter: `url(#${filterId})`,
        }}
      >
        <div style={activePillStyle} />
        {rects.map((r, i) => {
          const hover = i !== activeIndex && i === hotIndex;
          const inset = 5;
          return (
            <div
              key={NAV_LINKS[i].label}
              style={{
                position: 'absolute',
                left: r.x + GOO_PAD + inset,
                top: r.y + GOO_PAD + inset,
                width: r.w - inset * 2,
                height: r.h - inset * 2,
                borderRadius: 6,
                background: HOVER_PILL_TINT,
                transformOrigin: '50% 50%',
                opacity: hover ? 1 : 0,
                transform: hover ? 'scaleY(0.9)' : 'scale(0.66)',
                transition:
                  'opacity 200ms cubic-bezier(.22,.8,.2,1), transform 340ms cubic-bezier(.22,1.02,.28,1)',
              }}
            />
          );
        })}
        <div
          ref={followerRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: FOLLOWER_SIZE,
            height: FOLLOWER_SIZE,
            borderRadius: Math.round(FOLLOWER_SIZE * 0.28),
            background: FOLLOWER_TINT,
            transform: 'translate3d(-9999px, -9999px, 0)',
            opacity: 0,
            willChange: 'transform, opacity',
          }}
        />
      </div>

      <ul className='relative flex items-center gap-0.5 list-none m-0 p-0 font-geistSquare font-bold text-[22px] leading-none text-white'>
        {NAV_LINKS.map((link, i) => (
          <li key={link.label}>
            <button
              type='button'
              ref={el => {
                linkRefs.current[i] = el;
              }}
              onClick={() => goToSection(navigate, pathname, link.key)}
              className='block border-0 bg-transparent px-5 py-3 font-[inherit] text-[inherit] tracking-[0.02em] transition-colors duration-200'
              style={{ color: navColor(i) }}
              onMouseEnter={() => setHotIndex(i)}
              onMouseLeave={() => setHotIndex(-1)}
            >
              {link.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};

HomeNav.propTypes = {
  setCursor: PropTypes.func.isRequired,
};

const ProjectBackNav = ({ setCursor }) => {
  const iconRef = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <nav
      aria-label='Project navigation'
      className='fixed top-4 left-4 z-20 mix-blend-difference'
      onMouseEnter={() => setCursor('')}
    >
      {/* The destination travels as router state like every other nav item —
          `/#projects` left the section in the address bar, so a reload after
          coming back landed the reader in the middle of the page. */}
      <button
        type='button'
        onClick={() => goToSection(navigate, pathname, 'work')}
        aria-label='Back to projects'
        className='flex h-12 w-12 items-center justify-center border-0 bg-transparent text-white transition-transform duration-200 hover:-translate-x-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'
        onFocus={() => iconRef.current?.startAnimation()}
        onBlur={() => iconRef.current?.stopAnimation()}
      >
        <ArrowBackUpIcon ref={iconRef} size={34} className='h-full w-full' />
      </button>
    </nav>
  );
};

ProjectBackNav.propTypes = {
  setCursor: PropTypes.func.isRequired,
};

export const NavBar = ({ setCursor }) => {
  const { pathname } = useLocation();
  const isProjectPage = pathname.startsWith('/projects/');

  return isProjectPage ? (
    <ProjectBackNav setCursor={setCursor} />
  ) : (
    <HomeNav setCursor={setCursor} />
  );
};

NavBar.propTypes = {
  setCursor: PropTypes.func.isRequired,
};
