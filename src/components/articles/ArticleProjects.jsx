import "./ArticleProjects.scss"
import React, {useState} from 'react'
import Article from "/src/components/articles/base/Article.jsx"
import ImageView from "/src/components/generic/ImageView.jsx"

/**
 * Project cards: photos on the left; course label, title, description,
 * tool chips, team and links on the right.
 * @param {ArticleDataWrapper} dataWrapper
 * @param {Number} id
 * @return {JSX.Element}
 * @constructor
 */
function ArticleProjects({ dataWrapper, id }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)
    const items = dataWrapper.getOrderedItemsFilteredBy(selectedItemCategoryId)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_DEFAULT}
                 dataWrapper={dataWrapper}
                 className={`article-projects`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            <div className={`article-projects-items`}>
                {items.map((itemWrapper, key) => (
                    <ProjectCard itemWrapper={itemWrapper} key={key}/>
                ))}
            </div>
        </Article>
    )
}

/**
 * @param {ArticleItemDataWrapper} itemWrapper
 */
function ProjectCard({ itemWrapper }) {
    const locales = itemWrapper.locales
    const screenshots = itemWrapper.preview?.screenshots || []
    const images = (screenshots.length ? screenshots : [itemWrapper.img]).filter(Boolean).slice(0, 2)

    const links = [...itemWrapper.links]
    if (itemWrapper.preview?.youtubeVideo)
        links.push({label: "Video", href: itemWrapper.preview.youtubeVideo})

    return (
        <article className={`project-card ${images.length > 1 ? "project-card-two-images" : ""}`}>
            {images.length > 0 && (
                <div className={`project-card-media`}>
                    {images.map((src, key) => (
                        <ImageView key={key}
                                   src={src}
                                   className={`project-card-image`}
                                   alt={locales.title ? `${stripHtml(locales.title)}, photo ${key + 1}` : ""}/>
                    ))}
                </div>
            )}

            <div className={`project-card-body`}>
                {locales.kicker && (
                    <span className={`project-card-kicker`}>{locales.kicker}</span>
                )}

                <h3 className={`project-card-title`}
                    dangerouslySetInnerHTML={{__html: locales.title || itemWrapper.placeholder}}/>

                {locales.text && (
                    <div className={`project-card-text`}
                         dangerouslySetInnerHTML={{__html: locales.text}}/>
                )}

                {locales.tags?.length > 0 && (
                    <ul className={`project-card-tags`}>
                        {locales.tags.map((tag, key) => (
                            <li key={key}>{tag}</li>
                        ))}
                    </ul>
                )}

                {locales.team && (
                    <p className={`project-card-team`}>Team: {locales.team}</p>
                )}

                {links.length > 0 && (
                    <div className={`project-card-links`}>
                        {links.map((link, key) => (
                            <a key={key}
                               href={link.href}
                               target={`_blank`}
                               rel={`noopener noreferrer`}
                               className={`project-card-link`}>
                                {link.label} <span aria-hidden={true}>↗</span>
                            </a>
                        ))}
                    </div>
                )}
            </div>
        </article>
    )
}

function stripHtml(html) {
    return String(html).replace(/<[^>]*>/g, "").replace(/\{\{|\}\}/g, "")
}

export default ArticleProjects
