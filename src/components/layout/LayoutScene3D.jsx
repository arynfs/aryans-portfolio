import "./LayoutScene3D.scss"
import React, {useEffect, useRef, useState} from 'react'
import LayoutAnimatedBackground from "/src/components/layout/LayoutAnimatedBackground.jsx"

/**
 * Full-screen three.js background (graphene sheets) that reacts to the
 * active section, the scroll position and the mouse. three.js is loaded lazily so the
 * first paint is not blocked. Falls back to the old 2D background if WebGL is missing.
 */
function LayoutScene3D() {
    const containerRef = useRef(null)
    const [fallback, setFallback] = useState(false)
    const [ready, setReady] = useState(false)

    useEffect(() => {
        if (!_hasWebGL()) {
            setFallback(true)
            return
        }

        let disposed = false
        let sceneApi = null

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches

        Promise.all([
            import("/src/components/layout/scene3d/moleculeScene.js"),
            fetch(`${import.meta.env.BASE_URL}data/sections.json`).then(r => r.json()).catch(() => null)
        ]).then(([module, sectionsData]) => {
            if (disposed || !containerRef.current) return
            const sectionIds = sectionsData?.sections?.map(s => s.id) || []
            try {
                sceneApi = module.createMoleculeScene(containerRef.current, {sectionIds, reducedMotion, mobile})
                requestAnimationFrame(() => !disposed && setReady(true))
            }
            catch (e) {
                setFallback(true)
            }
        }).catch(() => setFallback(true))

        return () => {
            disposed = true
            sceneApi?.dispose()
        }
    }, [])

    // 3D tilt on cards, one delegated listener for the whole page
    useEffect(() => {
        const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        if (!fine) return

        const selector = TILT_TARGETS.join(",")
        const MAX = reduce ? 3 : 7   // degrees; the tilt follows the mouse, so it stays on (smaller) with reduced motion
        let current = null

        const reset = (el) => {
            el.classList.remove("is-tilting")
            el.style.setProperty("--tilt-x", "0deg")
            el.style.setProperty("--tilt-y", "0deg")
        }

        const onMove = (e) => {
            const el = e.target.closest?.(selector)
            if (current && current !== el) reset(current)
            current = el
            if (!el) return
            const r = el.getBoundingClientRect()
            const px = (e.clientX - r.left) / r.width - 0.5
            const py = (e.clientY - r.top) / r.height - 0.5
            el.classList.add("is-tilting")
            el.style.setProperty("--tilt-x", `${(-py * MAX).toFixed(2)}deg`)
            el.style.setProperty("--tilt-y", `${(px * MAX).toFixed(2)}deg`)
        }
        const onLeave = () => {
            if (current) reset(current)
            current = null
        }

        window.addEventListener("pointermove", onMove, {passive: true})
        document.documentElement.addEventListener("pointerleave", onLeave)
        return () => {
            window.removeEventListener("pointermove", onMove)
            document.documentElement.removeEventListener("pointerleave", onLeave)
        }
    }, [])

    if (fallback)
        return <LayoutAnimatedBackground/>

    return (
        <div className={`layout-scene-3d ${ready ? "is-ready" : ""}`}
             ref={containerRef}
             aria-hidden={true}/>
    )
}

const TILT_TARGETS = [
    ".article-cards-item",
    ".article-info-list-item",
    ".article-portfolio-item",
    ".article-skills-item",
    ".article-stack-item"
]

function _hasWebGL() {
    try {
        const canvas = document.createElement("canvas")
        return !!(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")))
    }
    catch (e) {
        return false
    }
}

export default LayoutScene3D
