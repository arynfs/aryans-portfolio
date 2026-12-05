import "./SectionChain.scss"
import React, {useEffect, useRef, useState} from 'react'
import Scrollbar from 'smooth-scrollbar'
import {useNavigation} from "/src/providers/NavigationProvider.jsx"
import {useLocation} from "/src/providers/LocationProvider.jsx"

const THRESHOLD = 260        // how far (px of wheel / finger travel) the reader has to push past the end
const DWELL_MS = 160         // must already be resting at the edge this long, so a fast fling doesn't jump
const IDLE_RESET_MS = 650    // pull drains if the reader stops pushing
const MOUNT_COOLDOWN_MS = 900

/**
 * Scroll past the end of a section to go to the next one (or past the top to go back).
 * The sidebar links keep working as before; this only adds the scroll chaining.
 * @return {{next: Object, prev: Object, progress: Number, direction: Number, go: Function}}
 */
export function useSectionChain(section, enabled) {
    const navigation = useNavigation()
    const location = useLocation()
    const links = navigation.sectionLinks || []
    const index = links.findIndex(link => link.id === section.id)
    const next = index >= 0 ? links[index + 1] : null
    const prev = index > 0 ? links[index - 1] : null

    const [pull, setPull] = useState({direction: 0, progress: 0})
    const linksRef = useRef({next, prev})
    linksRef.current = {next, prev}

    const go = (link) => {
        if (link) location.goToSectionWithId(link.id)
    }

    useEffect(() => {
        if (!enabled) return
        const sectionEl = document.getElementById(`section-${section.id}`)
        const scrollEl = sectionEl?.querySelector(".scrollable")
        if (!sectionEl || !scrollEl) return

        const mountedAt = performance.now()
        let amount = 0
        let direction = 0
        let lastPush = 0
        let edgeSince = {top: null, bottom: null}
        let fired = false
        let raf = 0
        let idleTimer = 0
        let touchY = null

        const edges = () => {
            const sb = Scrollbar.get(scrollEl)
            if (sb) return {top: sb.offset.y <= 4, bottom: sb.offset.y >= sb.limit.y - 4}
            if (scrollEl.scrollHeight > scrollEl.clientHeight + 2) {
                return {
                    top: scrollEl.scrollTop <= 1,
                    bottom: scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 2
                }
            }
            // phone layout: the whole page scrolls
            const se = document.scrollingElement || document.documentElement
            return {top: se.scrollTop <= 1, bottom: se.scrollTop + window.innerHeight >= se.scrollHeight - 2}
        }

        const publish = () => {
            cancelAnimationFrame(raf)
            raf = requestAnimationFrame(() => setPull({direction, progress: Math.min(amount / THRESHOLD, 1)}))
        }

        const drain = () => {
            amount = 0
            direction = 0
            publish()
        }

        // dir: 1 = pushing down past the bottom, -1 = pushing up past the top
        const push = (dir, delta) => {
            const now = performance.now()
            if (fired || now - mountedAt < MOUNT_COOLDOWN_MS) return

            const target = dir > 0 ? linksRef.current.next : linksRef.current.prev
            const e = edges()
            const atEdge = dir > 0 ? e.bottom : e.top
            const key = dir > 0 ? "bottom" : "top"

            if (!target || !atEdge) {
                edgeSince[key] = null
                if (amount > 0) drain()
                return
            }
            if (edgeSince[key] === null) edgeSince[key] = now
            if (now - edgeSince[key] < DWELL_MS) return

            if (direction !== dir || now - lastPush > IDLE_RESET_MS) amount = 0
            direction = dir
            lastPush = now
            amount += delta
            publish()

            clearTimeout(idleTimer)
            idleTimer = setTimeout(drain, IDLE_RESET_MS)

            if (amount >= THRESHOLD) {
                fired = true
                clearTimeout(idleTimer)
                location.goToSectionWithId(target.id)
            }
        }

        const onWheel = (e) => {
            // defaultPrevented is not checked: smooth-scrollbar's overscroll plugin prevents every wheel event
            if (e.ctrlKey) return
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
            const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1
            const dy = e.deltaY * scale
            if (dy === 0) return
            push(dy > 0 ? 1 : -1, Math.min(Math.abs(dy), 120))
        }

        const onTouchStart = (e) => { touchY = e.touches[0]?.clientY ?? null }
        const onTouchMove = (e) => {
            const y = e.touches[0]?.clientY
            if (touchY === null || y === undefined) return
            const dy = touchY - y          // positive when the finger moves up (scrolling down)
            touchY = y
            if (dy !== 0) push(dy > 0 ? 1 : -1, Math.abs(dy) * 1.3)
        }
        const onTouchEnd = () => {
            touchY = null
            if (!fired && amount > 0) drain()      // a touch pull has to be one continuous swipe
        }

        const onKey = (e) => {
            const tag = document.activeElement?.tagName
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable) return
            if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) push(1, 110)
            else if (e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) push(-1, 110)
        }

        sectionEl.addEventListener("wheel", onWheel, {passive: true})
        window.addEventListener("touchstart", onTouchStart, {passive: true})
        window.addEventListener("touchmove", onTouchMove, {passive: true})
        window.addEventListener("touchend", onTouchEnd, {passive: true})
        window.addEventListener("keydown", onKey)

        return () => {
            cancelAnimationFrame(raf)
            clearTimeout(idleTimer)
            sectionEl.removeEventListener("wheel", onWheel)
            window.removeEventListener("touchstart", onTouchStart)
            window.removeEventListener("touchmove", onTouchMove)
            window.removeEventListener("touchend", onTouchEnd)
            window.removeEventListener("keydown", onKey)
            setPull({direction: 0, progress: 0})
        }
    }, [enabled, section.id])

    return {next, prev, progress: pull.progress, direction: pull.direction, go}
}

/** Card at the very end of a section: names the next section and fills up while the reader keeps scrolling. */
export function SectionChainNext({ chain }) {
    const {next, progress, direction, go} = chain
    if (!next) return null
    const fill = direction > 0 ? progress : 0

    return (
        <div className={`section-chain-next`}>
            <button type={`button`}
                    className={`section-chain-next-card ${fill > 0 ? "is-pulling" : ""}`}
                    onClick={() => go(next)}
                    aria-label={`Go to ${next.label}`}>
                <span className={`section-chain-next-kicker`}>Next</span>
                <span className={`section-chain-next-title`}>
                    <i className={next.faIcon}/>
                    <span>{next.label}</span>
                </span>
                <span className={`section-chain-next-hint`}>
                    Keep scrolling <i className={`fa-solid fa-chevron-down`}/>
                </span>
                <span className={`section-chain-next-bar`}>
                    <span style={{transform: `scaleX(${fill})`}}/>
                </span>
            </button>
        </div>
    )
}

/** Small pill at the top of the section, only shown while the reader pushes up past the top. */
export function SectionChainPrev({ chain }) {
    const {prev, progress, direction} = chain
    if (!prev) return null
    const fill = direction < 0 ? progress : 0

    return (
        <div className={`section-chain-prev ${fill > 0 ? "is-visible" : ""}`} aria-hidden={true}>
            <i className={`fa-solid fa-chevron-up`}/>
            <span>{prev.label}</span>
            <span className={`section-chain-prev-bar`}>
                <span style={{transform: `scaleX(${fill})`}}/>
            </span>
        </div>
    )
}
