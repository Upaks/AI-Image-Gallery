import { useId } from 'react'

/**
 * Sample artworks for the landing page.
 *
 * Everything here is ILLUSTRATIVE: twelve hand-composed SVG pieces with
 * made-up captions, tags and colours. None of it is real user data.
 * The captions are written in the style of the app's real AI output, and
 * `matchesQuery` mirrors how the real gallery searches (case-insensitive
 * substring match against tags and description).
 */

// Dominant-colour swatches used across the collection.
export const SWATCHES = [
  { id: 'ember', hex: '#d9552b' },
  { id: 'amber', hex: '#e8a33d' },
  { id: 'sage', hex: '#7d9a7a' },
  { id: 'teal', hex: '#2f7f86' },
  { id: 'cobalt', hex: '#2d4fa3' },
  { id: 'plum', hex: '#6b3f6d' },
  { id: 'ink', hex: '#1b1d2a' },
  { id: 'bone', hex: '#ece6da' },
]
const C = Object.fromEntries(SWATCHES.map((s) => [s.id, s.hex]))

// Deterministic pseudo-random numbers so artwork never changes between renders.
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Smooth ridge line, filled down to the bottom edge.
function ridgePath(w, h, base, amp, seed, n = 9) {
  const r = rng(seed)
  const pts = Array.from({ length: n + 1 }, (_, i) => [(i * w) / n, base - amp * r()])
  let d = `M0 ${h} L0 ${pts[0][1].toFixed(1)}`
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i]
    const [px, py] = pts[i - 1]
    d += ` Q${px.toFixed(1)} ${py.toFixed(1)} ${((x + px) / 2).toFixed(1)} ${((y + py) / 2).toFixed(1)}`
  }
  return `${d} L${w} ${pts[n][1].toFixed(1)} L${w} ${h}Z`
}

// Gentle sine-like wave band, filled down to the bottom edge.
function wavePath(w, h, y, amp, len) {
  let d = `M0 ${y} Q${len / 4} ${y - amp} ${len / 2} ${y}`
  for (let x = len; x <= w + len; x += len / 2) d += ` T${x} ${y}`
  return `${d} V${h} H0Z`
}

/* ---------------------------------------------------------------- pieces */

const pieces = [
  {
    id: 'dune-sun',
    w: 400,
    h: 500,
    render: (u) => (
      <>
        <defs>
          <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#241634" />
            <stop offset="0.42" stopColor={C.plum} />
            <stop offset="0.66" stopColor={C.ember} />
            <stop offset="0.8" stopColor={C.amber} />
          </linearGradient>
          <radialGradient id={`${u}o`}>
            <stop offset="0" stopColor="#fbf0d4" />
            <stop offset="1" stopColor={C.amber} />
          </radialGradient>
        </defs>
        <rect width="400" height="500" fill={`url(#${u}s)`} />
        <circle cx="200" cy="290" r="150" fill={C.amber} opacity="0.1" />
        <circle cx="200" cy="290" r="100" fill={C.amber} opacity="0.14" />
        <circle cx="200" cy="290" r="76" fill={`url(#${u}o)`} />
        <path d="M0 332 C80 302 140 322 210 336 S340 318 400 300 V500H0Z" fill="#8c3a36" />
        <path d="M0 332 C80 302 140 322 210 336 S340 318 400 300" fill="none" stroke={C.amber} strokeWidth="1.5" opacity="0.7" />
        <path d="M0 378 C90 342 170 382 250 374 S360 350 400 366 V500H0Z" fill="#59293f" />
        <path d="M0 378 C90 342 170 382 250 374 S360 350 400 366" fill="none" stroke={C.ember} strokeWidth="1.2" opacity="0.6" />
        <path d="M0 424 C70 398 150 432 230 420 S350 402 400 412 V500H0Z" fill="#35203f" />
        <path d="M0 468 C100 442 190 482 290 464 S370 452 400 460 V500H0Z" fill="#1a1226" />
        {[[40, 40], [90, 92], [150, 28], [310, 56], [355, 110], [262, 84], [58, 150], [378, 36]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 ? 1 : 1.6} fill={C.bone} opacity="0.55" />
        ))}
      </>
    ),
  },
  {
    id: 'monolith',
    w: 500,
    h: 400,
    render: (u) => (
      <>
        <defs>
          <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#cfc6b6" />
            <stop offset="1" stopColor="#ece6da" />
          </linearGradient>
        </defs>
        <rect width="500" height="400" fill={`url(#${u}s)`} />
        <circle cx="96" cy="82" r="40" fill="#f8f3e8" opacity="0.9" />
        <rect x="110" y="196" width="42" height="104" fill="#9a9488" opacity="0.55" />
        <rect x="168" y="232" width="26" height="68" fill="#9a9488" opacity="0.4" />
        <rect y="300" width="500" height="100" fill="#d6c9b0" />
        <polygon points="248,300 342,300 120,384 -20,384 -20,352" fill={C.ink} opacity="0.3" />
        <rect x="250" y="20" width="92" height="280" fill="#252733" />
        <polygon points="342,20 404,48 404,322 342,300" fill="#12131b" />
        <rect x="250" y="20" width="92" height="6" fill="#3a3d4f" />
        <rect x="288" y="244" width="22" height="56" fill={C.ember} />
        <rect x="262" y="70" width="3" height="190" fill="#333647" />
        <rect x="326" y="70" width="3" height="190" fill="#333647" />
        <rect x="196" y="285" width="5" height="15" fill={C.ink} />
        <circle cx="198.5" cy="281" r="3.2" fill={C.ink} />
        <polygon points="196,300 201,300 160,322 152,322" fill={C.ink} opacity="0.35" />
        <line x1="0" y1="300" x2="500" y2="300" stroke="#b7aa90" strokeWidth="1" />
      </>
    ),
  },
  {
    id: 'tidal',
    w: 500,
    h: 350,
    render: (u) => {
      const bands = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8
        const mix = (a, b) => Math.round(a + (b - a) * t)
        const fill = `rgb(${mix(47, 15)}, ${mix(127, 29)}, ${mix(134, 68)})`
        return <path key={i} d={wavePath(500, 350, 196 + i * 17, 3 + i * 1.4, 70 + i * 14)} fill={fill} />
      })
      return (
        <>
          <defs>
            <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0c1230" />
              <stop offset="1" stopColor="#2c5d86" />
            </linearGradient>
          </defs>
          <rect width="500" height="350" fill={`url(#${u}s)`} />
          <circle cx="340" cy="96" r="64" fill={C.bone} opacity="0.08" />
          <circle cx="340" cy="96" r="34" fill="#f1ebdd" />
          <circle cx="328" cy="88" r="6" fill="#d8d1c2" opacity="0.7" />
          <circle cx="352" cy="106" r="4" fill="#d8d1c2" opacity="0.6" />
          {bands}
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={340 - (30 + i * 5) / 2} y={204 + i * 16} width={30 + i * 5} height="2" fill={C.bone} opacity={0.55 - i * 0.05} />
          ))}
        </>
      )
    },
  },
  {
    id: 'still-life',
    w: 400,
    h: 400,
    render: (u) => (
      <>
        <defs>
          <linearGradient id={`${u}w`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a9bda6" />
            <stop offset="1" stopColor="#7d9a7a" />
          </linearGradient>
          <linearGradient id={`${u}t`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e6dfd0" />
            <stop offset="1" stopColor="#c9bfaa" />
          </linearGradient>
          <radialGradient id={`${u}f`} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#f5cf84" />
            <stop offset="0.6" stopColor={C.amber} />
            <stop offset="1" stopColor="#b8721f" />
          </radialGradient>
        </defs>
        <rect width="400" height="400" fill={`url(#${u}w)`} />
        <polygon points="250,0 400,0 400,260 330,260" fill={C.bone} opacity="0.14" />
        <rect y="250" width="400" height="150" fill={`url(#${u}t)`} />
        <line x1="0" y1="250" x2="400" y2="250" stroke="#a79d86" strokeWidth="1" />
        <polygon points="200,252 290,252 400,300 400,330 260,300" fill={C.ink} opacity="0.1" />
        <ellipse cx="190" cy="254" rx="70" ry="8" fill={C.ink} opacity="0.28" />
        <ellipse cx="262" cy="252" rx="34" ry="6" fill={C.ink} opacity="0.25" />
        <path d="M152 108 H178 C177 128 176 142 188 158 C214 190 208 250 192 250 H138 C122 250 116 190 142 158 C154 142 153 128 152 108Z" fill={C.ember} />
        <path d="M156 112 H162 C161 132 160 146 148 162 C128 192 130 238 142 246 C124 232 124 190 144 162 C156 146 157 130 156 112Z" fill="#f08a63" opacity="0.55" />
        <path d="M182 118 C181 136 182 146 194 164 C210 196 206 238 192 250 H176 C196 234 196 196 184 168 C174 146 174 134 176 118Z" fill={C.ink} opacity="0.22" />
        <ellipse cx="165" cy="108" rx="13" ry="3.4" fill="#9c3a1b" />
        <circle cx="258" cy="222" r="28" fill={`url(#${u}f)`} />
        <path d="M258 194 q2 -9 9 -12" fill="none" stroke="#4d3a1c" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="304" cy="237" r="13" fill={C.bone} />
        <circle cx="300" cy="233" r="4" fill="#fff" opacity="0.55" />
        <ellipse cx="312" cy="251" rx="18" ry="3.5" fill={C.ink} opacity="0.22" />
      </>
    ),
  },
  {
    id: 'arches',
    w: 400,
    h: 500,
    render: (u) => {
      const fills = ['#241b2e', '#43273a', '#6e3234', '#a2432b', C.ember, '#e5742f', C.amber, '#f6dca2']
      return (
        <>
          <defs>
            <linearGradient id={`${u}f`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={C.amber} stopOpacity="0.5" />
              <stop offset="1" stopColor={C.ink} stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="400" height="500" fill="#14131c" />
          {fills.map((fill, k) => {
            const w = 372 - k * 46
            const top = 24 + k * 30
            const bottom = 500 - k * 12
            const x = 200 - w / 2
            return (
              <path
                key={k}
                d={`M${x} ${bottom} V${top + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${top + w / 2} V${bottom}Z`}
                fill={fill}
              />
            )
          })}
          <polygon points="174,416 226,416 400,500 0,500" fill={`url(#${u}f)`} />
          <rect x="0" y="470" width="400" height="30" fill="#14131c" opacity="0.5" />
        </>
      )
    },
  },
  {
    id: 'floating-island',
    w: 400,
    h: 450,
    render: (u) => (
      <>
        <defs>
          <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#101638" />
            <stop offset="0.5" stopColor="#3b2d6c" />
            <stop offset="0.82" stopColor={C.plum} />
            <stop offset="1" stopColor="#c9703d" />
          </linearGradient>
          <radialGradient id={`${u}p`} cx="0.35" cy="0.3" r="0.9">
            <stop offset="0" stopColor="#f6cf86" />
            <stop offset="0.55" stopColor={C.amber} />
            <stop offset="1" stopColor={C.ember} />
          </radialGradient>
          <linearGradient id={`${u}sh`} x1="0.2" y1="0.1" x2="1" y2="0.9">
            <stop offset="0.45" stopColor="#1a1030" stopOpacity="0" />
            <stop offset="1" stopColor="#1a1030" stopOpacity="0.55" />
          </linearGradient>
          <clipPath id={`${u}c`}>
            <circle cx="268" cy="132" r="74" />
          </clipPath>
        </defs>
        <rect width="400" height="450" fill={`url(#${u}s)`} />
        {[[40, 50], [90, 120], [150, 40], [60, 210], [350, 250], [24, 300], [190, 90], [374, 40]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 2 ? 1 : 1.5} fill={C.bone} opacity="0.7" />
        ))}
        <g transform="rotate(-16 268 132)">
          <ellipse cx="268" cy="132" rx="146" ry="24" fill="none" stroke={C.bone} strokeWidth="3" opacity="0.65" />
        </g>
        <circle cx="268" cy="132" r="74" fill={`url(#${u}p)`} />
        <g clipPath={`url(#${u}c)`}>
          <rect x="180" y="104" width="180" height="10" fill={C.ember} opacity="0.5" />
          <rect x="180" y="132" width="180" height="16" fill="#f7d79a" opacity="0.3" />
          <rect x="180" y="160" width="180" height="9" fill={C.ember} opacity="0.45" />
          <circle cx="268" cy="132" r="74" fill={`url(#${u}sh)`} />
        </g>
        <g transform="rotate(-16 268 132)">
          <path d="M122 132 A146 24 0 0 0 414 132" fill="none" stroke={C.bone} strokeWidth="3" opacity="0.85" />
        </g>
        <path d="M96 306 Q198 286 304 306 L290 332 Q272 362 242 382 Q222 402 206 444 Q192 402 170 386 Q128 360 110 332Z" fill="#171929" />
        <path d="M206 444 Q222 402 242 382 Q272 362 290 332 L304 306 L262 312 Q250 350 224 380 Q214 398 206 444Z" fill="#0e0f1b" />
        <ellipse cx="200" cy="305" rx="104" ry="15" fill={C.sage} />
        <ellipse cx="200" cy="302" rx="96" ry="10" fill="#9ab597" />
        <rect x="196" y="252" width="6" height="52" fill="#1b1d2a" />
        <circle cx="199" cy="238" r="27" fill="#5f7d5e" />
        <circle cx="191" cy="230" r="15" fill={C.sage} />
        <circle cx="210" cy="244" r="12" fill="#4d6a4e" />
        <ellipse cx="236" cy="306" rx="30" ry="4" fill={C.ink} opacity="0.3" />
        <circle cx="78" cy="352" r="7" fill="#171929" />
        <circle cx="332" cy="372" r="4.5" fill="#171929" />
        <ellipse cx="100" cy="430" rx="120" ry="22" fill={C.bone} opacity="0.22" />
        <ellipse cx="320" cy="440" rx="110" ry="20" fill={C.bone} opacity="0.2" />
      </>
    ),
  },
  {
    id: 'ridges',
    w: 500,
    h: 400,
    render: (u) => {
      const layers = [
        { base: 190, amp: 70, seed: 11, top: '#9fb0d2' },
        { base: 225, amp: 70, seed: 23, top: '#7b92c4' },
        { base: 262, amp: 80, seed: 37, top: '#5875b4' },
        { base: 300, amp: 80, seed: 41, top: '#3a5aa3' },
        { base: 342, amp: 80, seed: 59, top: '#233f86' },
        { base: 380, amp: 70, seed: 73, top: '#142a62' },
      ]
      return (
        <>
          <defs>
            <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#b9c6df" />
              <stop offset="0.6" stopColor="#ece6da" />
            </linearGradient>
            {layers.map((l, i) => (
              <linearGradient key={i} id={`${u}l${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={l.top} />
                <stop offset="1" stopColor="#e2e4e8" />
              </linearGradient>
            ))}
          </defs>
          <rect width="500" height="400" fill={`url(#${u}s)`} />
          <circle cx="338" cy="110" r="62" fill="#fff" opacity="0.28" />
          <circle cx="338" cy="110" r="38" fill="#fbf7ee" />
          {layers.map((l, i) => (
            <path key={i} d={ridgePath(500, 400, l.base, l.amp, l.seed)} fill={`url(#${u}l${i})`} />
          ))}
        </>
      )
    },
  },
  {
    id: 'pine-light',
    w: 360,
    h: 500,
    render: (u) => {
      const r = rng(5)
      const trunks = (n, minW, maxW, fill, op) =>
        Array.from({ length: n }, (_, i) => {
          const w = minW + r() * (maxW - minW)
          const x = (i + r() * 0.8) * (360 / n) - w / 2
          return <rect key={`${fill}${i}`} x={x.toFixed(1)} y="-10" width={w.toFixed(1)} height="520" fill={fill} opacity={op} />
        })
      return (
        <>
          <defs>
            <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0f1f1f" />
              <stop offset="1" stopColor="#4f6e56" />
            </linearGradient>
            <linearGradient id={`${u}b`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f6e2b0" stopOpacity="0.6" />
              <stop offset="1" stopColor="#f6e2b0" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${u}g`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={C.bone} stopOpacity="0" />
              <stop offset="1" stopColor={C.bone} stopOpacity="0.4" />
            </linearGradient>
          </defs>
          <rect width="360" height="500" fill={`url(#${u}s)`} />
          {trunks(11, 6, 12, '#3a5846', 0.85)}
          <polygon points="196,0 286,0 150,500 40,500" fill={`url(#${u}b)`} />
          {trunks(7, 14, 22, '#1f3328', 1)}
          <polygon points="268,0 306,0 250,500 214,500" fill={`url(#${u}b)`} opacity="0.55" />
          {trunks(4, 30, 46, '#0b1413', 1)}
          <rect y="360" width="360" height="140" fill={`url(#${u}g)`} />
        </>
      )
    },
  },
  {
    id: 'red-door',
    w: 400,
    h: 400,
    render: (u) => (
      <>
        <defs>
          <linearGradient id={`${u}w`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f1ece1" />
            <stop offset="1" stopColor="#ddd5c4" />
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill={`url(#${u}w)`} />
        <rect y="352" width="400" height="48" fill="#c9bfa9" />
        <rect x="140" y="112" width="120" height="244" fill="#2a2326" />
        <rect x="148" y="120" width="104" height="236" fill={C.ember} />
        <rect x="160" y="136" width="80" height="92" fill="#c0461f" />
        <rect x="160" y="244" width="80" height="96" fill="#c0461f" />
        <rect x="160" y="136" width="80" height="3" fill="#ef7a4f" opacity="0.6" />
        <circle cx="234" cy="238" r="5" fill={C.amber} />
        <rect x="132" y="352" width="136" height="6" fill="#a79d86" />
        <g transform="translate(176 22) skewX(-28)">
          {[0, 1].map((cx) =>
            [0, 1].map((cy) => (
              <rect key={`${cx}${cy}`} x={cx * 62} y={cy * 86} width="56" height="80" fill={C.ink} opacity="0.17" />
            )),
          )}
        </g>
        <ellipse cx="200" cy="358" rx="82" ry="5" fill={C.ink} opacity="0.22" />
      </>
    ),
  },
  {
    id: 'city-dusk',
    w: 400,
    h: 450,
    render: (u) => {
      const build = (seed, count, minH, maxH, base, fill, opacity, windows) => {
        const r = rng(seed)
        const out = []
        let x = -10
        for (let i = 0; i < count && x < 400; i++) {
          const w = 24 + r() * 30
          const h = minH + r() * (maxH - minH)
          out.push(<rect key={`b${seed}-${i}`} x={x.toFixed(1)} y={(base - h).toFixed(1)} width={w.toFixed(1)} height={h.toFixed(1)} fill={fill} opacity={opacity} />)
          if (windows) {
            for (let wy = base - h + 10; wy < base - 8; wy += 12) {
              for (let wx = x + 5; wx < x + w - 6; wx += 9) {
                if (r() < 0.2) out.push(<rect key={`w${seed}-${i}-${wx.toFixed(0)}-${wy.toFixed(0)}`} x={wx.toFixed(1)} y={wy.toFixed(1)} width="4" height="6" fill={C.amber} opacity="0.85" />)
              }
            }
          }
          x += w + r() * 4
        }
        return out
      }
      return (
        <>
          <defs>
            <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#12102a" />
              <stop offset="0.45" stopColor="#3f2650" />
              <stop offset="0.72" stopColor={C.ember} />
              <stop offset="0.92" stopColor={C.amber} />
            </linearGradient>
            <radialGradient id={`${u}h`} cx="0.5" cy="1" r="0.7">
              <stop offset="0" stopColor="#f6c56d" stopOpacity="0.55" />
              <stop offset="1" stopColor="#f6c56d" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="450" fill={`url(#${u}s)`} />
          {[[30, 30], [110, 70], [200, 24], [290, 60], [350, 28], [70, 120], [330, 120]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.1" fill={C.bone} opacity="0.65" />
          ))}
          <rect y="200" width="400" height="250" fill={`url(#${u}h)`} />
          {build(3, 14, 50, 130, 450, '#4d2b4d', 0.9, false)}
          {build(8, 12, 80, 190, 450, '#26172f', 1, true)}
          {build(15, 9, 120, 260, 450, '#0e0c18', 1, true)}
        </>
      )
    },
  },
  {
    id: 'orbit',
    w: 400,
    h: 400,
    render: (u) => {
      const rings = [[64, 20], [92, 29], [124, 39], [158, 50], [194, 61]]
      const at = (rx, ry, a) => [200 + rx * Math.cos(a), 200 + ry * Math.sin(a)]
      return (
        <>
          <defs>
            <radialGradient id={`${u}b`} cx="0.5" cy="0.5" r="0.7">
              <stop offset="0" stopColor="#2a2d4a" />
              <stop offset="1" stopColor="#12131d" />
            </radialGradient>
            <radialGradient id={`${u}p`} cx="0.35" cy="0.3" r="0.9">
              <stop offset="0" stopColor="#f08a63" />
              <stop offset="0.6" stopColor={C.ember} />
              <stop offset="1" stopColor="#7a2a16" />
            </radialGradient>
          </defs>
          <rect width="400" height="400" fill={`url(#${u}b)`} />
          <line x1="0" y1="200" x2="400" y2="200" stroke={C.bone} strokeWidth="1" opacity="0.1" />
          <line x1="200" y1="0" x2="200" y2="400" stroke={C.bone} strokeWidth="1" opacity="0.1" />
          {[[36, 40], [330, 60], [60, 330], [350, 340], [120, 90], [300, 300]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.3" fill={C.bone} opacity="0.55" />
          ))}
          <g transform="rotate(-24 200 200)">
            {rings.map(([rx, ry], i) => (
              <ellipse key={i} cx="200" cy="200" rx={rx} ry={ry} fill="none" stroke={i === 2 ? C.amber : C.bone} strokeWidth={i === 2 ? 1.6 : 1} strokeDasharray={i === 2 ? '3 5' : undefined} opacity={0.7 - i * 0.08} />
            ))}
            {[[0, 1.1], [1, 3.9], [3, 0.4], [4, 2.5]].map(([ri, a], i) => {
              const [cx, cy] = at(rings[ri][0], rings[ri][1], a)
              return <circle key={i} cx={cx} cy={cy} r={i % 2 ? 5 : 7} fill={i % 2 ? C.amber : C.bone} />
            })}
          </g>
          <circle cx="200" cy="200" r="38" fill={`url(#${u}p)`} />
          <circle cx="212" cy="212" r="38" fill="#12131d" opacity="0.28" />
        </>
      )
    },
  },
  {
    id: 'lagoon',
    w: 500,
    h: 400,
    render: () => (
      <>
        <rect width="500" height="400" fill="#164b55" />
        <path d="M-10 120 C60 60 200 80 260 140 S420 210 520 150 V330 C420 380 300 330 220 300 S60 330 -10 280Z" fill={C.teal} />
        <path d="M30 150 C90 110 190 120 240 165 S380 215 470 170 V300 C400 330 310 300 230 275 S90 295 30 260Z" fill="#4fa9a6" opacity="0.85" />
        <path d="M120 175 C170 150 230 165 270 195 S360 220 410 195 V260 C350 280 290 262 230 245 S150 255 120 240Z" fill="#7fcdc2" opacity="0.7" />
        <path d="M60 252 C110 190 250 175 330 240 C340 255 330 262 318 255 C250 205 140 215 78 262 C66 268 54 262 60 252Z" fill="none" stroke="#cfeee9" strokeWidth="9" opacity="0.35" />
        <path d="M60 252 C110 190 250 175 330 240 C340 255 330 262 318 255 C250 205 140 215 78 262 C66 268 54 262 60 252Z" fill={C.bone} />
        <path d="M360 90 C390 70 450 76 466 104 C474 120 452 134 420 130 C386 128 346 112 360 90Z" fill="none" stroke="#cfeee9" strokeWidth="8" opacity="0.35" />
        <path d="M360 90 C390 70 450 76 466 104 C474 120 452 134 420 130 C386 128 346 112 360 90Z" fill={C.bone} />
        <ellipse cx="410" cy="102" rx="26" ry="11" fill={C.sage} />
        <ellipse cx="402" cy="99" rx="14" ry="6" fill="#5f7d5e" />
        <path d="M0 330 C120 310 200 360 330 340 S470 350 500 330" fill="none" stroke="#7fcdc2" strokeWidth="1" opacity="0.4" />
        <path d="M0 350 C120 330 200 380 330 360 S470 370 500 350" fill="none" stroke="#7fcdc2" strokeWidth="1" opacity="0.3" />
        <path d="M0 370 C120 350 200 400 330 380 S470 390 500 370" fill="none" stroke="#7fcdc2" strokeWidth="1" opacity="0.22" />
      </>
    ),
  },
]

/* ------------------------------------------------------------ collection */

const meta = {
  'dune-sun': {
    caption: 'a large amber sun setting behind layered desert dunes',
    tags: ['sunset', 'desert', 'dunes', 'sun', 'warm light'],
    colors: [C.ember, C.amber, C.plum],
  },
  monolith: {
    caption: 'a tall concrete monolith casting a long shadow across an empty plaza',
    tags: ['architecture', 'concrete', 'shadow', 'plaza', 'minimal'],
    colors: [C.bone, C.ink, C.ember],
  },
  tidal: {
    caption: 'a pale moon above dark teal water and rolling waves',
    tags: ['moon', 'water', 'waves', 'night', 'sea'],
    colors: [C.teal, C.cobalt, C.bone],
  },
  'still-life': {
    caption: 'a red ceramic vase and a round fruit on a pale tabletop',
    tags: ['still life', 'vase', 'fruit', 'table', 'minimal'],
    colors: [C.sage, C.bone, C.ember],
  },
  arches: {
    caption: 'a row of receding stone arches glowing with warm light',
    tags: ['arches', 'architecture', 'corridor', 'light', 'symmetry'],
    colors: [C.amber, C.ember, C.ink],
  },
  'floating-island': {
    caption: 'a floating island with a lone tree beneath a large ringed planet',
    tags: ['island', 'tree', 'planet', 'surreal', 'sky'],
    colors: [C.plum, C.amber, C.sage],
  },
  ridges: {
    caption: 'layered blue mountain ridges fading into morning mist',
    tags: ['mountains', 'mist', 'landscape', 'ridges', 'blue'],
    colors: [C.cobalt, C.bone, C.teal],
  },
  'pine-light': {
    caption: 'dark pine trunks with a shaft of light falling through a forest',
    tags: ['forest', 'trees', 'light', 'pine', 'green'],
    colors: [C.sage, C.ink, C.bone],
  },
  'red-door': {
    caption: 'a red door set into a plain white wall with a long window shadow',
    tags: ['door', 'wall', 'shadow', 'minimal', 'red'],
    colors: [C.bone, C.ember, C.ink],
  },
  'city-dusk': {
    caption: 'a city skyline in silhouette at dusk with lit windows',
    tags: ['city', 'skyline', 'dusk', 'buildings', 'night'],
    colors: [C.plum, C.ink, C.amber],
  },
  orbit: {
    caption: 'concentric rings orbiting a small red sphere in dark space',
    tags: ['rings', 'orbit', 'sphere', 'space', 'abstract'],
    colors: [C.ink, C.ember, C.bone],
  },
  lagoon: {
    caption: 'an aerial view of a turquoise lagoon curving around pale sand bars',
    tags: ['aerial', 'lagoon', 'water', 'sand', 'coast'],
    colors: [C.teal, C.bone, C.sage],
  },
}

export const ARTWORKS = pieces.map((p, i) => ({
  ...p,
  ...meta[p.id],
  ratio: p.w / p.h,
  // Made-up filename shown in the UI, e.g. IMG_0412
  file: `IMG_${String(412 + i * 37).padStart(4, '0')}`,
}))

export const getArtwork = (id) => ARTWORKS.find((a) => a.id === id)

/**
 * Mirrors the real gallery search: case-insensitive substring match against
 * the tags and the description. It is text matching, not semantic search.
 */
export function matchesQuery(art, query) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return art.tags.some((t) => t.toLowerCase().includes(q)) || art.caption.toLowerCase().includes(q)
}

/** Renders one artwork as a responsive SVG that fills its container. */
export function Artwork({ art, className = '', label = true }) {
  // useId output contains colons, which are awkward inside url(#...) refs.
  const u = `a${useId().replace(/:/g, '')}`
  return (
    <svg
      viewBox={`0 0 ${art.w} ${art.h}`}
      preserveAspectRatio="xMidYMid slice"
      className={`block h-full w-full ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label ? `Sample artwork: ${art.caption}` : undefined}
      aria-hidden={label ? undefined : true}
    >
      {art.render(u)}
      <rect width={art.w} height={art.h} filter="url(#lp-grain)" opacity="0.16" style={{ mixBlendMode: 'overlay' }} />
    </svg>
  )
}
