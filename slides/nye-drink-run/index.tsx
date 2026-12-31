import { type DesignSystem, type Page, type SlideMeta, useIsActivePage } from '@open-slide/core';
import joinQr from './assets/join-qr.svg';
import mapRun from './assets/map-run.svg';
import mapFinal from './assets/map-final.svg';
import mapWalk from './assets/map-walk.svg';
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

export const design: DesignSystem = {
  palette: { bg: '#090d1f', text: '#fff6e0', accent: '#ff7a1a' },
  fonts: {
    display: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
    body: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
  },
  typeScale: { hero: 300, body: 38 },
  radius: 28,
};

const ORANGE = '#ff7a1a';
const GREEN = '#19d68a';
const RED = '#ff3b4e';
const BLUE = '#3aa0ff';
const YELLOW = '#ffc52e';
const INK = '#10131f';
const PANEL = '#121934';
const MUTED = '#b3bbd6';

const PAN_MS = 1150;
const PAN_EASE = 'cubic-bezier(0.65, 0, 0.2, 1)';
const OUT = 'cubic-bezier(0.2, 0.9, 0.2, 1)';
const ARRIVE = 0.6; // seconds into the pan when a board starts to light up

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@500;900&display=swap';
const FONT_ID = 'osd-webfont-nye-drink-run';
const STYLE_ID = 'osd-styles-nye-drink-run';
const css = `
@property --nye-a { syntax: '<number>'; inherits: true; initial-value: 7 }
@keyframes nye-up { from { opacity: 0; transform: translateY(60px) } }
@keyframes nye-drop { 0% { opacity: 0; transform: translateY(-420px) rotate(-7deg) } 60% { opacity: 1; transform: translateY(18px) rotate(2deg) } 80% { transform: translateY(-8px) rotate(-1deg) } }
@keyframes nye-pop { 0% { opacity: 0; transform: scale(0) } 65% { opacity: 1; transform: scale(1.2) } }
@keyframes nye-stamp { 0% { opacity: 0; transform: rotate(-14deg) scale(4) } 70% { opacity: 1; transform: rotate(-14deg) scale(0.92) } }
@keyframes nye-ignite { 0%, 12% { opacity: 0.06 } 14% { opacity: 1 } 20% { opacity: 0.15 } 34% { opacity: 0.1 } 36% { opacity: 1 } 44% { opacity: 0.35 } 50%, 100% { opacity: 1 } }
@keyframes nye-buzz { 0%, 91%, 95%, 100% { opacity: 1 } 93% { opacity: 0.35 } }
@keyframes nye-arrow { 0% { opacity: 0; transform: rotateY(90deg) } 60% { opacity: 1; transform: rotateY(-22deg) } 80% { transform: rotateY(10deg) } }
@keyframes nye-leg { from { transform: rotate(calc(var(--nye-a) * -1deg)) } to { transform: rotate(calc(var(--nye-a) * 1deg)) } }
@keyframes nye-hop { from { transform: translateY(0) } to { transform: translateY(calc(var(--nye-a) * -0.6px)) } }
@keyframes nye-sway { from { transform: rotate(calc(var(--drunk) * -1deg)) } to { transform: rotate(calc(var(--drunk) * 1deg)) } }
@keyframes nye-route { from { stroke-dashoffset: 1 } }
@keyframes nye-travel { from { offset-distance: 0% } }
@keyframes nye-pin { 0% { opacity: 0; transform: translateY(-160px) } 60% { opacity: 1; transform: translateY(8px) } }
@keyframes nye-door { from { transform: translateX(0) } }
@keyframes nye-flip { from { opacity: 0; transform: rotateY(-90deg) } }
@keyframes nye-point { from { opacity: 0; transform: rotate(-90deg) scale(0.3) } }
@keyframes nye-shiver { from { transform: translateX(-4px) } to { transform: translateX(4px) } }
@keyframes nye-shrink { from { transform: scaleX(1) } }
@keyframes nye-count { 0% { opacity: 0; transform: scale(2.2) } 25%, 70% { opacity: 1; transform: scale(1) } 100% { opacity: 0; transform: scale(0.7) } }
@media (prefers-reduced-motion: reduce) { [data-nye] { animation: none !important } }
`;
if (typeof document !== 'undefined') {
  let link = document.getElementById(FONT_ID) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = FONT_ID;
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.href !== FONT_HREF) link.href = FONT_HREF;
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  if (style.textContent !== css) style.textContent = css;
}

const reduced = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// True only for the board the audience has just arrived at.
const Live = createContext(false);
// Seconds before entrances begin: the pan on arrival, nothing when a demo replays.
const Lead = createContext(ARRIVE);

type FxProps = {
  children?: ReactNode;
  name: string;
  delay?: number;
  dur?: number;
  ease?: string;
  style?: CSSProperties;
};

const Fx = ({ children, name, delay = 0, dur = 0.7, ease = OUT, style }: FxProps) => {
  const live = useContext(Live);
  const lead = useContext(Lead);
  return (
    <div data-nye="" style={{ ...style, animation: live ? `${name} ${dur}s ${ease} ${lead + delay}s backwards` : undefined }}>
      {children}
    </div>
  );
};

// Loops take their phase from the wall clock, so remounting on a page change never makes them jump.
const Loop = ({
  children,
  name,
  dur,
  shift = 0,
  alternate,
  ease = 'ease-in-out',
  style,
}: FxProps & { dur: number; shift?: number; alternate?: boolean }) => {
  const live = useIsActivePage();
  const [phase] = useState(() => (typeof performance === 'undefined' ? 0 : performance.now() / 1000));
  const cycle = alternate ? dur * 2 : dur;
  return (
    <div
      data-nye=""
      style={{
        ...style,
        animation: live
          ? `${name} ${dur}s ${ease} ${-((phase + shift) % cycle)}s infinite ${alternate ? 'alternate' : 'normal'}`
          : undefined,
      }}
    >
      {children}
    </div>
  );
};

const glow = (c: string, s = 1): CSSProperties => ({
  color: '#fffaf0',
  textShadow: `0 0 ${6 * s}px ${c}, 0 0 ${20 * s}px ${c}, 0 0 ${52 * s}px ${c}, 0 0 ${100 * s}px ${c}`,
});
const tube = (c: string): CSSProperties => ({
  border: `6px solid ${c}`,
  boxShadow: `0 0 26px ${c}99, inset 0 0 26px ${c}55`,
});

/* ---------- Scenery ---------- */

const LAST = 17;
const FAR = 105;
const MID = 320;

const seeded = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const SKYLINE = Array.from({ length: 48 }, (_, i) => ({ x: i * 86, w: 96, h: 120 + seeded(i) * 210 }));
const BLOCKS = Array.from({ length: 34 }, (_, i) => ({
  x: i * 250,
  w: 236,
  h: 300 + seeded(i + 90) * 330,
  sign: [ORANGE, GREEN, RED, BLUE, YELLOW][i % 5],
}));

const Tower = () => (
  <svg width="260" height="780" viewBox="0 0 260 780" aria-hidden="true" style={{ display: 'block' }}>
    <path d="M127 0h6v90h-6zM112 90h36v40h-36z" fill="#5fd4c0" />
    <path d="M96 130h68l10 50H86z" fill="#2c7f86" />
    <path d="M70 180h120l-14 62H84zM70 242h120l-14 62H84zM70 304h120l-14 62H84zM70 366h120l-14 62H84zM70 428h120l-14 62H84zM70 490h120l-14 62H84zM70 552h120l-14 62H84z" fill="#23626f" />
    <path d="M70 180h120v7H70zM70 242h120v7H70zM70 304h120v7H70zM70 366h120v7H70zM70 428h120v7H70zM70 490h120v7H70zM70 552h120v7H70z" fill="#7df0d8" />
    <path d="M84 614h92l26 166H58z" fill="#1d5260" />
  </svg>
);

const Limb = ({ x, y, w, h, c, shift }: { x: number; y: number; w: number; h: number; c: string; shift: number }) => (
  <Loop name="nye-leg" dur={0.26} shift={shift} alternate style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: w / 2, background: c, transformOrigin: '50% 8px' }} />
);

const Runner = ({ x, c, hair, skin, shift }: { x: number; c: string; hair: string; skin: string; shift: number }) => (
  <Loop name="nye-sway" dur={0.9} shift={shift * 3} alternate style={{ position: 'absolute', left: x, bottom: 0, width: 120, height: 210, transformOrigin: '50% 100%' }}>
    <Loop name="nye-hop" dur={0.26} shift={shift} alternate style={{ position: 'absolute', inset: 0 }}>
      <Limb x={38} y={134} w={20} h={74} c="#2a3563" shift={shift} />
      <Limb x={62} y={134} w={20} h={74} c="#3b4a86" shift={shift + 0.26} />
      <Limb x={26} y={74} w={17} h={60} c={skin} shift={shift + 0.26} />
      <div style={{ position: 'absolute', left: 30, top: 66, width: 60, height: 82, borderRadius: 24, background: c }} />
      <div style={{ position: 'absolute', left: 30, top: 6, width: 62, height: 62, borderRadius: 31, background: skin }} />
      <div style={{ position: 'absolute', left: 26, top: 0, width: 62, height: 32, borderRadius: '31px 31px 8px 20px', background: hair }} />
      <div style={{ position: 'absolute', left: 74, top: 36, width: 7, height: 9, borderRadius: 4, background: INK }} />
      <div style={{ position: 'absolute', left: 62, top: 46, width: 14, height: 8, borderRadius: 4, background: '#ff8f8f' }} />
      <div style={{ position: 'absolute', left: 74, top: 84, width: 44, height: 16, borderRadius: 8, background: skin, transform: 'rotate(-28deg)' }} />
      <div style={{ position: 'absolute', left: 102, top: 48, width: 24, height: 40, borderRadius: 5, background: YELLOW, borderTop: '7px solid #ffffff', boxSizing: 'border-box' }} />
    </Loop>
  </Loop>
);

/* ---------- Boards: one per stop, each 1920 wide on the street ---------- */

const Heading = ({ children, c = ORANGE }: { children: ReactNode; c?: string }) => (
  <Fx name="nye-ignite" dur={0.8} ease="linear" style={{ position: 'absolute', left: 140, top: 70, width: 1640 }}>
    <h2 style={{ margin: 0, fontFamily: 'var(--osd-font-display)', fontSize: 96, fontWeight: 900, lineHeight: 1.25, ...glow(c, 0.7) }}>{children}</h2>
  </Fx>
);

const Neon = ({ ch, x, y, c, d, bad }: { ch: string; x: number; y: number; c: string; d: number; bad?: boolean }) => (
  <Fx name="nye-ignite" delay={d} dur={0.9} ease="linear" style={{ position: 'absolute', left: x, top: y, mixBlendMode: 'screen' }}>
    <Loop name={bad ? 'nye-buzz' : 'none'} dur={3.4} ease="linear">
      <span style={{ display: 'block', fontFamily: 'var(--osd-font-display)', fontSize: 'var(--osd-size-hero)', fontWeight: 900, lineHeight: 1.1, ...glow(c, 1.1) }}>{ch}</span>
    </Loop>
  </Fx>
);

const CoverBoard = () => (
  <>
    <div style={{ position: 'absolute', left: 140, top: 110, width: 1330, height: 580, borderRadius: 'var(--osd-radius)', background: '#0c1230e6', ...tube(ORANGE) }} />
    <Neon ch="路" x={190} y={150} c={ORANGE} d={0} />
    <Neon ch="過" x={490} y={150} c={ORANGE} d={0.2} />
    <Neon ch="就" x={790} y={150} c={GREEN} d={0.45} bad />
    <Neon ch="抽" x={1090} y={150} c={RED} d={0.75} />
    <Fx name="nye-up" delay={1.2} style={{ position: 'absolute', left: 206, top: 535, fontSize: 56, fontWeight: 900, lineHeight: 1.4 }}>跨年酒精路跑，10 家超商，邊走邊玩</Fx>
  </>
);

const Big = ({ x, time, what, where, c, d }: { x: number; time: string; what: string; where: string; c: string; d: number }) => (
  <Fx name="nye-drop" delay={d} dur={0.85} style={{ position: 'absolute', left: x, top: 230, width: 500 }}>
    <div style={{ height: 520, boxSizing: 'border-box', paddingTop: 36, borderRadius: 'var(--osd-radius)', background: '#0c1230f2', textAlign: 'center', ...tube(c) }}>
      <div style={{ fontSize: 72, fontWeight: 900, lineHeight: 1.2, color: c }}>{time}</div>
      <div style={{ fontFamily: 'var(--osd-font-display)', fontSize: 180, fontWeight: 900, lineHeight: 1.4, ...glow(c) }}>{what}</div>
      <div style={{ marginTop: 12, fontSize: 44, fontWeight: 900 }}>{where}</div>
    </div>
  </Fx>
);

const TonightBoard = () => (
  <>
    <Heading c={YELLOW}>吃飯～喝酒～跨年～</Heading>
    <Big x={140} time="7 點左右" what="吃飯" where="古北饕，聊夠再走" c={ORANGE} d={0.1} />
    <Big x={710} time="9 點左右" what="喝酒" where="10 家超商，邊走邊玩" c={GREEN} d={0.4} />
    <Big x={1280} time="12 點" what="跨年" where="信義路四段看 101" c={RED} d={0.7} />
  </>
);

const MapFrame = ({ src, children }: { src: string; children: ReactNode }) => (
  <div style={{ position: 'absolute', left: 120, top: 214, width: 1680, height: 600, borderRadius: 'var(--osd-radius)', overflow: 'hidden', color: INK, boxShadow: '0 0 60px #000000aa' }}>
    <img src={src} alt="" width={1680} height={600} style={{ display: 'block' }} />
    {children}
    <div style={{ position: 'absolute', right: 16, bottom: 8, fontSize: 22, color: '#4b5265' }}>© OpenStreetMap 貢獻者</div>
  </div>
);

const Walk = ({ d, dur }: { d: string; dur: number }) => {
  const live = useContext(Live);
  const timing = `${dur}s cubic-bezier(0.45, 0, 0.4, 1) ${ARRIVE + 0.3}s backwards`;
  return (
    <>
      <svg width="1680" height="600" viewBox="0 0 1680 600" aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0 }}>
        <path d={d} fill="none" stroke="#0b4fc4" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" opacity="0.25" />
        <path data-nye="" d={d} pathLength={1} fill="none" stroke="#1a73e8" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" style={{ animation: live ? `nye-route ${timing}` : undefined }} />
      </svg>
      <div data-nye="" style={{ position: 'absolute', left: 0, top: 0, width: 38, height: 38, boxSizing: 'border-box', borderRadius: 19, border: '7px solid #ffffff', background: '#1a73e8', boxShadow: '0 3px 14px #00000088', offsetPath: `path("${d}")`, offsetDistance: '100%', animation: live ? `nye-travel ${timing}` : undefined }} />
    </>
  );
};

const Pin = ({ x, y, c, label, d }: { x: number; y: number; c: string; label: string; d: number }) => (
  <Fx name="nye-pin" delay={d} dur={0.6} style={{ position: 'absolute', left: x - 170, top: y - 142, width: 340, textAlign: 'center' }}>
    <div style={{ display: 'inline-block', padding: '4px 20px', borderRadius: 14, background: c, color: '#ffffff', fontSize: 36, fontWeight: 900, whiteSpace: 'nowrap' }}>{label}</div>
    <svg width="50" height="62" viewBox="0 0 50 62" aria-hidden="true" style={{ display: 'block', margin: '6px auto 0' }}>
      <path d="M25 62C11 42 3 34 3 23a22 22 0 0 1 44 0c0 11-8 19-22 39z" fill={c} />
      <circle cx="25" cy="23" r="9" fill="#ffffff" />
    </svg>
  </Fx>
);

const OpenMap = ({ href, x, y }: { href: string; x: number; y: number }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    onClick={(e) => e.stopPropagation()}
    style={{ position: 'absolute', left: x, top: y, height: 74, padding: '0 34px', borderRadius: 37, background: '#1a73e8', color: '#ffffff', fontSize: 34, fontWeight: 900, lineHeight: '72px', textDecoration: 'none' }}
  >
    開 Google Maps 導航
  </a>
);

const WALK = 'M643 261L640 190L647 155L680 165L764 191L1025 272L1128 304L1208 328L1344 366L1492 408L1590 440L1594 474';
const RUN =
  'M90 182L100 182L102 175L110 177L120 181L145 188L217 211L200 244L197 233L195 243L214 217L237 217L243 219L252 221L270 226L281 228L298 231L338 238L381 244L419 251L468 258L478 259L499 263L567 274L587 277L592 286L601 311L592 313L601 311L592 286L587 277L595 278L622 281L629 281L637 281L640 289L662 289L683 289L707 289L696 293L706 293L760 290L803 290L803 283L809 271L809 263L809 244L809 221L805 214L809 221L809 244L809 263L809 271L885 272L954 272L959 265L959 245L959 232L952 237L959 232L959 245L959 265L959 272L968 273L1035 273L1065 274L1107 275L1120 275L1129 276L1129 287L1140 287L1177 288L1177 296L1183 311L1177 296L1177 288L1194 288L1238 289L1238 298L1237 334L1242 328L1237 334L1306 336L1331 336L1390 337L1369 345L1390 337L1391 301L1391 292L1401 292L1421 292L1479 294L1486 294L1501 294L1521 295L1539 296L1548 297L1581 297L1581 306L1587 305';
const FINAL =
  'M620 152L616 175L616 197L616 220L616 227L615 232L626 242L650 266L665 282L671 288L688 304L692 310L693 315L693 321L694 327L695 333L700 343L734 391L741 397L746 402L747 437L746 444L746 461L746 474L746 479L745 493L745 500L745 515L744 539L744 545L749 545L773 549';

const GoBoard = () => (
  <>
    <Heading c={ORANGE}>吃完上路，邊走邊玩</Heading>
    <MapFrame src={mapWalk}>
      <Walk d={WALK} dur={2.2} />
      <Pin x={643} y={258} c="#d93025" label="古北饕" d={0} />
      <Pin x={1594} y={468} c="#0b8f5a" label="忠聯" d={2.3} />
      <div style={{ position: 'absolute', left: 28, top: 28, width: 480, height: 544, boxSizing: 'border-box', padding: '30px 34px', borderRadius: 24, background: '#ffffff', boxShadow: '0 6px 24px #00000033' }}>
        <div style={{ fontSize: 62, fontWeight: 900, lineHeight: 1.2, color: '#0b8f5a' }}>走一下就到</div>
        <div style={{ marginTop: 4, fontSize: 32 }}>大約 450 公尺</div>
        <div style={{ marginTop: 26, fontSize: 36, fontWeight: 900, lineHeight: 1.45 }}>
          <div>↑ 杭州南路往北</div>
          <div>→ 忠孝東路右轉</div>
          <div>→ 直走到二段 100 號</div>
        </div>
        <OpenMap x={34} y={436} href="https://www.google.com/maps/dir/?api=1&origin=%E5%8F%A4%E5%8C%97%E9%A5%95%20%E5%8F%B0%E5%8C%97%E5%B8%82%E6%9D%AD%E5%B7%9E%E5%8D%97%E8%B7%AF%E4%B8%80%E6%AE%B59%E8%99%9F&destination=%E5%8F%B0%E5%8C%97%E5%B8%82%E5%BF%A0%E5%AD%9D%E6%9D%B1%E8%B7%AF%E4%BA%8C%E6%AE%B5100%E8%99%9F&travelmode=walking" />
      </div>
    </MapFrame>
  </>
);

const Zone = ({ x, y, text, c, d }: { x: number; y: number; text: string; c: string; d: number }) => (
  <Fx name="nye-pop" delay={d} dur={0.5} style={{ position: 'absolute', left: x - 90, top: y - 92, width: 180, textAlign: 'center' }}>
    <div style={{ display: 'inline-block', padding: '0 18px', borderRadius: 14, background: c, color: '#ffffff', fontSize: 34, fontWeight: 900, whiteSpace: 'nowrap' }}>{text}</div>
    <div style={{ width: 6, height: 28, margin: '0 auto', background: c }} />
  </Fx>
);

const Wc = ({ x, name, d }: { x: number; name: string; d: number }) => (
  <Fx name="nye-pop" delay={d} dur={0.5} style={{ position: 'absolute', left: x - 130, top: 366, width: 260, textAlign: 'center' }}>
    <div style={{ width: 6, height: 24, margin: '0 auto', background: '#0b7a4b' }} />
    <div style={{ padding: '8px 0 12px', borderRadius: 16, background: '#0b7a4b', color: '#ffffff', fontWeight: 900, lineHeight: 1.3 }}>
      <div style={{ fontSize: 36 }}>廁所</div>
      <div style={{ fontSize: 32 }}>{name}</div>
    </div>
  </Fx>
);

const RunBoard = () => (
  <>
    <Heading c={GREEN}>10 家超商，2.6 公里</Heading>
    <MapFrame src={mapRun}>
      <Walk d={RUN} dur={3} />
      <Zone x={90} y={182} text="1" c="#d93025" d={0.4} />
      <Zone x={197} y={233} text="2" c="#d93025" d={0.6} />
      <Zone x={591} y={317} text="3" c="#d93025" d={1.3} />
      <Zone x={696} y={293} text="4" c="#d93025" d={1.5} />
      <Zone x={805} y={214} text="5" c="#d93025" d={1.75} />
      <Zone x={952} y={237} text="6" c="#d93025" d={2.05} />
      <Zone x={1212} y={319} text="7、8" c="#d93025" d={2.5} />
      <Zone x={1369} y={345} text="9" c="#d93025" d={2.8} />
      <Zone x={1587} y={305} text="10" c="#d93025" d={3.2} />
      <Wc x={275} name="忠孝新生站" d={0.9} />
      <Wc x={1110} name="忠孝復興站" d={2.4} />
      <Wc x={1530} name="忠孝敦化站" d={3.2} />
      <OpenMap x={600} y={500} href="https://www.google.com/maps/dir/?api=1&origin=7-ELEVEN%20%E5%BF%A0%E8%81%AF%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97&destination=7-ELEVEN%20%E6%95%A6%E4%BB%81%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97&waypoints=7-ELEVEN%20%E7%B5%B1%E8%81%AF%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97%7C%E5%85%A8%E5%AE%B6%E4%BE%BF%E5%88%A9%E5%95%86%E5%BA%97%20%E5%BB%BA%E5%8D%97%E5%BA%97%20%E5%8F%B0%E5%8C%97%7C7-ELEVEN%20%E7%BE%A9%E6%9D%91%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97%7C7-ELEVEN%20%E4%BD%91%E5%AE%89%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97%7C7-ELEVEN%20%E5%BB%BA%E5%BF%A0%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97%7C7-ELEVEN%20%E9%8C%A2%E5%BF%A0%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97%7C%E5%85%A8%E5%AE%B6%E4%BE%BF%E5%88%A9%E5%95%86%E5%BA%97%20%E5%BF%A0%E6%84%9B%E5%BA%97%20%E5%8F%B0%E5%8C%97%7C7-ELEVEN%20%E6%95%A6%E5%8D%97%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97&travelmode=walking" />
    </MapFrame>
  </>
);

const RulesBoard = () => (
  <>
    <Heading c={YELLOW}>每一段路都一樣</Heading>
    <Big x={140} time="走在路上" what="玩" where="一直玩到走到店" c={ORANGE} d={0.1} />
    <Big x={710} time="到超商" what="喝" where="買一罐，照輸的比例分" c={RED} d={0.4} />
    <Big x={1280} time="下一段路" what="換" where="按「換遊戲」隨時換" c={GREEN} d={0.7} />
  </>
);

const JoinLine = ({ y, n, text, c, d }: { y: number; n: string; text: string; c: string; d: number }) => (
  <Fx name="nye-up" delay={d} style={{ position: 'absolute', left: 800, top: y, width: 980, display: 'flex', alignItems: 'center', gap: 40 }}>
    <span style={{ width: 120, height: 120, borderRadius: 60, background: c, color: INK, fontSize: 72, fontWeight: 900, lineHeight: '112px', textAlign: 'center' }}>{n}</span>
    <span style={{ fontSize: 64, fontWeight: 900 }}>{text}</span>
  </Fx>
);

const JoinBoard = () => (
  <>
    <Heading c={GREEN}>大家開手機，進房間</Heading>
    <Fx name="nye-drop" delay={0.1} dur={0.85} style={{ position: 'absolute', left: 140, top: 230, width: 560 }}>
      <div style={{ padding: 24, borderRadius: 'var(--osd-radius)', background: '#ffffff', ...tube(GREEN) }}>
        <img src={joinQr} alt="遊戲網址 QR code" width={500} height={500} style={{ display: 'block' }} />
      </div>
    </Fx>
    <JoinLine y={240} n="1" text="一個人掃這裡，開房間" c={ORANGE} d={0.4} />
    <JoinLine y={400} n="2" text="其他人掃他手機上的 QR" c={GREEN} d={0.6} />
    <JoinLine y={560} n="3" text="打自己的名字就進來" c={RED} d={0.8} />
    <Fx name="nye-up" delay={1} style={{ position: 'absolute', left: 800, top: 720, fontSize: 40, fontWeight: 900, color: YELLOW }}>chrouos.github.io/pass-and-draw</Fx>
  </>
);

/* ---------- Level pieces ---------- */

const TEAM = [ORANGE, GREEN, '#e9edff', RED];

const Face = ({ x, y, i, size = 110, off, flat }: { x: number; y: number; i: number; size?: number; off?: boolean; flat?: boolean }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, background: TEAM[i], opacity: off ? 0.3 : 1, transition: 'opacity 0.12s' }}>
    <div style={{ position: 'absolute', left: '26%', top: '34%', width: '11%', height: '15%', borderRadius: 9, background: INK }} />
    <div style={{ position: 'absolute', right: '26%', top: '34%', width: '11%', height: '15%', borderRadius: 9, background: INK }} />
    <div style={{ position: 'absolute', left: '34%', top: flat ? '66%' : '60%', width: '32%', height: flat ? '5%' : '15%', borderRadius: '0 0 30px 30px', background: INK }} />
  </div>
);

const Tag = ({ x, y, w = 200, children, c = '#fff6e0', ink = INK, d = 0, size = 52 }: { x: number; y: number; w?: number; children: ReactNode; c?: string; ink?: string; d?: number; size?: number }) => (
  <Fx name="nye-pop" delay={d} dur={0.45} style={{ position: 'absolute', left: x, top: y, width: w, height: 90, borderRadius: 20, background: c, color: ink, fontSize: size, fontWeight: 900, lineHeight: '86px', textAlign: 'center', whiteSpace: 'nowrap' }}>{children}</Fx>
);

const Stamp = ({ x, y, d, text = '輸了' }: { x: number; y: number; d: number; text?: string }) => (
  <Fx name="nye-stamp" delay={d} dur={0.4} style={{ position: 'absolute', left: x, top: y, padding: '0 20px', borderRadius: 18, border: `10px solid ${RED}`, background: '#2a0810', color: RED, fontSize: 80, fontWeight: 900, lineHeight: '104px', whiteSpace: 'nowrap', transform: 'rotate(-14deg)' }}>{text}</Fx>
);

// Replays a demo from the start every few seconds while its page is showing.
const Replay = ({ children, every }: { children: ReactNode; every: number }) => {
  const live = useContext(Live);
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!live || reduced()) return;
    const t = setInterval(() => setK((v) => v + 1), every * 1000);
    return () => clearInterval(t);
  }, [live, every]);
  return (
    <Lead.Provider value={k ? 0 : ARRIVE}>
      <div key={k} style={{ position: 'absolute', inset: 0 }}>{children}</div>
    </Lead.Provider>
  );
};

const VoteDemo = () => (
  <Replay every={5}>
    <Tag x={90} y={34} w={540} size={46}>誰最先說要回家？</Tag>
    <Face x={300} y={350} i={3} size={130} />
    <Face x={60} y={190} i={0} />
    <Face x={305} y={160} i={1} />
    <Face x={550} y={190} i={2} />
    <Fx name="nye-point" delay={0.9} dur={0.5} style={{ position: 'absolute', left: 160, top: 290, fontSize: 90, lineHeight: 1, color: YELLOW, transform: 'rotate(38deg)' }}>➜</Fx>
    <Fx name="nye-point" delay={0.9} dur={0.5} style={{ position: 'absolute', left: 328, top: 264, fontSize: 90, lineHeight: 1, color: YELLOW, transform: 'rotate(90deg)' }}>➜</Fx>
    <Fx name="nye-point" delay={0.9} dur={0.5} style={{ position: 'absolute', left: 492, top: 290, fontSize: 90, lineHeight: 1, color: YELLOW, transform: 'rotate(142deg)' }}>➜</Fx>
    <Stamp x={470} y={370} d={1.7} />
  </Replay>
);

const SameDemo = () => (
  <Replay every={5}>
    <Tag x={120} y={34} w={480} size={46}>火鍋：麻辣／清湯</Tag>
    <Face x={40} y={340} i={0} size={130} />
    <Face x={210} y={340} i={1} size={130} />
    <Face x={380} y={340} i={2} size={130} />
    <Face x={550} y={340} i={3} size={130} />
    <Tag x={30} y={220} w={150} c="#ff8a5c" d={0.9}>麻辣</Tag>
    <Tag x={200} y={220} w={150} c="#ff8a5c" d={0.9}>麻辣</Tag>
    <Tag x={370} y={220} w={150} c="#9fe8ff" d={0.9}>清湯</Tag>
    <Tag x={540} y={220} w={150} c="#ff8a5c" d={0.9}>麻辣</Tag>
    <Stamp x={350} y={350} d={1.8} />
  </Replay>
);

const BanDemo = () => (
  <Replay every={5.5}>
    <Face x={40} y={330} i={0} size={130} />
    <Face x={210} y={330} i={1} size={130} />
    <Face x={380} y={330} i={2} size={130} />
    <Face x={550} y={330} i={3} size={130} />
    <Tag x={30} y={220} w={150} d={0.2}>英文</Tag>
    <Tag x={200} y={220} w={150} d={0.3}>摸頭</Tag>
    <Tag x={370} y={220} w={150} d={0.4}>點頭</Tag>
    <Tag x={540} y={220} w={150} c={RED} ink="#ffffff" d={0.5}>？？</Tag>
    <Fx name="nye-up" delay={1.2} style={{ position: 'absolute', left: 40, top: 70, fontSize: 60, fontWeight: 900, lineHeight: 1.4 }}>「OK 啊，走！」</Fx>
    <Stamp x={24} y={340} d={2.1} />
  </Replay>
);

const HumDemo = () => (
  <Replay every={5.5}>
    <Face x={60} y={250} i={0} size={200} />
    <Tag x={40} y={40} w={300} c={ORANGE} d={0.1}>晴天</Tag>
    <Tag x={30} y={150} w={350} d={0.7} size={44}>♪ 加兩顆貢丸～</Tag>
    <Face x={420} y={200} i={1} size={120} />
    <Face x={560} y={200} i={2} size={120} />
    <Tag x={400} y={90} w={290} d={1.4} c={YELLOW}>江南？</Tag>
    <Tag x={400} y={350} w={290} d={2} c={YELLOW}>稻香？</Tag>
    <Stamp x={170} y={340} d={2.8} />
  </Replay>
);

const SpyCard = ({ x, i, w, spy, d }: { x: number; i: number; w: string; spy?: boolean; d: number }) => (
  <>
    <Fx name="nye-flip" delay={d} dur={0.6} style={{ position: 'absolute', left: x, top: 90, width: 156, height: 210, borderRadius: 20, background: spy ? YELLOW : '#fff6e0', color: INK, fontSize: 56, fontWeight: 900, lineHeight: '204px', textAlign: 'center' }}>{w}</Fx>
    <Face x={x + 18} y={340} i={i} size={120} />
  </>
);

const SpyDemo = () => (
  <Replay every={5}>
    <SpyCard x={24} i={0} w="啤酒" d={0.3} />
    <SpyCard x={196} i={1} w="啤酒" d={0.45} />
    <SpyCard x={368} i={2} w="調酒" spy d={0.6} />
    <SpyCard x={540} i={3} w="啤酒" d={0.75} />
    <Stamp x={350} y={340} d={2} text="臥底" />
  </Replay>
);

const ChainDemo = () => (
  <Replay every={5.5}>
    <Tag x={150} y={30} w={420} c={ORANGE} d={0.1}>超商飲料</Tag>
    <Tag x={40} y={160} w={260} d={0.7}>奶茶</Tag>
    <Tag x={400} y={160} w={260} d={1.2}>可樂</Tag>
    <Tag x={40} y={280} w={260} d={1.7}>豆漿</Tag>
    <Tag x={400} y={280} w={260} d={2.2} c={RED} ink="#ffffff">呃……</Tag>
    <Fx name="nye-shrink" delay={2.2} dur={0.8} ease="linear" style={{ position: 'absolute', left: 40, top: 420, width: 640, height: 24, borderRadius: 12, background: RED, transform: 'scaleX(0)', transformOrigin: 'left' }} />
    <Stamp x={440} y={360} d={3} />
  </Replay>
);

const ItoDemo = () => (
  <Replay every={6}>
    <Tag x={110} y={26} w={500} c={ORANGE} d={0.1}>半夜的宵夜多罪惡</Tag>
    <Face x={60} y={236} i={0} size={150} />
    <Face x={285} y={236} i={1} size={150} />
    <Face x={510} y={236} i={2} size={150} />
    <Tag x={35} y={134} w={200} d={0.7}>沙拉</Tag>
    <Tag x={260} y={134} w={200} d={1.2}>鹹酥雞</Tag>
    <Tag x={485} y={134} w={200} d={1.7}>優格</Tag>
    <Tag x={60} y={400} w={150} c={YELLOW} d={2.6}>8</Tag>
    <Tag x={285} y={400} w={150} c={YELLOW} d={2.8}>91</Tag>
    <Tag x={510} y={400} w={150} c={RED} ink="#ffffff" d={3}>74</Tag>
    <Stamp x={485} y={250} d={3.6} />
  </Replay>
);

const TruthDemo = () => (
  <Replay every={5.5}>
    <Tag x={80} y={40} w={560} d={0.1}>最近一次心動是？</Tag>
    <Face x={270} y={206} i={1} size={180} />
    <Tag x={40} y={150} w={200} d={1.1} c={YELLOW}>快說！</Tag>
    <Tag x={480} y={150} w={200} d={1.4} c={YELLOW}>誰啊？</Tag>
    <Tag x={200} y={400} w={320} d={2.2} c={RED} ink="#ffffff">我不敢說…</Tag>
    <Stamp x={450} y={262} d={3} />
  </Replay>
);

const TabooDemo = () => (
  <Replay every={5.5}>
    <Tag x={160} y={30} w={400} c={ORANGE} d={0.1}>珍珠奶茶</Tag>
    <Tag x={40} y={140} w={200} c={RED} ink="#ffffff" d={0.4}>不說喝</Tag>
    <Tag x={260} y={140} w={200} c={RED} ink="#ffffff" d={0.5}>不說茶</Tag>
    <Tag x={480} y={140} w={200} c={RED} ink="#ffffff" d={0.6}>不說黑</Tag>
    <Face x={90} y={280} i={3} size={180} />
    <Tag x={310} y={250} w={380} d={1.4}>一種甜的茶…</Tag>
    <Stamp x={330} y={360} d={2.4} text="說溜嘴" />
  </Replay>
);

const KnowDemo = () => (
  <Replay every={5.5}>
    <Tag x={110} y={40} w={500} d={0.1}>綠綠的初戀幾歲？</Tag>
    <Face x={90} y={250} i={1} size={170} />
    <Face x={460} y={250} i={0} size={170} />
    <Tag x={400} y={150} w={290} d={1.1} c={YELLOW}>呃……18？</Tag>
    <Tag x={70} y={150} w={210} d={2.2} c={RED} ink="#ffffff">錯！</Tag>
    <Stamp x={450} y={360} d={3} />
  </Replay>
);

type LevelProps = {
  n: number;
  store: string;
  brand: string;
  game: string;
  a: string;
  b: string;
  lose: string;
  next: string;
  demo: ReactNode;
};

const Pip = ({ on, now }: { on: boolean; now: boolean }) => (
  <span style={{ width: now ? 56 : 26, height: 22, borderRadius: 11, background: now ? YELLOW : on ? GREEN : '#46507c' }} />
);

const Level = ({ n, store, brand, game, a, b, lose, next, demo }: LevelProps) => (
  <>
    <div style={{ position: 'absolute', left: 120, top: 36, width: 1680, display: 'flex', alignItems: 'center', gap: 36 }}>
      <Fx name="nye-pop" dur={0.5} style={{ fontSize: 76, fontWeight: 900, lineHeight: 1.2, whiteSpace: 'nowrap', ...glow(YELLOW, 0.7) }}>第 {n} 段</Fx>
      <div style={{ display: 'flex', gap: 9 }}>
        <Pip on={n > 1} now={n === 1} />
        <Pip on={n > 2} now={n === 2} />
        <Pip on={n > 3} now={n === 3} />
        <Pip on={n > 4} now={n === 4} />
        <Pip on={n > 5} now={n === 5} />
        <Pip on={n > 6} now={n === 6} />
        <Pip on={n > 7} now={n === 7} />
        <Pip on={n > 8} now={n === 8} />
        <Pip on={n > 9} now={n === 9} />
        <Pip on={n > 10} now={n === 10} />
      </div>
      <div style={{ marginLeft: 'auto', fontSize: 36, fontWeight: 900, color: MUTED, whiteSpace: 'nowrap' }}>{next}</div>
    </div>
    <div style={{ position: 'absolute', left: 120, top: 150, width: 1680, height: 750, background: '#232c55' }} />
    <div style={{ position: 'absolute', left: 90, top: 150, width: 1740, height: 104, borderRadius: 14, background: brand, color: '#ffffff', fontSize: 60, fontWeight: 900, lineHeight: '98px', textAlign: 'center', boxShadow: `0 0 50px ${brand}` }}>{store}</div>
    <div style={{ position: 'absolute', left: 144, top: 274, width: 1632, height: 560, background: '#fff1cc', color: INK, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 48, top: 26, width: 800 }}>
        <Fx name="nye-up" delay={0.35}>
          <h2 style={{ margin: 0, fontFamily: 'var(--osd-font-display)', fontSize: 122, fontWeight: 900, lineHeight: 1.25, color: '#c4162c', whiteSpace: 'nowrap' }}>{game}</h2>
        </Fx>
        <Fx name="nye-up" delay={0.5} style={{ marginTop: 26, fontSize: 48, fontWeight: 900, lineHeight: 1.45 }}>
          <div>1. {a}</div>
          <div style={{ marginTop: 10 }}>2. {b}</div>
        </Fx>
        <Fx name="nye-pop" delay={0.8} dur={0.5} style={{ marginTop: 38, display: 'inline-block', padding: '6px 34px 10px', borderRadius: 20, background: '#c4162c', color: '#ffffff', fontSize: 54, fontWeight: 900, lineHeight: 1.4, transformOrigin: 'left' }}>{lose}</Fx>
      </div>
      <div style={{ position: 'absolute', left: 872, top: 20, width: 720, height: 520, borderRadius: 32, background: '#0d1430', color: '#fff6e0', overflow: 'hidden' }}>{demo}</div>
      <Fx name="nye-door" delay={0.05} dur={0.8} style={{ position: 'absolute', left: 0, top: 0, width: 816, height: 560, boxSizing: 'border-box', border: '14px solid #46507c', background: '#9fc4dc', transform: 'translateX(-101%)' }} />
      <Fx name="nye-door" delay={0.05} dur={0.8} style={{ position: 'absolute', left: 816, top: 0, width: 816, height: 560, boxSizing: 'border-box', border: '14px solid #46507c', background: '#9fc4dc', transform: 'translateX(101%)' }} />
    </div>
  </>
);

const SEVEN = '#0b8f5a';
const FAMILY = '#1769c2';

const L1 = () => <Level n={1} store="走去 7-11 忠聯" brand={SEVEN} game="禁語" a="一句話不能說，或一個動作不能做" b="只有別人知道，誰犯了就點他" lose="犯了記一次" next="約 450 公尺" demo={<BanDemo />} />;
const L2 = () => <Level n={2} store="走去 7-11 統聯" brand={SEVEN} game="誰最可能" a="看題目，數到三一起指人" b="點最多人指的那個" lose="被指最多的記一次" next="約 200 公尺，到了有廁所" demo={<VoteDemo />} />;
const L3 = () => <Level n={3} store="走去 全家 建南" brand={FAMILY} game="猜歌" a="把怪歌詞套進歌的旋律唱" b="限時 30 秒，大家猜哪首歌" lose="沒人猜到記一次" next="約 600 公尺" demo={<HumDemo />} />;
const L4 = () => <Level n={4} store="走去 7-11 義村" brand={SEVEN} game="心有靈犀" a="二選一，每個人選一邊" b="點人少的那邊，平手換題" lose="人少的那邊記一次" next="約 200 公尺" demo={<SameDemo />} />;
const L5 = () => <Level n={5} store="走去 7-11 佑安" brand={SEVEN} game="大聲接龍" a="手機出題，照順序大聲接" b="不能重複，也不能停" lose="卡住的記一次" next="約 250 公尺" demo={<ChainDemo />} />;
const L6 = () => <Level n={6} store="走去 7-11 建忠" brand={SEVEN} game="你說我猜" a="偷看一個詞，用 30 秒形容" b="有三個字眼不能說" lose="說溜嘴記一次" next="約 250 公尺" demo={<TabooDemo />} />;
const L7 = () => <Level n={7} store="走去 7-11 錢忠" brand={SEVEN} game="誰是臥底" a="看自己的詞，輪流形容" b="一起指出詞不一樣的人" lose="指錯或被抓到記一次" next="約 400 公尺，到了有廁所" demo={<SpyDemo />} />;
const L8 = () => <Level n={8} store="走去 全家 忠愛" brand={FAMILY} game="默契數字" a="偷看數字，用題目舉例" b="公布數字，直接點誰喝" lose="被點到記一次" next="約 150 公尺" demo={<ItoDemo />} />;
const L9 = () => <Level n={9} store="走去 7-11 敦南" brand={SEVEN} game="真心話" a="抽到誰，誰老實回答" b="不想答也可以，照樣要喝" lose="不敢說記一次" next="約 200 公尺" demo={<TruthDemo />} />;
const L10 = () => <Level n={10} store="走去 7-11 敦仁" brand={SEVEN} game="熟不熟" a="抽一題，問你懂不懂朋友" b="被問到的那個人說了算" lose="答不出來記一次" next="約 350 公尺，到了有廁所" demo={<KnowDemo />} />;

const WhereBoard = () => (
  <>
    <Heading c={ORANGE}>喝完，走去看 101</Heading>
    <MapFrame src={mapFinal}>
      <Walk d={FINAL} dur={2.2} />
      <Pin x={620} y={152} c="#0b8f5a" label="7-11 敦仁" d={0} />
      <Pin x={773} y={549} c="#d93025" label="信義路四段" d={2.3} />
      <Pin x={1276} y={517} c="#7a3fd1" label="101" d={2.6} />
      <div style={{ position: 'absolute', left: 28, top: 28, width: 480, height: 544, boxSizing: 'border-box', padding: '30px 34px', borderRadius: 24, background: '#ffffff', boxShadow: '0 6px 24px #00000033' }}>
        <div style={{ fontSize: 62, fontWeight: 900, lineHeight: 1.2, color: '#d93025' }}>最後一段</div>
        <div style={{ marginTop: 4, fontSize: 32 }}>大約 1 公里</div>
        <div style={{ marginTop: 26, fontSize: 36, fontWeight: 900, lineHeight: 1.45 }}>
          <div>11 點半左右出發</div>
          <div>↓ 安和路往南</div>
          <div>← 信義路左轉，看 101</div>
        </div>
        <OpenMap x={34} y={436} href="https://www.google.com/maps/dir/?api=1&origin=7-ELEVEN%20%E6%95%A6%E4%BB%81%E9%96%80%E5%B8%82%20%E5%8F%B0%E5%8C%97&destination=%E6%8D%B7%E9%81%8B%E4%BF%A1%E7%BE%A9%E5%AE%89%E5%92%8C%E7%AB%99&travelmode=walking" />
      </div>
    </MapFrame>
  </>
);

type Spark = { x: number; y: number; vx: number; vy: number; life: number; c: string };
const COLORS = [ORANGE, GREEN, RED, BLUE, YELLOW, '#ffffff'];

const Fireworks = ({ on }: { on: boolean }) => {
  const live = useContext(Live);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    if (!live || reduced()) {
      // Settled picture for thumbnails, exports and reduced motion.
      const still = (cx: number, cy: number, r: number, c: string) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 5;
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r * 0.35, cy + Math.sin(a) * r * 0.35);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          ctx.stroke();
        }
      };
      still(1180, 230, 150, YELLOW);
      still(1690, 200, 170, RED);
      still(1720, 540, 110, GREEN);
      return () => ctx.clearRect(0, 0, 1920, 900);
    }
    if (!on) return;
    let raf = 0;
    let last = performance.now();
    let wait = 0;
    let sparks: Spark[] = [];
    const burst = () => {
      const x = 950 + Math.random() * 870;
      const y = 110 + Math.random() * 380;
      const c = COLORS[Math.floor(Math.random() * COLORS.length)];
      const power = 260 + Math.random() * 240;
      for (let i = 0; i < 70; i++) {
        const a = (i / 70) * Math.PI * 2;
        const v = power * (0.45 + Math.random() * 0.55);
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c });
      }
    };
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      wait -= dt;
      if (wait <= 0) {
        burst();
        if (Math.random() < 0.4) burst();
        wait = 0.35 + Math.random() * 0.4;
      }
      ctx.clearRect(0, 0, 1920, 900);
      ctx.lineCap = 'round';
      ctx.lineWidth = 4;
      sparks = sparks.filter((s) => s.life > 0);
      for (const s of sparks) {
        const drag = 1 - 1.5 * dt;
        s.vx *= drag;
        s.vy = s.vy * drag + 130 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt * 0.62;
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.strokeStyle = s.c;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 0.07, s.y - s.vy * 0.07);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, on]);
  return <canvas ref={ref} width={1920} height={900} style={{ position: 'absolute', left: 0, top: 0 }} />;
};

const FinaleBoard = () => {
  const live = useContext(Live);
  const [n, setN] = useState(live && !reduced() ? 5 : 0);
  useEffect(() => {
    if (!live || n === 0) return;
    const t = setTimeout(() => setN(n - 1), n === 5 ? 1700 : 850);
    return () => clearTimeout(t);
  }, [live, n]);
  return (
    <>
      <Fireworks on={n === 0} />
      {n > 0 ? (
        <div key={n} data-nye="" style={{ position: 'absolute', left: 140, top: 110, width: 900, textAlign: 'center', fontFamily: 'var(--osd-font-display)', fontSize: 520, fontWeight: 900, lineHeight: 1.1, animation: `nye-count 0.85s ${OUT} ${n === 5 ? 0.85 : 0}s both`, ...glow(ORANGE, 1.4) }}>{n}</div>
      ) : (
        <div data-nye="" style={{ position: 'absolute', left: 140, top: 130, width: 1100, animation: live ? 'nye-ignite 0.8s linear both' : undefined }}>
          <div style={{ fontFamily: 'var(--osd-font-display)', fontSize: 340, fontWeight: 900, lineHeight: 1.1, ...glow(RED, 1.4) }}>2027</div>
          <div style={{ marginTop: 36, fontSize: 72, fontWeight: 900, lineHeight: 1.3 }}>手機拿出來，開跑！</div>
          <div style={{ marginTop: 14, fontSize: 36 }}>過馬路收手機，喝了別騎車開車</div>
        </div>
      )}
    </>
  );
};

/* ---------- The street ---------- */

let lastStop: number | null = null;

const BOARDS = [
  CoverBoard, TonightBoard, GoBoard, RunBoard, RulesBoard, JoinBoard,
  L1, L2, L3, L4, L5, L6, L7, L8, L9, L10,
  WhereBoard, FinaleBoard,
];

const Slot = ({ i, live }: { i: number; live: boolean }) => {
  const Board = BOARDS[i];
  return (
  <div style={{ position: 'absolute', left: i * 1920, top: 0, width: 1920, height: 900 }}>
    <div style={{ position: 'absolute', left: 0, top: 1052, width: 1920, height: 10, background: 'repeating-linear-gradient(90deg, #ffc52e 0 96px, transparent 96px 192px)' }} />
    <Live.Provider value={live}>
      <Board />
    </Live.Provider>
  </div>
  );
};

// 2D transforms and no will-change on purpose: the thumbnail rail mounts many pages at once, and a
// GPU layer per scenery strip per page runs iPhone Safari out of memory. The pan animation promotes
// the layers it needs while it runs.
const street = (i: number) => `translate(${-i * 1920}px, 0)`;
const mid = (i: number) => `translate(${-i * MID}px, 0)`;
const far = (i: number) => `translate(${-i * FAR}px, 0)`;
const tower = (i: number) => `translate(${i === LAST ? 0 : 60}px, 0) scale(${i === LAST ? 1.12 : 0.32 + i * 0.037})`;
const crew = (i: number) => `translate(150px, 0) scale(${i === LAST ? 1.15 : 1})`;

const Street = ({ stop }: { stop: number }) => {
  const live = useIsActivePage();
  // Where the camera was; jumps of more than one page pan in from the neighbour.
  const [from, setFrom] = useState(() =>
    live && lastStop !== null && !reduced() ? stop + Math.sign(lastStop - stop) : stop,
  );
  const [running, setRunning] = useState(false);
  const layers = useRef<(HTMLDivElement | null)[]>([]);

  useLayoutEffect(() => {
    if (!live) return;
    lastStop = stop;
    if (from === stop) return;
    setRunning(true);
    const runs = [street, mid, far, tower, crew].map((at, k) =>
      layers.current[k]?.animate([{ transform: at(from) }, { transform: at(stop) }], {
        duration: PAN_MS,
        easing: PAN_EASE,
        fill: 'backwards',
      }),
    );
    const t = setTimeout(() => {
      setRunning(false);
      setFrom(stop);
    }, PAN_MS + 40);
    return () => {
      clearTimeout(t);
      for (const r of runs) r?.cancel();
    };
    // `from` is cleared when the pan ends; that must not restart it.
  }, [live, stop]);

  const layer = (k: number) => (el: HTMLDivElement | null) => {
    layers.current[k] = el;
  };
  const abs: CSSProperties = { position: 'absolute', left: 0, top: 0 };

  // Draw only the stretch of scenery this page can see, plus what the pan passes over.
  const lo = Math.min(from, stop);
  const span = Math.abs(from - stop);
  const strip = (step: number) => {
    const x = lo * step;
    const w = 1920 + span * step;
    return {
      svg: { width: w, height: 900, viewBox: `${x} 0 ${w} 900` },
      x,
      sees: (b: { x: number; w: number }) => b.x < x + w && b.x + b.w > x,
    };
  };
  const farStrip = strip(FAR);
  const midStrip = strip(MID);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: 'linear-gradient(var(--osd-bg) 0 35%, #2a1746 72%, #6b2550 84%)', color: 'var(--osd-text)', fontFamily: 'var(--osd-font-body)', fontWeight: 500, fontSize: 'var(--osd-size-body)', lineHeight: 1.5 }}>
      <div ref={layer(2)} style={{ ...abs, transform: far(stop) }}>
        <svg {...farStrip.svg} aria-hidden="true" style={{ display: 'block', marginLeft: farStrip.x }}>
          {SKYLINE.filter(farStrip.sees).map((b) => (
            <rect key={b.x} x={b.x} y={900 - b.h} width={b.w} height={b.h} fill="#25194a" />
          ))}
        </svg>
      </div>
      <div ref={layer(3)} style={{ ...abs, left: 1480, top: 120, transform: tower(stop), transformOrigin: '50% 100%' }}>
        <Tower />
      </div>
      <div ref={layer(1)} style={{ ...abs, transform: mid(stop) }}>
        <svg {...midStrip.svg} aria-hidden="true" style={{ display: 'block', marginLeft: midStrip.x, opacity: stop === LAST ? 0.55 : 0.8 }}>
          <defs>
            <pattern id={`nye-win-${stop}`} width="46" height="56" patternUnits="userSpaceOnUse">
              <rect x="12" y="14" width="20" height="26" fill="#ffd98a" opacity="0.2" />
            </pattern>
          </defs>
          {BLOCKS.filter(midStrip.sees).map((b) => (
            <g key={b.x}>
              <rect x={b.x} y={900 - b.h * 0.62} width={b.w} height={b.h * 0.62} fill="#131a3a" />
              <rect x={b.x} y={900 - b.h * 0.62} width={b.w} height={b.h * 0.62 - 90} fill={`url(#nye-win-${stop})`} />
              <rect x={b.x + 14} y={812} width={b.w - 28} height={16} fill={b.sign} />
              <rect x={b.x + 14} y={832} width={b.w - 28} height={68} fill="#ffe9b3" opacity="0.75" />
            </g>
          ))}
        </svg>
      </div>
      <div style={{ position: 'absolute', left: 0, top: 900, width: 1920, height: 180, background: '#1b2246' }} />
      <div style={{ position: 'absolute', left: 0, top: 900, width: 1920, height: 8, background: '#4c5aa0' }} />
      <div ref={layer(0)} style={{ ...abs, transform: street(stop) }}>
        {from !== stop && <Slot key={from} i={from} live={false} />}
        <Slot key={stop} i={stop} live={live} />
      </div>
      <div ref={layer(4)} style={{ ...abs, top: 830, width: 660, height: 210, transform: crew(stop), transformOrigin: '0 100%', ['--nye-a' as string]: running ? 42 : 7, ['--drunk' as string]: 0.6 + stop * 0.36, transition: '--nye-a 0.35s ease-out' }}>
        <div style={{ position: 'absolute', inset: 0, transform: from > stop ? 'scaleX(-1)' : undefined }}>
          <Runner x={0} c={ORANGE} hair="#2b1a14" skin="#ffd2ac" shift={0} />
          <Runner x={164} c={GREEN} hair="#6b3b1f" skin="#f3b98c" shift={0.11} />
          <Runner x={328} c="#e9edff" hair="#17182b" skin="#ffd9ba" shift={0.19} />
          <Runner x={492} c={RED} hair="#c98a2b" skin="#e9a97c" shift={0.07} />
        </div>
      </div>
    </div>
  );
};

const Cover: Page = () => <Street stop={0} />;
const Tonight: Page = () => <Street stop={1} />;
const Go: Page = () => <Street stop={2} />;
const Run: Page = () => <Street stop={3} />;
const Rules: Page = () => <Street stop={4} />;
const Join: Page = () => <Street stop={5} />;
const Level1: Page = () => <Street stop={6} />;
const Level2: Page = () => <Street stop={7} />;
const Level3: Page = () => <Street stop={8} />;
const Level4: Page = () => <Street stop={9} />;
const Level5: Page = () => <Street stop={10} />;
const Level6: Page = () => <Street stop={11} />;
const Level7: Page = () => <Street stop={12} />;
const Level8: Page = () => <Street stop={13} />;
const Level9: Page = () => <Street stop={14} />;
const Level10: Page = () => <Street stop={15} />;
const Where: Page = () => <Street stop={16} />;
const Finale: Page = () => <Street stop={17} />;

export const meta: SlideMeta = {
  title: '路過就抽：2026 跨年酒精路跑',
  createdAt: '2026-12-30T05:43:31.583Z',
};

export default [
  Cover, Tonight, Go, Run, Rules,
  Join, Level1, Level2, Level3, Level4,
  Level5, Level6, Level7, Level8, Level9,
  Level10,
  Where, Finale,
] satisfies Page[];
