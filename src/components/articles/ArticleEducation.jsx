import "./ArticleEducation.scss"
import React, {useState} from 'react'
import Article from "/src/components/articles/base/Article.jsx"
import ImageView from "/src/components/generic/ImageView.jsx"

/**
 * Education cards: round school logo, date label, degree, institution
 * and a row of short highlights (e.g. "Dean's List / Awardee").
 * @param {ArticleDataWrapper} dataWrapper
 * @param {Number} id
 * @return {JSX.Element}
 * @constructor
 */
function ArticleEducation({ dataWrapper, id }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)
    const items = dataWrapper.getOrderedItemsFilteredBy(selectedItemCategoryId)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_DEFAULT}
                 dataWrapper={dataWrapper}
                 className={`article-education`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            <div className={`article-education-items`}>
                {items.map((itemWrapper, key) => (
                    <EducationCard itemWrapper={itemWrapper} key={key}/>
                ))}
            </div>
        </Article>
    )
}

/**
 * @param {ArticleItemDataWrapper} itemWrapper
 */
function EducationCard({ itemWrapper }) {
    const locales = itemWrapper.locales
    const highlights = Array.isArray(locales.highlights) ? locales.highlights : []

    return (
        <article className={`education-card`}>
            {itemWrapper.img && (
                <div className={`education-card-badge`}>
                    <ImageView src={itemWrapper.img}
                               className={`education-card-logo`}
                               alt={locales.institution ? `${locales.institution} logo` : ""}/>
                </div>
            )}

            <div className={`education-card-body`}>
                {locales.date_label && (
                    <span className={`education-card-date`}>{locales.date_label}</span>
                )}

                <h3 className={`education-card-title`}
                    dangerouslySetInnerHTML={{__html: locales.title || itemWrapper.placeholder}}/>

                {locales.subtitle && (
                    <p className={`education-card-subtitle`}>{locales.subtitle}</p>
                )}

                {highlights.length > 0 && (
                    <ul className={`education-card-highlights`}>
                        {highlights.map((h, key) => (
                            <li key={key}>
                                <b>{h.value}</b>
                                <span>{h.label}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </article>
    )
}

export default ArticleEducation
