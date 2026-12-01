import "./ArticleCreative.scss"
import React, {useEffect, useRef, useState} from 'react'
import Article from "/src/components/articles/base/Article.jsx"
import Link from "/src/components/generic/Link.jsx"
import {useUtils} from "/src/hooks/utils.js"

/**
 * Creative works shown as VHS tapes inside a CRT screen.
 * @param {ArticleDataWrapper} dataWrapper
 * @return {JSX.Element}
 */
function ArticleCreative({ dataWrapper }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_DEFAULT}
                 dataWrapper={dataWrapper}
                 className={`article-creative`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            <CreativeScreen dataWrapper={dataWrapper}
                            selectedItemCategoryId={selectedItemCategoryId}
                            setSelectedItemCategoryId={setSelectedItemCategoryId}/>
        </Article>
    )
}

const youtubeId = (url) => {
    if(!url) return null
    const match = url.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/)([\w-]{6,})/)
    return match ? match[1] : null
}

const pad = (n, size = 2) => String(n).padStart(size, "0")

function CreativeScreen({ dataWrapper, selectedItemCategoryId, setSelectedItemCategoryId }) {
    const utils = useUtils()
    const items = dataWrapper.getOrderedItemsFilteredBy(selectedItemCategoryId)
    const [active, setActive] = useState(0)
    const [static_, setStatic] = useState(false)
    const stageRef = useRef(null)
    const dragRef = useRef(null)
    const suppressClickRef = useRef(false)

    // Reset to the first tape (with a burst of static) when the channel changes
    useEffect(() => {
        setActive(0)
        flashStatic()
    }, [selectedItemCategoryId])

    const flashStatic = () => {
        setStatic(true)
        setTimeout(() => setStatic(false), 280)
    }

    const go = (index) => {
        if(!items.length) return
        const next = (index + items.length) % items.length
        if(next === active) return
        setActive(next)
    }

    const onKeyDown = (e) => {
        if(e.key === "ArrowRight") { go(active + 1); e.preventDefault() }
        if(e.key === "ArrowLeft") { go(active - 1); e.preventDefault() }
    }

    const onPointerDown = (e) => { dragRef.current = e.clientX }
    const onPointerUp = (e) => {
        if(dragRef.current === null) return
        const dx = e.clientX - dragRef.current
        dragRef.current = null
        if(Math.abs(dx) > 40) {
            suppressClickRef.current = true
            go(active + (dx < 0 ? 1 : -1))
        }
    }

    const select = (i) => {
        // a swipe ends with a click on whatever tape is under the pointer; ignore that one
        if(suppressClickRef.current) {
            suppressClickRef.current = false
            return
        }
        go(i)
    }

    const channels = dataWrapper.categories || []
    const current = items[active]

    const coverOf = (item) => {
        const yt = youtubeId(item.preview?.youtubeVideo)
        if(yt) return `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`
        const shot = (item.preview?.screenshots || []).find(Boolean)
        return utils.file.resolvePath(shot || item.img)
    }

    return (
        <div className={`creative-crt`}>
            <div className={`creative-crt-screen ${static_ ? "is-static" : ""}`}>
                <div className={`creative-crt-fx creative-crt-scanlines`} aria-hidden="true"/>
                <div className={`creative-crt-fx creative-crt-noise`} aria-hidden="true"/>
                <div className={`creative-crt-fx creative-crt-vignette`} aria-hidden="true"/>
                <div className={`creative-crt-fx creative-crt-glare`} aria-hidden="true"/>

                <header className={`creative-hud creative-hud-top`}>
                    <div className={`creative-hud-left`}>
                        <span className={`creative-rec`}><i/>PLAY</span>
                        <Timecode/>
                    </div>
                    <div className={`creative-hud-logo`} aria-hidden="true">
                        <span className={`creative-stripes`}><b/><b/><b/><b/><b/></span>
                        <span>Reel</span>
                    </div>
                    <div className={`creative-hud-right`}>
                        TAPE {pad(items.length ? active + 1 : 0)}/{pad(items.length)}
                    </div>
                </header>

                <div className={`creative-stage`}
                     ref={stageRef}
                     tabIndex={0}
                     role="listbox"
                     aria-label="Creative works"
                     onKeyDown={onKeyDown}
                     onPointerDown={onPointerDown}
                     onPointerUp={onPointerUp}
                     onPointerLeave={() => { dragRef.current = null }}>
                    {items.map((item, i) => {
                        let d = i - active
                        // wrap around so the carousel feels endless
                        if(d > items.length / 2) d -= items.length
                        if(d < -items.length / 2) d += items.length
                        return (
                            <Tape key={item.id + "-" + selectedItemCategoryId}
                                  item={item}
                                  index={i}
                                  offset={d}
                                  cover={coverOf(item)}
                                  onSelect={() => select(i)}/>
                        )
                    })}
                </div>

                {current && <TapeInfo item={current}/>}

                <footer className={`creative-hud creative-hud-bottom`}>
                    <div className={`creative-channels`} role="tablist">
                        {channels.map((channel, i) => (
                            <button key={channel.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={channel.id === selectedItemCategoryId}
                                    className={`creative-channel ${channel.id === selectedItemCategoryId ? "is-on" : ""}`}
                                    onClick={() => setSelectedItemCategoryId(channel.id)}>
                                <span className={`creative-channel-num`}>CH{pad(i)}</span>
                                <span dangerouslySetInnerHTML={{__html: channel.label}}/>
                                <span className={`creative-channel-count`}>[{pad(channel.count)}]</span>
                            </button>
                        ))}
                    </div>
                    <div className={`creative-transport`}>
                        <button type="button" aria-label="Previous tape" onClick={() => go(active - 1)}>◀◀ REW</button>
                        <button type="button" aria-label="Next tape" onClick={() => go(active + 1)}>FF ▶▶</button>
                    </div>
                </footer>
            </div>
        </div>
    )
}

function Timecode() {
    const [t, setT] = useState(0)
    useEffect(() => {
        const start = performance.now()
        const id = setInterval(() => setT(performance.now() - start), 1000 / 25)
        return () => clearInterval(id)
    }, [])
    const total = Math.floor(t / 40)
    const ff = total % 25
    const s = Math.floor(total / 25)
    return (
        <span className={`creative-timecode`}>
            {pad(Math.floor(s / 3600))}:{pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}:{pad(ff)}
        </span>
    )
}

function Tape({ item, index, offset, cover, onSelect }) {
    const abs = Math.abs(offset)
    const isActive = offset === 0
    const isGraphic = item.categoryId === "category_graphics"
    const title = item.locales.title || ""
    const shortTitle = title.replace(/\(.*?\)/g, "").trim()

    const style = {
        "--d": offset,
        "--abs": abs,
        zIndex: 100 - abs,
        opacity: abs > 3 ? 0 : 1,
        pointerEvents: abs > 3 ? "none" : "auto",
    }

    return (
        <div className={`creative-tape ${isActive ? "is-active" : ""} ${isGraphic ? "is-graphic" : "is-video"}`}
             style={style}
             role="option"
             aria-selected={isActive}
             aria-label={title}
             onClick={onSelect}>
            <div className={`creative-tape-sleeve`}>
                <img className={`creative-tape-cover`} src={cover} alt="" loading="lazy" draggable={false}/>
                <div className={`creative-tape-grain`} aria-hidden="true"/>
                <div className={`creative-tape-label-top`}>
                    <span>{isGraphic ? "Print Edition" : "Home Video"}</span>
                    <span>№{pad(index + 1, 3)}</span>
                </div>
                <h6 className={`creative-tape-title`}>{shortTitle}</h6>
                <div className={`creative-tape-label-bottom`}>
                    <span className={`creative-tape-vhs`}>{isGraphic ? "A3" : "VHS"}</span>
                    <span>{isGraphic ? "300 DPI" : "SP · HQ"}</span>
                </div>
            </div>
        </div>
    )
}

function TapeInfo({ item }) {
    const isGraphic = item.categoryId === "category_graphics"
    const tags = item.locales.tags || []
    const video = item.preview?.youtubeVideo
    const shots = (item.preview?.screenshots || []).filter(Boolean)

    return (
        <div className={`creative-info`} key={item.id}>
            <dl className={`creative-info-meta`}>
                <div>
                    <dt>[TYPE]</dt>
                    <dd dangerouslySetInnerHTML={{__html: item.category?.label || ""}}/>
                </div>
                <div>
                    <dt>[TOOLS / TAGS]</dt>
                    <dd>{tags.slice(0, 4).join(" · ")}</dd>
                </div>
            </dl>

            <h3 className={`creative-info-title`} dangerouslySetInnerHTML={{__html: item.locales.title || ""}}/>
            <p className={`creative-info-text`} dangerouslySetInnerHTML={{__html: item.locales.text || ""}}/>

            <div className={`creative-info-actions`}>
                {video && (
                    <Link href={video}
                          metadata={{ title: item.locales.title, description: item.locales.text }}
                          className={`creative-btn creative-btn-primary`}>
                        <span>▶ PLAY TAPE</span>
                    </Link>
                )}
                {shots.length > 0 && (
                    <Link href={"#gallery:open"}
                          metadata={{ title: item.locales.title, images: shots, aspectRatio: item.preview?.screenshotsAspectRatio }}
                          className={`creative-btn`}>
                        <span>{isGraphic ? "◉ VIEW PRINTS" : "◉ STILLS"}</span>
                    </Link>
                )}
            </div>
        </div>
    )
}

export default ArticleCreative
