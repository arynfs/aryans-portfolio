/**
 * Background 3D scene: spider webs hanging in the fog.
 * - each section has its own spot along the z axis, and the camera flies there when the section changes
 * - scrolling inside a section moves the camera forward a bit more
 * - the mouse tilts the camera, and webs near the cursor shiver
 */
import * as THREE from "three"

const STEP = 26                 // distance between two section spots
const SCROLL_TRAVEL = 18        // extra distance covered by scrolling one section to the end
const WEB_GAP = 30              // one web every WEB_GAP units along z

// where the webs hang, relative to the camera path (x, y, tilt). Cycled through.
const SPOTS = [
    {x: 9, y: 3.5, yaw: -0.45},
    {x: -10, y: -2.5, yaw: 0.5},
    {x: 7, y: -4, yaw: -0.35},
    {x: -8, y: 4, yaw: 0.4}
]

export function createWebScene(container, {sectionIds = [], reducedMotion = false, mobile = false} = {}) {
    const renderer = new THREE.WebGLRenderer({antialias: !mobile, powerPreference: "high-performance"})
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const fog = new THREE.FogExp2(0x0c0c0c, 0.038)
    scene.fog = fog

    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120)
    camera.position.set(0, 0, 8)

    // ---------- webs ----------
    const webMat = new THREE.LineBasicMaterial({color: 0xe4e7ef, transparent: true, opacity: 0.17, fog: true})
    const geometries = [buildSpiderWeb(1), buildSpiderWeb(2), buildSpiderWeb(3)]
    const webs = []
    const count = mobile ? 3 : 4
    for (let i = 0; i < count; i++) {
        const web = new THREE.LineSegments(geometries[i % geometries.length], webMat)
        const spot = SPOTS[i % SPOTS.length]
        web.userData = {
            baseZ: -i * WEB_GAP - 14,
            spot,
            scale: 0.85 + (i % 3) * 0.15,
            phase: i * 1.7,
            shiver: 0            // goes up when the cursor passes over the web, then decays
        }
        scene.add(web)
        webs.push(web)
    }

    // ---------- state ----------
    const state = {
        sectionIndex: 0,
        scrollProgress: 0,
        mouse: new THREE.Vector2(0, 0),         // -1..1
        mouseSmooth: new THREE.Vector2(0, 0),
        mouseSpeed: 0,
        camZ: 8,
        camRotY: 0,
        running: true,
        frame: 0
    }

    const _targetZ = () => 8 - state.sectionIndex * STEP - state.scrollProgress * SCROLL_TRAVEL
    const _targetRotY = () => (state.sectionIndex % 2 === 0 ? 1 : -1) * 0.18 * Math.min(state.sectionIndex, 1)

    // ---------- events ----------
    const _indexFromHash = () => {
        const id = window.location.hash.replace("#", "")
        const index = sectionIds.indexOf(id)
        return index >= 0 ? index : 0
    }
    const onHash = () => {
        state.sectionIndex = _indexFromHash()
        state.scrollProgress = 0
    }
    const onScroll = (e) => {
        state.scrollProgress = Math.max(0, Math.min(1, e.detail?.progress || 0))
    }
    const onPointer = (e) => {
        const x = (e.clientX / window.innerWidth) * 2 - 1
        const y = -(e.clientY / window.innerHeight) * 2 + 1
        state.mouseSpeed += Math.hypot(x - state.mouse.x, y - state.mouse.y)
        state.mouse.set(x, y)
    }
    const onResize = () => {
        const w = container.clientWidth || window.innerWidth
        const h = container.clientHeight || window.innerHeight
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
    }
    const onVisibility = () => {
        state.running = !document.hidden
        if (state.running) {
            clock.getDelta()
            loop()
        }
    }

    window.addEventListener("hashchange", onHash)
    window.addEventListener("section-scroll", onScroll)
    window.addEventListener("pointermove", onPointer, {passive: true})
    window.addEventListener("resize", onResize)
    document.addEventListener("visibilitychange", onVisibility)

    // ---------- per frame ----------
    const bgColor = new THREE.Color()
    const projected = new THREE.Vector3()
    let lastBg = ""

    const _readTheme = () => {
        const bg = getComputedStyle(document.documentElement).getPropertyValue("--theme-background").trim() || "#0c0c0c"
        if (bg === lastBg) return
        lastBg = bg
        bgColor.set(bg)
        renderer.setClearColor(bgColor, 1)
        fog.color.copy(bgColor)
        const light = bgColor.getHSL({h: 0, s: 0, l: 0}).l > 0.5
        webMat.color.set(light ? 0x3a3d48 : 0xe4e7ef)
        webMat.opacity = light ? 0.22 : 0.17
    }

    const _update = (dt, t) => {
        // camera flies toward its target; frame-rate independent smoothing.
        // with reduced motion the camera jumps instead, but mouse-driven motion stays
        const kFly = reducedMotion ? 1 : 1 - Math.exp(-dt * 2.4)
        const kMouse = 1 - Math.exp(-dt * 3.0)
        state.camZ += (_targetZ() - state.camZ) * kFly
        state.camRotY += (_targetRotY() - state.camRotY) * kFly
        state.mouseSmooth.lerp(state.mouse, kMouse)

        camera.position.set(state.mouseSmooth.x * 1.4, state.mouseSmooth.y * 0.9, state.camZ)
        camera.rotation.set(state.mouseSmooth.y * 0.06, state.camRotY - state.mouseSmooth.x * 0.08, 0)
        camera.updateMatrixWorld()

        const speed = Math.min(state.mouseSpeed, 0.4)
        state.mouseSpeed = 0

        // webs are recycled so there is always one ahead; they sway a little in the air
        const camZ = camera.position.z
        const span = WEB_GAP * webs.length
        for (const web of webs) {
            const d = web.userData
            const rel = ((camZ - 6 - d.baseZ) % span + span) % span
            web.position.set(d.spot.x, d.spot.y, camZ - 6 - rel + 2)
            web.scale.setScalar(d.scale)

            // cursor passing over the web on screen makes it shiver
            projected.copy(web.position).project(camera)
            const near = Math.hypot(projected.x - state.mouse.x, projected.y - state.mouse.y)
            if (projected.z < 1 && near < 0.45) d.shiver = Math.min(d.shiver + speed * (1 - near / 0.45) * 2.5, 1)
            d.shiver *= Math.exp(-dt * 2.2)

            const sway = Math.sin(t * 0.5 + d.phase) * 0.04
            const shake = d.shiver * Math.sin(t * 22 + d.phase) * 0.05
            web.rotation.set(-0.12 + sway * 0.5 + shake, d.spot.yaw + sway, Math.sin(t * 0.2 + d.phase) * 0.05 + shake)
        }
    }

    // ---------- loop ----------
    const clock = new THREE.Clock()
    const timeScale = reducedMotion ? 0.35 : 1
    let rafId = 0
    const loop = () => {
        if (!state.running) return
        rafId = requestAnimationFrame(loop)
        const dt = Math.min(clock.getDelta(), 0.05)
        if (state.frame++ % 60 === 0) _readTheme()
        _update(dt, clock.elapsedTime * timeScale)
        renderer.render(scene, camera)
    }

    _readTheme()
    state.sectionIndex = _indexFromHash()
    state.camZ = _targetZ() + (reducedMotion ? 0 : 30)    // start a little behind and fly in on load
    onResize()
    loop()

    return {
        setSectionIds(ids) {
            sectionIds = ids
            onHash()
        },
        dispose() {
            state.running = false
            cancelAnimationFrame(rafId)
            window.removeEventListener("hashchange", onHash)
            window.removeEventListener("section-scroll", onScroll)
            window.removeEventListener("pointermove", onPointer)
            window.removeEventListener("resize", onResize)
            document.removeEventListener("visibilitychange", onVisibility)
            geometries.forEach(g => g.dispose())
            webMat.dispose()
            renderer.dispose()
            renderer.domElement.remove()
        }
    }
}

/**
 * An orb-weaver style web as line segments in the XY plane, centred at the origin:
 * uneven radial spokes, a small hub, a capture spiral that sags between spokes,
 * a frame thread around the outside and a few long anchor lines.
 */
function buildSpiderWeb(seed) {
    let s = seed * 9301 + 49297
    const rand = () => {
        s = (s * 9301 + 49297) % 233280
        return s / 233280
    }

    const pts = []
    const line = (x1, y1, x2, y2) => pts.push(x1, y1, 0, x2, y2, 0)

    const R = 10
    const N = 17 + Math.floor(rand() * 5)
    const spokes = []
    for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 + (rand() - 0.5) * 0.18
        const len = R * (0.82 + rand() * 0.22)
        spokes.push({a, len, cos: Math.cos(a), sin: Math.sin(a)})
    }

    // spokes and frame
    for (let i = 0; i < N; i++) {
        const p = spokes[i], q = spokes[(i + 1) % N]
        line(0, 0, p.cos * p.len, p.sin * p.len)
        line(p.cos * p.len, p.sin * p.len, q.cos * q.len, q.sin * q.len)
    }

    // anchor threads running off to the "branches"
    for (let k = 0; k < 4; k++) {
        const p = spokes[Math.floor((k / 4) * N + rand() * 2) % N]
        const ext = 6 + rand() * 6
        line(p.cos * p.len, p.sin * p.len, p.cos * (p.len + ext), p.sin * (p.len + ext))
    }

    // hub: a few tight irregular rings
    for (let ring = 0; ring < 3; ring++) {
        const r = 0.35 + ring * 0.28
        for (let i = 0; i < N; i++) {
            const p = spokes[i], q = spokes[(i + 1) % N]
            line(p.cos * r, p.sin * r, q.cos * r, q.sin * r)
        }
    }

    // capture spiral: radius grows a little at every spoke, each span sags toward the hub
    const start = 1.6
    const pitch = 0.42
    const SUB = 4
    let r = start
    for (let turn = 0; r < R * 0.98; turn++) {
        for (let i = 0; i < N; i++) {
            const p = spokes[i], q = spokes[(i + 1) % N]
            const r1 = r
            const r2 = r + pitch / N
            r = r2
            if (r1 > p.len * 0.96 || r2 > q.len * 0.96) continue
            if (rand() < 0.03) continue          // a few broken threads look more natural

            const ax = p.cos * r1, ay = p.sin * r1
            const bx = q.cos * r2, by = q.sin * r2
            // sag: pull the middle of the span toward the centre
            const mx = (ax + bx) / 2, my = (ay + by) / 2
            const sag = 0.92 - rand() * 0.03
            const cx = mx * sag, cy = my * sag
            let px = ax, py = ay
            for (let k = 1; k <= SUB; k++) {
                const t = k / SUB
                const u = 1 - t
                const x = u * u * ax + 2 * u * t * cx + t * t * bx
                const y = u * u * ay + 2 * u * t * cy + t * t * by
                line(px, py, x, y)
                px = x; py = y
            }
        }
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3))
    return geo
}
