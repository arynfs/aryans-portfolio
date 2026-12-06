import "./ArticleAwards.scss"
import React, {useState} from 'react'
import Article from "/src/components/articles/base/Article.jsx"
import ImageView from "/src/components/generic/ImageView.jsx"

/**
 * Award cards: photo, a placement badge (Champion, Runners Up...), the event and the organizer.
 * @param {ArticleDataWrapper} dataWrapper
 * @param {Number} id
 * @return {JSX.Element}
 * @constructor
 */
function ArticleAwards({ dataWrapper, id }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)
    const items = dataWrapper.getOrderedItemsFilteredBy(selectedItemCategoryId)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_DEFAULT}
                 dataWrapper={dataWrapper}
                 className={`article-awards`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            <div className={`awards-list`}>
                {items.map((itemWrapper, key) => (
                    <AwardCard key={key} itemWrapper={itemWrapper}/>
                ))}
            </div>
        </Article>
    )
}

function AwardCard({ itemWrapper }) {
    const locales = itemWrapper.locales
    const isWinner = /champion|winner|1st/i.test(locales.kicker || "")

    return (
        <article className={`award-card ${isWinner ? "award-card-winner" : ""}`}>
            {itemWrapper.img && (
                <div className={`award-media`}>
                    <ImageView src={itemWrapper.img} className={`award-image`} alt={locales.title || ""}/>
                </div>
            )}

            <div className={`award-body`}>
                {locales.kicker && (
                    <span className={`award-place`}>
                        <i className={`fa-solid fa-trophy`}/> {locales.kicker}
                    </span>
                )}
                <h3 className={`award-title`}>{locales.title}</h3>
                {locales.subtitle && <p className={`award-theme`}>{locales.subtitle}</p>}
                {locales.institution && (
                    <p className={`award-org`}>
                        <i className={`fa-solid fa-building-columns`}/> {locales.institution}
                    </p>
                )}
            </div>
        </article>
    )
}

export default ArticleAwards
