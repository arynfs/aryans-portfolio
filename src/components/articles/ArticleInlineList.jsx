import "./ArticleInlineList.scss"
import React, {useEffect, useState} from 'react'
import Article from "/src/components/articles/base/Article.jsx"
import Link from "/src/components/generic/Link.jsx"

/**
 * @param {ArticleDataWrapper} dataWrapper
 * @param {Number} id
 * @return {JSX.Element}
 * @constructor
 */
function ArticleInlineList({ dataWrapper, id }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_SMALL}
                 dataWrapper={dataWrapper}
                 className={`article-inline-list`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            <ArticleInlineListItems dataWrapper={dataWrapper}
                                    selectedItemCategoryId={selectedItemCategoryId}/>
        </Article>
    )
}

/**
 * @param {ArticleDataWrapper} dataWrapper
 * @param {String} selectedItemCategoryId
 * @return {JSX.Element}
 * @constructor
 */
function ArticleInlineListItems({ dataWrapper, selectedItemCategoryId}) {
    const filteredItems = dataWrapper.getOrderedItemsFilteredBy(selectedItemCategoryId)

    // items without a link (like the location) stay as text; links become round icon buttons
    const textItems = filteredItems.filter(item => !item.link?.href)
    const linkItems = filteredItems.filter(item => item.link?.href)

    return (
        <div className={`article-inline-list-items`}>
            {textItems.map((itemWrapper, key) => (
                <span className={`article-inline-list-text text-4`} key={key}>
                    <i className={`${itemWrapper.faIconWithFallback}`} aria-hidden={true}/>
                    <span dangerouslySetInnerHTML={{__html: labelOf(itemWrapper)}}/>
                </span>
            ))}

            {linkItems.length > 0 && (
                <ul className={`article-inline-list-icons`}>
                    {linkItems.map((itemWrapper, key) => (
                        <ArticleInlineListIcon itemWrapper={itemWrapper} key={key}/>
                    ))}
                </ul>
            )}
        </div>
    )
}

/**
 * @param {ArticleItemDataWrapper} itemWrapper
 * @return {JSX.Element}
 * @constructor
 */
function ArticleInlineListIcon({ itemWrapper }) {
    const label = stripHtml(labelOf(itemWrapper))
    return (
        <li>
            <Link href={itemWrapper.link.href}
                  className={`article-inline-list-icon`}
                  tooltip={itemWrapper.link?.tooltip || label}
                  metadata={itemWrapper.link?.metadata}>
                {/* Font Awesome's ResearchGate icon is a filled square; the R^G lettermark reads better at this size */}
                {String(itemWrapper.faIcon).includes("researchgate") ?
                    <span className={`article-inline-list-rg`} aria-hidden={true}>R<sup>G</sup></span> :
                    <i className={`${itemWrapper.faIconWithFallback}`} aria-hidden={true}/>}
                <span className={`visually-hidden`}>{label}</span>
            </Link>
        </li>
    )
}

function labelOf(itemWrapper) {
    return itemWrapper.locales.label || itemWrapper.label || itemWrapper.placeholder || ""
}

function stripHtml(html) {
    return String(html).replace(/<[^>]*>/g, "")
}

export default ArticleInlineList