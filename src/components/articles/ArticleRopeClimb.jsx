import "./ArticleRopeClimb.scss"
import React, {useEffect, useMemo, useRef, useState} from 'react'
import Article from "/src/components/articles/base/Article.jsx"

/**
 * A caped climber on a rope over a night skyline.
 * - Climbing follows the page scroll (smoothed, so it never snaps).
 * - The rope is a damped pendulum: grab anywhere and drag sideways to swing it.
 * - The cape trails with the climber's sideways speed.
 * All per-frame work writes SVG attributes directly; React only renders once.
 */
function ArticleRopeClimb({ dataWrapper }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_DEFAULT}
                 dataWrapper={dataWrapper}
                 className={`article-rope-climb`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            <RopeScene/>
        </Article>
    )
}

const W = 600
const H = 440
const ANCHOR = { x: 300, y: 16 }
const ROPE_LEN = 450
const MAX_ALT = 120          // metres shown on the HUD at the top of the climb
const CLIMB_CYCLES = 7       // hand-over-hand cycles over the full climb
const FIG_SCALE = 2.0

// pendulum: theta'' = -K * theta - C * theta'
const K = 4.2
const C = 0.55
const GRAB_K = 70            // how hard the rope follows your pointer while held
const MAX_SWING = 0.5        // rad

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// small seeded random so the skyline and stars look the same on every visit
const rng = (seed) => () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
}

const buildSkyline = () => {
    const r = rng(7)
    const buildings = []
    const windows = []
    let x = -10
    while(x < W + 10) {
        const w = 34 + r() * 46
        const h = 60 + r() * 120
        const top = H - h
        buildings.push({ x, w, h, top, spire: r() > 0.82 })
        for(let wy = top + 10; wy < H - 8; wy += 12) {
            for(let wx = x + 6; wx < x + w - 8; wx += 10) {
                if(r() > 0.86) {
                    windows.push({ x: wx, y: wy, warm: r() > 0.35, flicker: r() > 0.85, delay: (r() * 6).toFixed(2) })
                }
            }
        }
        x += w + 2 + r() * 6
    }
    return { buildings, windows }
}

const buildStars = () => {
    const r = rng(42)
    return Array.from({ length: 46 }, () => ({
        x: r() * W, y: r() * (H * 0.55), s: 0.4 + r() * 1.1, delay: (r() * 5).toFixed(2), dur: (2.5 + r() * 3).toFixed(2),
    }))
}

// quadratic bezier helpers for the rope
const bez = (p0, p1, p2, t) => {
    const u = 1 - t
    return {
        x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
        y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    }
}
const bezTangent = (p0, p1, p2, t) => ({
    x: 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
    y: 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
})

// two-bone IK: joint between a and b, pushed out to one side
const joint = (a, b, len, side) => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
    const dx = b.x - a.x, dy = b.y - a.y
    const d = Math.hypot(dx, dy) || 1
    const h = Math.sqrt(Math.max(0, len * len - (d / 2) * (d / 2)))
    return { x: mx + side * (-dy / d) * h, y: my + side * (dx / d) * h }
}

const limb = (a, b, len, side) => {
    const j = joint(a, b, len, side)
    return `M${a.x.toFixed(1)},${a.y.toFixed(1)}Q${j.x.toFixed(1)},${j.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`
}

const capePath = (w, f) => {
    // w: sideways trail, f: flutter. Scalloped bottom edge.
    const p = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`
    return `M-5,-18` +
        `C-2,5 ${p(-6 + w * 0.5, 25)} ${p(-6 + w * 0.6, 46 + f * 0.3)}` +
        `Q${p(-11 + w * 0.7, 40 + f)} ${p(-16 + w * 0.8, 47 - f * 0.4)}` +
        `Q${p(-21 + w * 0.85, 41 - f * 0.6)} ${p(-26 + w * 0.9, 48 + f * 0.5)}` +
        `Q${p(-31 + w * 0.95, 42 + f * 0.8)} ${p(-37 + w, 46 - f * 0.3)}` +
        `C${p(-34 + w * 0.6, 20)} -26,0 -20,-18Z`
}

function RopeScene() {
    const wrapRef = useRef(null)
    const svgRef = useRef(null)
    const ropeRef = useRef(null)
    const ropeTwistRef = useRef(null)
    const figRef = useRef(null)
    const capeRef = useRef(null)
    const armBackRef = useRef(null)
    const armFrontRef = useRef(null)
    const legBackRef = useRef(null)
    const legFrontRef = useRef(null)
    const altRef = useRef(null)
    const meterDotRef = useRef(null)

    const skyline = useMemo(buildSkyline, [])
    const stars = useMemo(buildStars, [])

    useEffect(() => {
        const s = {
            climb: 0,          // smoothed climb progress 0..1
            climbV: 0,
            theta: 0, omega: 0,
            grab: null,        // target angle while held
            cape: 0,
            lastFigX: null,
            visible: true,
            alt: -1,
        }

        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

        const targetClimb = () => {
            const r = wrapRef.current.getBoundingClientRect()
            const vh = window.innerHeight || 800
            // 0 when the panel's top enters at the bottom of the screen, 1 when its bottom leaves the top
            const raw = (vh - r.top) / (vh + r.height)
            return clamp((raw - 0.12) / 0.62, 0, 1)
        }

        let raf, last = performance.now()
        const tick = (now) => {
            raf = requestAnimationFrame(tick)
            const dt = Math.min(0.05, (now - last) / 1000)
            last = now
            if(!s.visible) return
            const t = now / 1000

            // climb: exponential approach, so fast scrolls still read as climbing
            const target = targetClimb()
            const prev = s.climb
            s.climb += (target - s.climb) * (1 - Math.exp(-dt * 5))
            s.climbV = (s.climb - prev) / Math.max(dt, 1e-3)

            // rope pendulum
            const wind = reduce ? 0 : 0.035 * Math.sin(t * 0.7) + 0.02 * Math.sin(t * 1.9)
            if(s.grab !== null) {
                const acc = -GRAB_K * (s.theta - s.grab) - 2 * Math.sqrt(GRAB_K) * s.omega
                s.omega += acc * dt
            } else {
                s.omega += (-K * s.theta - C * s.omega + wind) * dt
            }
            s.theta += s.omega * dt
            if(Math.abs(s.theta) > MAX_SWING) {
                // soft stop at the limit instead of sticking to it
                s.theta = Math.sign(s.theta) * MAX_SWING
                s.omega *= -0.25
            }

            // rope shape: the bottom swings furthest, the middle lags a little behind
            const bottom = { x: ANCHOR.x + Math.sin(s.theta) * ROPE_LEN, y: ANCHOR.y + Math.cos(s.theta) * ROPE_LEN }
            const ctrl = {
                x: ANCHOR.x + (bottom.x - ANCHOR.x) * 0.38 - s.omega * 14,
                y: ANCHOR.y + (bottom.y - ANCHOR.y) * 0.5,
            }
            const ropeD = `M${ANCHOR.x},${ANCHOR.y}Q${ctrl.x.toFixed(1)},${ctrl.y.toFixed(1)} ${bottom.x.toFixed(1)},${bottom.y.toFixed(1)}`
            ropeRef.current.setAttribute("d", ropeD)
            ropeTwistRef.current.setAttribute("d", ropeD)
            // the twist texture slides as he climbs, so the rope reads as passing through his hands
            ropeTwistRef.current.setAttribute("stroke-dashoffset", (s.climb * 140).toFixed(1))

            // climber position on the rope
            const along = 0.76 - s.climb * 0.6
            const pos = bez(ANCHOR, ctrl, bottom, along)
            const tan = bezTangent(ANCHOR, ctrl, bottom, along)
            const angle = -Math.atan2(tan.x, tan.y) * 180 / Math.PI
            figRef.current.setAttribute("transform",
                `translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)}) rotate(${angle.toFixed(2)}) scale(${FIG_SCALE})`)

            // pose: hand over hand, legs pinch the rope on the opposite beat
            const phi = s.climb * CLIMB_CYCLES * Math.PI * 2
            const sp = Math.sin(phi)
            const shoulder = { x: -11, y: -15 }
            const hip = { x: -10, y: 15 }
            armBackRef.current.setAttribute("d", limb(shoulder, { x: 0, y: -28 + 12 * sp }, 15, 1))
            armFrontRef.current.setAttribute("d", limb({ x: -9, y: -15 }, { x: 0.5, y: -28 - 12 * sp }, 15, 1))
            legBackRef.current.setAttribute("d", limb(hip, { x: -6, y: 50 + 5 * sp }, 20, -1))
            legFrontRef.current.setAttribute("d", limb({ x: -8, y: 15 }, { x: 1.5, y: 40 - 6 * sp }, 19, -1))

            // cape: trails against sideways motion, with a slow flutter
            const figVx = s.lastFigX === null ? 0 : (pos.x - s.lastFigX) / Math.max(dt, 1e-3)
            s.lastFigX = pos.x
            const trail = clamp(-figVx * 0.05, -14, 14) - Math.abs(s.climbV) * 3
            s.cape += (trail - s.cape) * (1 - Math.exp(-dt * 6))
            const flutter = reduce ? 0 : Math.sin(t * 2.4) * 1.6 + Math.sin(t * 3.7) * 0.8
            capeRef.current.setAttribute("d", capePath(s.cape, flutter))

            // HUD
            const alt = Math.round(s.climb * MAX_ALT)
            if(alt !== s.alt) {
                s.alt = alt
                altRef.current.textContent = String(alt).padStart(3, "0")
            }
            meterDotRef.current.setAttribute("cy", (380 - s.climb * 300).toFixed(1))
        }
        raf = requestAnimationFrame(tick)

        const io = new IntersectionObserver(([e]) => { s.visible = e.isIntersecting }, { rootMargin: "100px" })
        io.observe(wrapRef.current)

        // grab and swing: horizontal drag sets where the rope bottom should be
        const svg = svgRef.current
        const toSvgX = (e) => {
            const r = svg.getBoundingClientRect()
            return (e.clientX - r.left) / r.width * W
        }
        const angleFor = (x) => clamp(Math.asin(clamp((x - ANCHOR.x) / ROPE_LEN, -1, 1)) * 1.6, -MAX_SWING, MAX_SWING)
        let grabOffset = 0
        const onDown = (e) => {
            grabOffset = s.theta - angleFor(toSvgX(e))
            s.grab = s.theta
            svg.classList.add("is-grabbing")
            svg.setPointerCapture?.(e.pointerId)
        }
        const onMove = (e) => {
            if(s.grab === null) return
            s.grab = clamp(angleFor(toSvgX(e)) + grabOffset, -MAX_SWING, MAX_SWING)
        }
        const onUp = () => {
            if(s.grab === null) return
            s.grab = null   // let go: keeps its speed and swings out
            s.omega = clamp(s.omega, -1.6, 1.6)
            svg.classList.remove("is-grabbing")
        }
        svg.addEventListener("pointerdown", onDown)
        svg.addEventListener("pointermove", onMove)
        svg.addEventListener("pointerup", onUp)
        svg.addEventListener("pointercancel", onUp)

        return () => {
            cancelAnimationFrame(raf)
            io.disconnect()
            svg.removeEventListener("pointerdown", onDown)
            svg.removeEventListener("pointermove", onMove)
            svg.removeEventListener("pointerup", onUp)
            svg.removeEventListener("pointercancel", onUp)
        }
    }, [])

    return (
        <div className={`rope-scene`} ref={wrapRef}>
            <svg ref={svgRef}
                 className={`rope-scene-svg`}
                 viewBox={`0 0 ${W} ${H}`}
                 preserveAspectRatio="xMidYMid slice"
                 role="img"
                 aria-label="A caped figure climbing a rope over a city at night. Scroll to climb, drag sideways to swing the rope.">
                <defs>
                    <radialGradient id="rc-moon-glow" cx="0.5" cy="0.5" r="0.5">
                        <stop offset="0" stopColor="#ffd9ec" stopOpacity="0.55"/>
                        <stop offset="0.35" stopColor="#ff7ac2" stopOpacity="0.16"/>
                        <stop offset="1" stopColor="#ff7ac2" stopOpacity="0"/>
                    </radialGradient>
                    <radialGradient id="rc-moon" cx="0.42" cy="0.4" r="0.6">
                        <stop offset="0" stopColor="#fff6f0"/>
                        <stop offset="0.7" stopColor="#f3dcd4"/>
                        <stop offset="1" stopColor="#d9bdb6"/>
                    </radialGradient>
                    <linearGradient id="rc-city" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#141219"/>
                        <stop offset="1" stopColor="#09080c"/>
                    </linearGradient>
                </defs>

                {/* sky */}
                <g className={`rc-stars`}>
                    {stars.map((st, i) => (
                        <circle key={i} cx={st.x} cy={st.y} r={st.s}
                                style={{ animationDelay: `${st.delay}s`, animationDuration: `${st.dur}s` }}/>
                    ))}
                </g>
                {/* the moon sits behind the rope, so he crosses it on the way up */}
                <circle cx="262" cy="150" r="170" fill="url(#rc-moon-glow)"/>
                <circle cx="262" cy="150" r="66" fill="url(#rc-moon)"/>
                <circle cx="240" cy="134" r="10" fill="#e6cdc6" opacity="0.5"/>
                <circle cx="284" cy="172" r="7" fill="#e6cdc6" opacity="0.4"/>

                {/* far fog */}
                <g className={`rc-fog rc-fog-far`}>
                    <ellipse cx="200" cy="300" rx="260" ry="26"/>
                    <ellipse cx="560" cy="290" rx="220" ry="22"/>
                </g>

                {/* skyline */}
                <g className={`rc-city`}>
                    {skyline.buildings.map((b, i) => (
                        <g key={i}>
                            <rect x={b.x} y={b.top} width={b.w} height={b.h + 2} fill="url(#rc-city)"/>
                            {b.spire && <rect x={b.x + b.w / 2 - 1.5} y={b.top - 22} width="3" height="22" fill="#141219"/>}
                        </g>
                    ))}
                    {skyline.windows.map((w, i) => (
                        <rect key={i} x={w.x} y={w.y} width="4" height="5"
                              className={`rc-window ${w.warm ? "is-warm" : "is-pink"} ${w.flicker ? "is-flicker" : ""}`}
                              style={w.flicker ? { animationDelay: `${w.delay}s` } : undefined}/>
                    ))}
                </g>

                {/* near fog */}
                <g className={`rc-fog rc-fog-near`}>
                    <ellipse cx="420" cy="420" rx="320" ry="34"/>
                </g>

                {/* ledge the rope hangs from */}
                <rect x="0" y="0" width={W} height="14" fill="#0c0b0f"/>
                <rect x="0" y="13" width={W} height="1.5" fill="#2a2630"/>
                <path d={`M${ANCHOR.x - 7},12 L${ANCHOR.x + 7},12 L${ANCHOR.x + 4},20 L${ANCHOR.x - 4},20 Z`} fill="#3a3640"/>

                {/* rope */}
                <path ref={ropeRef} className={`rc-rope`}/>
                <path ref={ropeTwistRef} className={`rc-rope-twist`}/>

                {/* climber */}
                <g ref={figRef} className={`rc-figure`}>
                    <path ref={capeRef} className={`rc-cape`}/>
                    <path ref={legBackRef} className={`rc-limb`}/>
                    <path ref={armBackRef} className={`rc-limb`}/>
                    <path className={`rc-body`} d="M-21,-19 Q-12,-24 -3,-19 Q-3,-6 -5,6 Q-6,15 -9,16.5 Q-14,17.5 -16.5,14 Q-19,2 -21,-19 Z"/>
                    <path className={`rc-body`}
                          d="M-5,-28a7,7 0 1,1 -14,0a7,7 0 1,1 14,0Z M-17.5,-32 L-16.5,-41 L-13.5,-34.5Z M-10.5,-34.5 L-7.5,-41 L-6.5,-32Z"/>
                    <path ref={legFrontRef} className={`rc-limb`}/>
                    <path ref={armFrontRef} className={`rc-limb`}/>
                </g>

                {/* HUD */}
                <line x1="572" y1="80" x2="572" y2="380" className={`rc-meter`}/>
                <circle ref={meterDotRef} cx="572" cy="380" r="3.5" className={`rc-meter-dot`}/>
            </svg>

            <div className={`rope-scene-hud`}>
                <span className={`rope-scene-label`}>ALT</span>
                <span className={`rope-scene-alt`}><span ref={altRef}>000</span> m</span>
            </div>

            <p className={`rope-scene-hint`}>Scroll to climb. Grab the rope and drag sideways to swing it.</p>
        </div>
    )
}

export default ArticleRopeClimb
