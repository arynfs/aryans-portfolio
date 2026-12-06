import "./OfflineGame.scss"
import React, {useEffect, useRef, useState} from 'react'

/**
 * Shows a small runner game when the connection drops: Batman runs over the
 * Gotham rooftops and jumps the gears. Opens on the browser's "offline" event
 * (or if the page loads offline from the service worker cache).
 * Add ?play to the URL to open it while online.
 */
function OfflineGame() {
    const forced = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("play")
    const [open, setOpen] = useState(forced || (typeof navigator !== "undefined" && navigator.onLine === false))
    // "back online" is only shown after a real disconnect, not when opened with ?play
    const [backOnline, setBackOnline] = useState(false)

    useEffect(() => {
        const goOffline = () => { setBackOnline(false); setOpen(true) }
        const goOnline = () => setBackOnline(true)
        window.addEventListener("offline", goOffline)
        window.addEventListener("online", goOnline)
        return () => {
            window.removeEventListener("offline", goOffline)
            window.removeEventListener("online", goOnline)
        }
    }, [])

    if (!open) return null
    return <OfflineGameDialog online={backOnline} onClose={() => setOpen(false)}/>
}

function OfflineGameDialog({ online, onClose }) {
    const canvasRef = useRef(null)
    const [score, setScore] = useState(0)
    const [best, setBest] = useState(() => Number(localStorage.getItem("batRunBest") || 0))

    useEffect(() => {
        const game = createBatRun(canvasRef.current, {
            onScore: setScore,
            onBest: (b) => {
                setBest(b)
                localStorage.setItem("batRunBest", String(b))
            },
            best: Number(localStorage.getItem("batRunBest") || 0)
        })
        return () => game.dispose()
    }, [])

    return (
        <div className={`offline-game`} role={`dialog`} aria-modal={true} aria-label={`You are offline`}>
            <div className={`offline-game-inner`}>
                <button type={`button`} className={`offline-game-close`} onClick={onClose} aria-label={`Close`}>
                    <i className={`fa-solid fa-xmark`}/>
                </button>

                <p className={`offline-game-kicker`}>{online ? "Connection is back" : "No connection"}</p>
                <h2 className={`offline-game-title`}>{online ? "You're back online" : "You're offline"}</h2>
                <p className={`offline-game-text`}>
                    Help Batman jump the gears while the internet comes back.{" "}
                    <span className={`offline-game-mouse`}>Press Space to jump.</span>
                    <span className={`offline-game-touch`}>Tap the game to jump.</span>
                </p>

                <canvas ref={canvasRef} className={`offline-game-canvas`}/>

                <p className={`offline-game-score`}>
                    <span>Score <b>{score}</b></span>
                    <span>Best <b>{best}</b></span>
                </p>

                {online && (
                    <button type={`button`} className={`offline-game-back`} onClick={onClose}>
                        Back to the site
                    </button>
                )}
            </div>
        </div>
    )
}

// ------------------------------------------------------------------ game

const W = 720
const H = 220
const GROUND = 188
const GRAVITY = 2300
const JUMP_V = -780
const BAT_SCALE = 1.4

function createBatRun(canvas, {onScore, onBest, best}) {
    const ctx = canvas.getContext("2d")
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    // skyline: three parallax layers of buildings, generated once
    const layers = [0.15, 0.35, 0.6].map((speed, li) => {
        const buildings = []
        let x = 0
        while (x < W * 2) {
            const w = 30 + Math.random() * 60
            const h = 40 + Math.random() * (60 + li * 25)
            buildings.push({x, w, h, windows: Math.random() < 0.7})
            x += w + Math.random() * 8
        }
        return {speed, buildings, width: x, shade: ["#16141f", "#100f17", "#0b0a10"][li]}
    })

    const s = {
        state: "ready",          // ready | running | over
        t: 0,
        speed: 330,
        distance: 0,
        score: 0,
        best,
        y: 0,                    // height above ground (negative = up)
        vy: 0,
        holding: false,
        gears: [],
        nextGear: 500,
        scroll: 0
    }

    const reset = () => {
        s.state = "running"
        s.speed = 330
        s.distance = 0
        s.score = 0
        s.y = 0
        s.vy = 0
        s.gears = []
        s.nextGear = 420
        onScore(0)
    }

    const jump = () => {
        if (s.state !== "running") { reset(); s.vy = JUMP_V; return }
        if (s.y >= 0) s.vy = JUMP_V
    }
    const release = () => {
        // short tap = small hop, hold = full jump
        if (s.vy < -320) s.vy *= 0.55
    }

    const onKeyDown = (e) => {
        if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Enter") {
            e.preventDefault()
            if (!s.holding) jump()
            s.holding = true
        }
    }
    const onKeyUp = (e) => {
        if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Enter") {
            s.holding = false
            release()
        }
    }
    const onPointerDown = (e) => { e.preventDefault(); jump() }
    const onPointerUp = () => release()

    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)
    canvas.addEventListener("pointerdown", onPointerDown)
    canvas.addEventListener("pointerup", onPointerUp)

    // ---------- update ----------
    const update = (dt) => {
        s.t += dt
        if (s.state !== "running") return

        s.speed = Math.min(330 + s.distance * 0.035, 760)
        const dx = s.speed * dt
        s.distance += dx
        s.scroll += dx

        // Batman
        s.vy += GRAVITY * dt
        s.y += s.vy * dt
        if (s.y > 0) { s.y = 0; s.vy = 0 }

        // gears
        s.nextGear -= dx
        if (s.nextGear <= 0) {
            const r = 12 + Math.random() * 10
            s.gears.push({x: W + r + 10, r, teeth: 8 + Math.floor(r / 3), angle: 0})
            // sometimes a second gear right behind the first
            if (s.distance > 1500 && Math.random() < 0.25) {
                const r2 = 11 + Math.random() * 6
                s.gears.push({x: W + r + 10 + r + r2 + 4, r: r2, teeth: 8, angle: 0})
            }
            s.nextGear = (300 + Math.random() * 320) * (s.speed / 330) * 0.85
        }
        for (const g of s.gears) {
            g.x -= dx
            g.angle -= (dx / g.r)
        }
        s.gears = s.gears.filter(g => g.x > -40)

        // collision: Batman's body box against each gear circle (slightly forgiving)
        const bx = 90, bw = 18 * BAT_SCALE, bh = 40 * BAT_SCALE
        const top = GROUND + s.y - bh, bottom = GROUND + s.y - 2
        for (const g of s.gears) {
            const cy = GROUND - g.r
            const nx = Math.max(bx - bw / 2, Math.min(g.x, bx + bw / 2))
            const ny = Math.max(top, Math.min(cy, bottom))
            if ((g.x - nx) ** 2 + (cy - ny) ** 2 < (g.r * 0.82) ** 2) {
                s.state = "over"
                if (s.score > s.best) { s.best = s.score; onBest(s.best) }
                return
            }
        }

        const score = Math.floor(s.distance / 12)
        if (score !== s.score) { s.score = score; onScore(score) }
    }

    // ---------- draw ----------
    const draw = () => {
        // sky
        const sky = ctx.createLinearGradient(0, 0, 0, H)
        sky.addColorStop(0, "#1b1726")
        sky.addColorStop(1, "#0a090e")
        ctx.fillStyle = sky
        ctx.fillRect(0, 0, W, H)

        // moon with the bat-signal
        ctx.save()
        ctx.globalAlpha = 0.9
        const moon = ctx.createRadialGradient(600, 52, 6, 600, 52, 70)
        moon.addColorStop(0, "rgba(255, 228, 160, 0.30)")
        moon.addColorStop(1, "rgba(255, 228, 160, 0)")
        ctx.fillStyle = moon
        ctx.fillRect(520, 0, 160, 130)
        ctx.fillStyle = "#e9e1c8"
        ctx.beginPath(); ctx.arc(600, 52, 26, 0, Math.PI * 2); ctx.fill()
        drawBatSymbol(ctx, 600, 53, 34, "#15131c")
        ctx.restore()

        // skyline layers
        layers.forEach((layer, li) => {
            const off = (s.scroll * layer.speed) % layer.width
            ctx.fillStyle = layer.shade
            for (const b of layer.buildings) {
                for (const shift of [0, layer.width]) {
                    const x = b.x - off + shift
                    if (x > W || x + b.w < 0) continue
                    const y = GROUND - 8 - b.h - (2 - li) * 12
                    ctx.fillRect(x, y, b.w, GROUND - y)
                    if (b.windows && li > 0) {
                        ctx.fillStyle = li === 2 ? "rgba(255, 210, 120, 0.16)" : "rgba(255, 210, 120, 0.08)"
                        for (let wy = y + 8; wy < GROUND - 14; wy += 12)
                            for (let wx = x + 5; wx < x + b.w - 6; wx += 10)
                                if (((wx * 7 + wy * 3) | 0) % 5 === 0) ctx.fillRect(wx, wy, 4, 5)
                        ctx.fillStyle = layer.shade
                    }
                }
            }
        })

        // rooftop
        ctx.fillStyle = "#07070a"
        ctx.fillRect(0, GROUND, W, H - GROUND)
        ctx.strokeStyle = "rgba(255, 122, 194, 0.55)"
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(0, GROUND + 0.5); ctx.lineTo(W, GROUND + 0.5); ctx.stroke()
        ctx.fillStyle = "rgba(255, 255, 255, 0.05)"
        const brickOff = s.scroll % 40
        for (let x = -brickOff; x < W; x += 40) ctx.fillRect(x, GROUND + 9, 22, 2)

        // gears
        for (const g of s.gears) drawGear(ctx, g.x, GROUND - g.r, g.r, g.teeth, g.angle)

        // Batman
        drawBatman(ctx, 90, GROUND + s.y, s.t, s.state === "running" ? s.speed : 0, s.y < -1)

        // messages
        if (s.state !== "running") {
            ctx.fillStyle = "rgba(10, 9, 14, 0.55)"
            ctx.fillRect(0, 0, W, H)
            ctx.fillStyle = "#f2f2f5"
            ctx.textAlign = "center"
            ctx.font = "700 20px 'Space Mono', monospace"
            ctx.fillText(s.state === "ready" ? "PRESS SPACE TO START" : "GAME OVER", W / 2, 92)
            ctx.font = "13px 'Space Mono', monospace"
            ctx.fillStyle = "#b9b9c4"
            ctx.fillText(s.state === "ready" ? "or tap the game" : "Space or tap to run again", W / 2, 118)
        }
    }

    let raf = 0
    let last = performance.now()
    const loop = (now) => {
        raf = requestAnimationFrame(loop)
        const dt = Math.min((now - last) / 1000, 1 / 30)
        last = now
        update(dt)
        draw()
    }
    raf = requestAnimationFrame(loop)

    return {
        dispose() {
            cancelAnimationFrame(raf)
            window.removeEventListener("keydown", onKeyDown)
            window.removeEventListener("keyup", onKeyUp)
            canvas.removeEventListener("pointerdown", onPointerDown)
            canvas.removeEventListener("pointerup", onPointerUp)
        }
    }

    // Batman silhouette, facing right, feet at (x, y)
    function drawBatman(ctx, x, y, t, speed, airborne) {
        const run = speed > 0 && !airborne
        const phase = t * (8 + speed / 60)
        const flap = reduced ? 0.4 : (Math.sin(t * 14) * 0.5 + 0.5)

        ctx.save()
        ctx.translate(x, y)
        ctx.scale(BAT_SCALE, BAT_SCALE)
        ctx.lineJoin = "round"
        ctx.lineCap = "round"
        const body = "#0e0e12"
        const rim = "#7a7a90"

        // cape: trails behind, longer and wavier when moving
        const trail = speed > 0 ? 20 + Math.min(speed / 40, 12) : 8
        ctx.fillStyle = "#0a0a0d"
        ctx.strokeStyle = rim
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(-4, -36)
        ctx.quadraticCurveTo(-trail * 0.6, -30 - flap * 6, -trail, -18 - flap * 8 + (airborne ? -6 : 0))
        // scalloped hem
        const hemY = -6 + (airborne ? -8 : 0)
        ctx.quadraticCurveTo(-trail * 0.8, hemY - 2, -trail * 0.62, hemY + 3)
        ctx.quadraticCurveTo(-trail * 0.45, hemY - 3, -trail * 0.3, hemY + 2)
        ctx.quadraticCurveTo(-trail * 0.15, hemY - 4, 2, -12)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()

        // limbs are stroked twice: a lighter outline first, then the dark suit on top
        const limb = (pts, width) => {
            for (const [color, w] of [[rim, width + 2], [body, width]]) {
                ctx.strokeStyle = color
                ctx.lineWidth = w
                ctx.beginPath()
                ctx.moveTo(pts[0][0], pts[0][1])
                for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
                ctx.stroke()
            }
        }

        // legs
        const swing = run ? Math.sin(phase) * 0.7 : (airborne ? 0.5 : 0)
        const leg = (a, bend) => {
            const kx = Math.sin(a) * 9, ky = Math.cos(a) * 9
            limb([[0, -16], [kx, -16 + ky], [kx + Math.sin(a - bend) * 8, -16 + ky + Math.cos(a - bend) * 8]], 5)
        }
        if (airborne) { leg(0.9, 1.6); leg(-0.2, 1.2) }
        else { leg(swing, run ? Math.max(0, -Math.sin(phase)) * 1.2 : 0); leg(-swing, run ? Math.max(0, Math.sin(phase)) * 1.2 : 0) }

        // torso
        ctx.fillStyle = body
        ctx.beginPath()
        ctx.moveTo(-6, -36)
        ctx.lineTo(7, -36)
        ctx.lineTo(6, -16)
        ctx.lineTo(-5, -16)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = rim
        ctx.lineWidth = 1
        ctx.stroke()

        // belt
        ctx.fillStyle = "#e8b93c"
        ctx.fillRect(-5, -20, 11, 2.5)

        // arm (swings opposite to the front leg)
        const arm = run ? -swing * 0.8 : (airborne ? -1.2 : 0.2)
        limb([[1, -33], [1 + Math.sin(arm) * 11, -33 + Math.cos(arm) * 11]], 4)

        // cowl with pointed ears, drawn as one outlined shape
        ctx.fillStyle = body
        ctx.strokeStyle = rim
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(-4.2, -44.5)
        ctx.lineTo(-3, -53.5)                 // back ear
        ctx.lineTo(-0.2, -48.2)
        ctx.lineTo(3.6, -48.4)
        ctx.lineTo(6.2, -54)                  // front ear
        ctx.lineTo(8.2, -45)
        ctx.quadraticCurveTo(9.4, -39, 6.5, -36.5)   // jaw
        ctx.lineTo(-2.5, -36.5)
        ctx.quadraticCurveTo(-5.2, -39.5, -4.2, -44.5)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        // eye slit
        ctx.fillStyle = "#f2f2f5"
        ctx.fillRect(4.2, -44, 3.2, 1.3)

        ctx.restore()
    }
}

function drawGear(ctx, cx, cy, r, teeth, angle) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle)
    ctx.beginPath()
    const inner = r * 0.78
    for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2
        const a1 = a0 + (Math.PI * 2 / teeth) * 0.25
        const a2 = a0 + (Math.PI * 2 / teeth) * 0.5
        const a3 = a0 + (Math.PI * 2 / teeth) * 0.75
        ctx.lineTo(Math.cos(a0) * inner, Math.sin(a0) * inner)
        ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r)
        ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r)
        ctx.lineTo(Math.cos(a3) * inner, Math.sin(a3) * inner)
    }
    ctx.closePath()
    const grad = ctx.createLinearGradient(-r, -r, r, r)
    grad.addColorStop(0, "#a3a8b6")
    grad.addColorStop(1, "#4b4f5c")
    ctx.fillStyle = grad
    ctx.fill()
    ctx.strokeStyle = "rgba(255, 122, 194, 0.65)"
    ctx.lineWidth = 1
    ctx.stroke()
    // hub and bore
    ctx.fillStyle = "#2a2c34"
    ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = "#0a090e"
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
}

// simple bat outline for the moon
function drawBatSymbol(ctx, cx, cy, w, color) {
    const s = w / 34
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(s, s)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, -3)
    ctx.lineTo(1.5, -6); ctx.lineTo(2.5, -3)
    ctx.quadraticCurveTo(8, -3, 10, -8)
    ctx.quadraticCurveTo(17, -6, 17, 0)
    ctx.quadraticCurveTo(13, -1, 11, 3)
    ctx.quadraticCurveTo(8, 1, 6, 4)
    ctx.quadraticCurveTo(2, 4, 0, 8)
    ctx.quadraticCurveTo(-2, 4, -6, 4)
    ctx.quadraticCurveTo(-8, 1, -11, 3)
    ctx.quadraticCurveTo(-13, -1, -17, 0)
    ctx.quadraticCurveTo(-17, -6, -10, -8)
    ctx.quadraticCurveTo(-8, -3, -2.5, -3)
    ctx.lineTo(-1.5, -6)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
}

export default OfflineGame
