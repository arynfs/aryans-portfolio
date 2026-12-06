import "./ArticleRoles.scss"
import React, {useState} from 'react'
import Article from "/src/components/articles/base/Article.jsx"
import ImageView from "/src/components/generic/ImageView.jsx"

/**
 * Roles as a vertical timeline: round organisation logo on the rail, then a card
 * with the date range, role, organisation, description and skill tags.
 * @param {ArticleDataWrapper} dataWrapper
 * @param {Number} id
 * @return {JSX.Element}
 * @constructor
 */
function ArticleRoles({ dataWrapper, id }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)
    const items = dataWrapper.getOrderedItemsFilteredBy(selectedItemCategoryId)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_DEFAULT}
                 dataWrapper={dataWrapper}
                 className={`article-roles`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            <ol className={`roles-timeline`}>
                {items.map((itemWrapper, key) => (
                    <RoleItem key={key} itemWrapper={itemWrapper}/>
                ))}
            </ol>
        </Article>
    )
}

function RoleItem({ itemWrapper }) {
    const locales = itemWrapper.locales
    const start = formatMonth(itemWrapper.dateStart)
    const end = itemWrapper.isOngoing ? "Present" : formatMonth(itemWrapper.dateEnd)
    const range = [start, end].filter(Boolean).join(" – ")

    return (
        <li className={`role-item ${itemWrapper.isOngoing ? "role-item-current" : ""}`}>
            <div className={`role-rail`}>
                <div className={`role-badge`}>
                    {itemWrapper.img && (
                        <ImageView src={itemWrapper.img}
                                   className={`role-logo`}
                                   alt={locales.institution ? `${locales.institution} logo` : ""}/>
                    )}
                </div>
            </div>

            <div className={`role-card`}>
                <div className={`role-meta`}>
                    {range && <span className={`role-date`}>{range}</span>}
                    {itemWrapper.isOngoing && <span className={`role-current`}>Current</span>}
                </div>

                <h3 className={`role-title`}>{locales.title}</h3>
                {locales.institution && <p className={`role-org`}>{locales.institution}</p>}
                {locales.text && <p className={`role-text`}>{locales.text}</p>}

                {locales.tags?.length > 0 && (
                    <ul className={`role-tags`}>
                        {locales.tags.map((tag, key) => <li key={key}>{tag}</li>)}
                    </ul>
                )}
            </div>
        </li>
    )
}

function formatMonth(date) {
    if (!(date instanceof Date) || isNaN(date)) return null
    return date.toLocaleString("en", {month: "short", year: "numeric"})
}

export default ArticleRoles
