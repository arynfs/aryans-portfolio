import "./SectionBody.scss"
import React, {useEffect, useState} from 'react'
import {useParser} from "/src/hooks/parser.js"
import ArticleCards from "/src/components/articles/ArticleCards.jsx"
import ArticleContactForm from "/src/components/articles/ArticleContactForm.jsx"
import ArticleFacts from "/src/components/articles/ArticleFacts.jsx"
import ArticleInfoList from "/src/components/articles/ArticleInfoList.jsx"
import ArticleInlineList from "/src/components/articles/ArticleInlineList.jsx"
import ArticleNotFound from "/src/components/articles/ArticleNotFound.jsx"
import ArticleResearch from "/src/components/articles/ArticleResearch.jsx"
import ArticlePublication from "/src/components/articles/ArticlePublication.jsx"
import ArticlePortfolio from "/src/components/articles/ArticlePortfolio.jsx"
import ArticleProjects from "/src/components/articles/ArticleProjects.jsx"
import ArticleEducation from "/src/components/articles/ArticleEducation.jsx"
import ArticleCredentials from "/src/components/articles/ArticleCredentials.jsx"
import ArticleAwards from "/src/components/articles/ArticleAwards.jsx"
import ArticleRoles from "/src/components/articles/ArticleRoles.jsx"
import ArticleInterests from "/src/components/articles/ArticleInterests.jsx"
import ArticleCreative from "/src/components/articles/ArticleCreative.jsx"
import ArticleBatEmblem from "/src/components/articles/ArticleBatEmblem.jsx"
import ArticleStack from "/src/components/articles/ArticleStack.jsx"
import ArticleSkills from "/src/components/articles/ArticleSkills.jsx"
import ArticleTestimonials from "/src/components/articles/ArticleTestimonials.jsx"
import ArticleText from "/src/components/articles/ArticleText.jsx"
import ArticleThread from "/src/components/articles/ArticleThread.jsx"
import ArticleTimeline from "/src/components/articles/ArticleTimeline.jsx"
import ArticleGallery from "/src/components/articles/ArticleGallery.jsx";


function SectionBody({ section }) {
    const parser = useParser()
    const articleDataWrappers = parser.parseSectionArticles(section)

    return (
        <div className={`section-body`}>
            {articleDataWrappers && articleDataWrappers.map((dataWrapper, key) => {
                const Component = SectionBody.ARTICLES[dataWrapper.component] || ArticleNotFound
                return <Component dataWrapper={dataWrapper}
                                  id={key}
                                  key={key}/>
            })}
        </div>
    )
}

SectionBody.ARTICLES = {
    ArticleCards,
    ArticleContactForm,
    ArticleFacts,
    ArticleInfoList,
    ArticleInlineList,
    ArticleNotFound,
    ArticlePortfolio,
    ArticleProjects,
    ArticleEducation,
    ArticleCredentials,
    ArticleAwards,
    ArticleRoles,
    ArticleInterests,
    ArticleCreative,
    ArticleBatEmblem,
    ArticleSkills,
    ArticleStack,
    ArticleTestimonials,
    ArticleText,
    ArticleThread,
    ArticleTimeline,
    ArticleGallery,
    ArticlePublication,
    ArticleResearch
}

export default SectionBody