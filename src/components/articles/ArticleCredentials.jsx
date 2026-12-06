import "./ArticleCredentials.scss"
import React, {useEffect, useState} from 'react'
import {createPortal} from "react-dom"
import Article from "/src/components/articles/base/Article.jsx"
import ImageView from "/src/components/generic/ImageView.jsx"

/**
 * Certificates as a card grid: certificate image, issuer, course name and a credential link.
 * Issuer chips filter the grid; clicking a certificate opens it larger.
 * @param {ArticleDataWrapper} dataWrapper
 * @param {Number} id
 * @return {JSX.Element}
 * @constructor
 */
function ArticleCredentials({ dataWrapper, id }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)
    const [issuer, setIssuer] = useState("all")
    const [zoomed, setZoomed] = useState(null)

    const items = dataWrapper.getOrderedItemsFilteredBy(selectedItemCategoryId)
    const issuers = [...new Set(items.map(i => i.locales.kicker).filter(Boolean))]
    const visible = issuer === "all" ? items : items.filter(i => i.locales.kicker === issuer)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_DEFAULT}
                 dataWrapper={dataWrapper}
                 className={`article-credentials`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            <div className={`credentials-toolbar`}>
                <p className={`credentials-count`}>
                    <b>{items.length}</b> certificates <span>·</span> <b>{issuers.length}</b> issuers
                </p>

                <div className={`credentials-filters`} role={`group`} aria-label={`Filter by issuer`}>
                    {["all", ...issuers].map(name => (
                        <button key={name}
                                type={`button`}
                                className={issuer === name ? "active" : ""}
                                aria-pressed={issuer === name}
                                onClick={() => setIssuer(name)}>
                            {name === "all" ? "All" : name}
                        </button>
                    ))}
                </div>
            </div>

            <div className={`credentials-grid`}>
                {visible.map((itemWrapper, key) => (
                    <CredentialCard key={itemWrapper.uniqueId || key}
                                    itemWrapper={itemWrapper}
                                    onZoom={setZoomed}/>
                ))}
            </div>

            {zoomed && createPortal(
                <CredentialLightbox item={zoomed} onClose={() => setZoomed(null)}/>,
                document.body
            )}
        </Article>
    )
}

function CredentialCard({ itemWrapper, onZoom }) {
    const locales = itemWrapper.locales
    const link = itemWrapper.links[0]

    return (
        <article className={`credential-card`}>
            <button type={`button`}
                    className={`credential-thumb`}
                    onClick={() => onZoom(itemWrapper)}
                    aria-label={`View ${locales.title} certificate`}>
                <ImageView src={itemWrapper.img}
                           className={`credential-thumb-image`}
                           alt={locales.title || ""}/>
                <span className={`credential-thumb-zoom`} aria-hidden={true}>
                    <i className={`fa-solid fa-up-right-and-down-left-from-center`}/>
                </span>
            </button>

            <div className={`credential-body`}>
                <span className={`credential-issuer`}>{locales.kicker}</span>
                <h3 className={`credential-title`}>{locales.title}</h3>
                {link && (
                    <a className={`credential-link`}
                       href={link.href}
                       target={`_blank`}
                       rel={`noopener noreferrer`}>
                        {link.label} <span aria-hidden={true}>↗</span>
                    </a>
                )}
            </div>
        </article>
    )
}

function CredentialLightbox({ item, onClose }) {
    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose() }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [])

    return (
        <div className={`credential-lightbox`} role={`dialog`} aria-modal={true} aria-label={item.locales.title} onClick={onClose}>
            <figure onClick={e => e.stopPropagation()}>
                <ImageView src={item.img} className={`credential-lightbox-image`} alt={item.locales.title || ""}/>
                <figcaption>
                    <span>{item.locales.kicker}</span>
                    {item.locales.title}
                </figcaption>
            </figure>
            <button type={`button`} className={`credential-lightbox-close`} onClick={onClose} aria-label={`Close`}>
                <i className={`fa-solid fa-xmark`}/>
            </button>
        </div>
    )
}

export default ArticleCredentials
