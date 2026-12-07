import "./ArticleInterests.scss"
import React, {useState} from 'react'
import Article from "/src/components/articles/base/Article.jsx"

/**
 * Compact interest tiles: an icon and a short title, no description.
 * @param {ArticleDataWrapper} dataWrapper
 * @param {Number} id
 * @return {JSX.Element}
 * @constructor
 */
function ArticleInterests({ dataWrapper, id }) {
    const [selectedItemCategoryId, setSelectedItemCategoryId] = useState(null)
    const items = dataWrapper.getOrderedItemsFilteredBy(selectedItemCategoryId)

    return (
        <Article id={dataWrapper.uniqueId}
                 type={Article.Types.SPACING_DEFAULT}
                 dataWrapper={dataWrapper}
                 className={`article-interests`}
                 selectedItemCategoryId={selectedItemCategoryId}
                 setSelectedItemCategoryId={setSelectedItemCategoryId}>
            {/* 4 or fewer fit on one row; more go 3 per row, so no tile is left alone */}
            <ul className={`interest-tiles`}
                style={{"--cols": items.length <= 4 ? items.length : 3}}>
                {items.map((itemWrapper, key) => (
                    <li className={`interest-tile`} key={key}>
                        <span className={`interest-tile-icon`} aria-hidden={true}>
                            <i className={itemWrapper.faIconWithFallback}/>
                        </span>
                        <span className={`interest-tile-title`}
                              dangerouslySetInnerHTML={{__html: itemWrapper.locales.title || itemWrapper.placeholder}}/>
                    </li>
                ))}
            </ul>
        </Article>
    )
}

export default ArticleInterests
