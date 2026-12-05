import "./ArticleBatEmblem.scss"
import React, {useEffect, useRef, useState} from 'react'
import {createPortal} from "react-dom"

/**
 * Not a section. An invisible marker sits after the About Me text. When the reader scrolls
 * past it, the content area darkens and a large black bat swoops into the middle of it.
 * Drag to spin, tap to flip. Scrolling on, clicking the dark area or pressing Esc sends it away.
 * It comes back the next time the reader scrolls up above the marker and down again.
 *
 * The overlay is rendered into document.body, because the page scroller uses transforms,
 * which would break position: fixed inside it.
 */
function ArticleBatEmblem() {
    const markerRef = useRef(null)
    const [open, setOpen] = useState(false)
    const [bounds, setBounds] = useState(null)

    useEffect(() => {
        // The page shifts while it loads, so the marker can flash on screen before anyone scrolls.
        let scrolled = false
        let reached = false
        let armed = true

        const contentBounds = () => {
            // cover the content panel the marker lives in, not the sidebar
            let el = markerRef.current?.parentElement
            while(el && el !== document.body) {
                const r = el.getBoundingClientRect()
                if(r.width > window.innerWidth * 0.45 && r.height > window.innerHeight * 0.5) {
                    return {
                        left: Math.max(0, r.left),
                        width: Math.min(window.innerWidth, r.right) - Math.max(0, r.left),
                    }
                }
                el = el.parentElement
            }
            return { left: 0, width: window.innerWidth }
        }

        const update = () => {
            if(scrolled && reached && armed) {
                armed = false
                setBounds(contentBounds())
                setOpen(true)
            }
            if(!reached) {
                armed = true
                setOpen(false)
            }
        }

        const io = new IntersectionObserver(([e]) => {
            reached = e.isIntersecting || e.boundingClientRect.top < 0
            update()
        }, { threshold: 0, rootMargin: "0px 0px -15% 0px" })
        io.observe(markerRef.current)

        const onScrollIntent = () => {
            if(scrolled) return
            scrolled = true
            update()
        }
        const onKey = (e) => {
            if(["ArrowDown", "PageDown", "End", " ", "Spacebar"].includes(e.key)) onScrollIntent()
        }
        window.addEventListener("wheel", onScrollIntent, { passive: true })
        window.addEventListener("touchmove", onScrollIntent, { passive: true })
        window.addEventListener("keydown", onKey)

        return () => {
            io.disconnect()
            window.removeEventListener("wheel", onScrollIntent)
            window.removeEventListener("touchmove", onScrollIntent)
            window.removeEventListener("keydown", onKey)
        }
    }, [])

    return (
        <>
            <div className={`bat-marker`} ref={markerRef} aria-hidden="true"/>
            {createPortal(<BatReveal open={open} bounds={bounds} onClose={() => setOpen(false)}/>, document.body)}
        </>
    )
}

// Bat shape traced from the reference the site owner supplied (viewBox 352 x 152, mirrored about x = 176).
const BAT_PATH =
    "M176,33 L181,33 L190,20 L193,46 Q196,52 198,55 Q252,58 266,2 Q336,22 350,82 Q306,76 288,107 Q262,96 242,121 Q206,118 176,150 " +
    "Q146,118 110,121 Q90,96 64,107 Q46,76 2,82 Q16,22 86,2 Q100,58 154,55 Q156,52 159,46 L162,20 L171,33 Z"
const BAT_MASK = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 352 152' preserveAspectRatio='none'><path d='${BAT_PATH}'/></svg>`
)}")`

const EDGE_LAYERS = 18     // thin copies stacked along Z to give the bat an edge
const DEPTH = 26           // px, total thickness at full size
const REST_X = 8
const REST_Y = -14
const DRAG_GAIN = 0.4      // degrees per px dragged
const SPRING_K = 80
const SPRING_D = 11        // a little under critical damping, so it lands with a small bounce
const FRICTION = 2.2
const TAP_SLOP = 6
const SETTLE_GUARD = 700   // ms after opening before a scroll can dismiss it
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)"

const nearestFace = (deg) => Math.round((deg - REST_Y) / 180) * 180 + REST_Y
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

function BatReveal({ open, bounds, onClose }) {
    const rootRef = useRef(null)
    const stageRef = useRef(null)
    const batRef = useRef(null)
    const shineRef = useRef(null)
    const openedAt = useRef(0)

    const s = useRef({
        rx: REST_X, ry: REST_Y, vx: 0, vy: 0, tx: REST_X, ty: REST_Y,
        mode: "settle", drag: null,
    }).current

    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

    const settle = () => { s.mode = "settle"; s.tx = REST_X; s.ty = nearestFace(s.ry) }
    const flip = () => { s.mode = "settle"; s.tx = REST_X; s.ty = nearestFace(s.ry) + 180; s.vy += 120 }

    // open / close animation
    useEffect(() => {
        const root = rootRef.current
        const stage = stageRef.current
        root.getAnimations().forEach(a => a.cancel())
        stage.getAnimations().forEach(a => a.cancel())

        if(open) {
            openedAt.current = performance.now()
            root.classList.add("is-open")
            root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" })
            if(reduce) return
            // swoops in from the distance above, spinning, and lands in the middle
            stage.animate([
                { transform: "translateY(-55vh) scale(0.18)", opacity: 0 },
                { transform: "translateY(4vh) scale(1.06)", opacity: 1, offset: 0.7 },
                { transform: "translateY(0) scale(1)", opacity: 1 },
            ], { duration: 1000, easing: EASE_OUT })
            s.mode = "coast"
            s.vx = 0
            s.vy = 1300
        } else if(root.classList.contains("is-open")) {
            const fade = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: "ease-out" })
            if(!reduce) {
                stage.animate([
                    { transform: "translateY(0) scale(1)", opacity: 1 },
                    { transform: "translateY(-60vh) scale(0.3)", opacity: 0 },
                ], { duration: 380, easing: EASE_OUT })
            }
            fade.onfinish = () => root.classList.remove("is-open")
        }
    }, [open])

    // physics loop, only while open
    useEffect(() => {
        if(!open) return
        let raf, last = performance.now(), alive = true
        const tick = (now) => {
            if(!alive) return
            raf = requestAnimationFrame(tick)
            const dt = Math.min(0.05, (now - last) / 1000)
            last = now

            if(s.mode === "coast") {
                s.rx += s.vx * dt
                s.ry += s.vy * dt
                const decay = Math.exp(-FRICTION * dt)
                s.vx *= decay
                s.vy *= decay
                if(Math.hypot(s.vx, s.vy) < 90) settle()
            } else if(s.mode === "settle") {
                const ax = -SPRING_K * (s.rx - s.tx) - SPRING_D * s.vx
                const ay = -SPRING_K * (s.ry - s.ty) - SPRING_D * s.vy
                s.vx += ax * dt
                s.vy += ay * dt
                s.rx += s.vx * dt
                s.ry += s.vy * dt
            }

            const float = reduce || s.mode === "drag" ? 0 : Math.sin(now / 1000) * 8
            batRef.current.style.transform =
                `translateY(${float.toFixed(2)}px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg)`
            const shift = ((s.ry % 360) + 360) % 360
            shineRef.current.style.backgroundPosition = `${(shift / 3.6).toFixed(1)}% ${(50 + s.rx).toFixed(1)}%`
        }
        raf = requestAnimationFrame(tick)
        return () => { alive = false; cancelAnimationFrame(raf) }
    }, [open])

    // input: drag the bat to spin, tap it to flip; scroll, Esc or a click outside closes
    useEffect(() => {
        const root = rootRef.current
        const bat = stageRef.current
        let touchY = null
        let pressOnBat = false

        const onDown = (e) => {
            pressOnBat = bat.contains(e.target)
            if(!pressOnBat) return
            s.mode = "drag"
            s.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false }
            s.vx = s.vy = 0
            root.classList.add("is-grabbing")
            try { root.setPointerCapture(e.pointerId) } catch(_) { /* pointer already gone */ }
        }
        const onMove = (e) => {
            if(!s.drag) return
            const now = performance.now()
            const dx = e.clientX - s.drag.x
            const dy = e.clientY - s.drag.y
            const dt = Math.max(0.008, (now - s.drag.t) / 1000)
            if(Math.hypot(e.clientX - s.drag.sx, e.clientY - s.drag.sy) > TAP_SLOP) s.drag.moved = true
            s.ry += dx * DRAG_GAIN
            s.rx -= dy * DRAG_GAIN
            s.vy = 0.6 * s.vy + 0.4 * (dx * DRAG_GAIN / dt)
            s.vx = 0.6 * s.vx + 0.4 * (-dy * DRAG_GAIN / dt)
            s.drag.x = e.clientX
            s.drag.y = e.clientY
            s.drag.t = now
        }
        const onUp = () => {
            if(!s.drag) return
            const { moved, t } = s.drag
            s.drag = null
            root.classList.remove("is-grabbing")
            if(!moved) { flip(); return }
            if(performance.now() - t > 100 || Math.hypot(s.vx, s.vy) < 200) settle()
            else {
                s.vx = clamp(s.vx, -1800, 1800)
                s.vy = clamp(s.vy, -1800, 1800)
                s.mode = "coast"
            }
        }
        const onClick = () => {
            // pointer capture can retarget the click to the overlay, so go by where the press started
            if(!pressOnBat) onClose()
        }
        const canDismiss = () => performance.now() - openedAt.current > SETTLE_GUARD
        const onWheel = (e) => {
            e.preventDefault()
            if(canDismiss() && Math.abs(e.deltaY) > 4) onClose()
        }
        const onTouchStart = (e) => {
            if(!bat.contains(e.target)) touchY = e.touches[0].clientY
        }
        const onTouchMove = (e) => {
            if(touchY === null) return
            if(canDismiss() && Math.abs(e.touches[0].clientY - touchY) > 30) {
                touchY = null
                onClose()
            }
        }
        const onKey = (e) => {
            if(!root.classList.contains("is-open")) return
            if(e.key === "Escape") onClose()
            else if(e.key === "Enter") { e.preventDefault(); flip() }
            else if(e.key === "ArrowLeft") { s.mode = "settle"; s.vy -= 300 }
            else if(e.key === "ArrowRight") { s.mode = "settle"; s.vy += 300 }
            else if(["ArrowDown", "PageDown", " "].includes(e.key) && canDismiss()) onClose()
        }

        root.addEventListener("pointerdown", onDown)
        root.addEventListener("pointermove", onMove)
        root.addEventListener("pointerup", onUp)
        root.addEventListener("pointercancel", onUp)
        root.addEventListener("click", onClick)
        root.addEventListener("wheel", onWheel, { passive: false })
        root.addEventListener("touchstart", onTouchStart, { passive: true })
        root.addEventListener("touchmove", onTouchMove, { passive: true })
        window.addEventListener("keydown", onKey)
        return () => {
            root.removeEventListener("pointerdown", onDown)
            root.removeEventListener("pointermove", onMove)
            root.removeEventListener("pointerup", onUp)
            root.removeEventListener("pointercancel", onUp)
            root.removeEventListener("click", onClick)
            root.removeEventListener("wheel", onWheel)
            root.removeEventListener("touchstart", onTouchStart)
            root.removeEventListener("touchmove", onTouchMove)
            window.removeEventListener("keydown", onKey)
        }
    }, [onClose])

    const maskStyle = { WebkitMaskImage: BAT_MASK, maskImage: BAT_MASK }
    const style = bounds ? { left: bounds.left + "px", width: bounds.width + "px" } : undefined

    return (
        <div className={`bat-reveal`}
             ref={rootRef}
             style={style}
             role="dialog"
             aria-modal="false"
             aria-hidden={!open}
             aria-label="Bat emblem. Drag to spin it, press Enter to flip it, Escape to close.">
            <div className={`bat-reveal-light`} aria-hidden="true"/>
            <div className={`bat-reveal-stage`} ref={stageRef}>
                <div className={`bat-reveal-body`} ref={batRef}>
                    {Array.from({ length: EDGE_LAYERS }, (_, i) => (
                        <div key={i}
                             className={`bat-reveal-edge`}
                             style={{ ...maskStyle, transform: `translateZ(${(-DEPTH / 2 + (i + 0.5) * DEPTH / EDGE_LAYERS).toFixed(2)}px)` }}/>
                    ))}
                    <div className={`bat-reveal-face bat-reveal-front`}
                         style={{ ...maskStyle, transform: `translateZ(${DEPTH / 2}px)` }}>
                        <div className={`bat-reveal-shine`} ref={shineRef}/>
                    </div>
                    <div className={`bat-reveal-face bat-reveal-back`}
                         style={{ ...maskStyle, transform: `rotateY(180deg) translateZ(${DEPTH / 2}px)` }}/>
                </div>
            </div>
        </div>
    )
}

export default ArticleBatEmblem
