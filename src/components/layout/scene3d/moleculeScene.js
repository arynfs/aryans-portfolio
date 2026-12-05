/**
 * Background 3D scene: graphene sheets (honeycomb lines) drifting in fog.
 * - each section has its own spot along the z axis, and the camera flies there when the section changes
 * - scrolling inside a section moves the camera forward a bit more
 * - the mouse tilts the camera
 */
import * as THREE from "three"

const STEP = 26                 // distance between two section spots
const SCROLL_TRAVEL = 18        // extra distance covered by scrolling one section to the end
const SHEET_GAP = 45            // one graphene sheet every SHEET_GAP units

export function createMoleculeScene(container, {sectionIds = [], reducedMotion = false, mobile = false} = {}) {
    const renderer = new THREE.WebGLRenderer({antialias: !mobile, powerPreference: "high-performance"})
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const fog = new THREE.FogExp2(0x0c0c0c, 0.04)
    scene.fog = fog

    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120)
    camera.position.set(0, 0, 8)

    // ---------- graphene sheets (honeycomb lines) ----------
    const sheetGeo = buildHoneycomb(mobile ? 22 : 30, mobile ? 14 : 18, 0.9)
    const sheetMat = new THREE.LineBasicMaterial({color: 0xff7ac2, transparent: true, opacity: 0.16, fog: true})
    const sheets = []
    for (let i = 0; i < 3; i++) {
        const sheet = new THREE.LineSegments(sheetGeo, sheetMat)
        sheet.userData.baseZ = -i * SHEET_GAP - 20
        sheet.userData.side = i % 2 === 0 ? 1 : -1
        scene.add(sheet)
        sheets.push(sheet)
    }

    // ---------- state ----------
    const state = {
        sectionIndex: 0,
        scrollProgress: 0,
        mouse: new THREE.Vector2(0, 0),         // -1..1
        mouseSmooth: new THREE.Vector2(0, 0),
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
        state.mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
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
    let lastBg = ""

    const _readTheme = () => {
        const bg = getComputedStyle(document.documentElement).getPropertyValue("--theme-background").trim() || "#0c0c0c"
        if (bg === lastBg) return
        lastBg = bg
        bgColor.set(bg)
        renderer.setClearColor(bgColor, 1)
        fog.color.copy(bgColor)
        const light = bgColor.getHSL({h: 0, s: 0, l: 0}).l > 0.5
        sheetMat.opacity = light ? 0.28 : 0.16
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

        // sheets are recycled so there is always one ahead, tilted and slowly turning
        const camZ = camera.position.z
        for (const sheet of sheets) {
            const span = SHEET_GAP * sheets.length
            const rel = ((camZ - 10 - sheet.userData.baseZ) % span + span) % span
            sheet.position.set(sheet.userData.side * 7, -2, camZ - 10 - rel + 4)
            sheet.rotation.set(-1.1, sheet.userData.side * 0.5 + t * 0.03 * sheet.userData.side, 0.2)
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
            sheetGeo.dispose()
            sheetMat.dispose()
            renderer.dispose()
            renderer.domElement.remove()
        }
    }
}

/** Flat honeycomb lattice (graphene) as line segments, centred at the origin in the XY plane. */
function buildHoneycomb(cols, rows, a) {
    const pts = []
    const w = Math.sqrt(3) * a
    const h = 1.5 * a
    const corner = (cx, cy, k) => {
        const ang = Math.PI / 6 + k * Math.PI / 3
        return [cx + a * Math.cos(ang), cy + a * Math.sin(ang)]
    }
    const ox = -cols * w / 2
    const oy = -rows * h / 2
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const cx = ox + c * w + (r % 2) * w / 2
            const cy = oy + r * h
            // three edges per hexagon is enough to tile without drawing every edge twice
            for (let k = 0; k < 3; k++) {
                const [x1, y1] = corner(cx, cy, k)
                const [x2, y2] = corner(cx, cy, k + 1)
                pts.push(x1, y1, 0, x2, y2, 0)
            }
        }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3))
    return geo
}
