import "./Layout.scss"
import React, {useEffect, useState} from 'react'
import {useUtils} from "/src/hooks/utils.js"
import LayoutAnimatedBackground from "/src/components/layout/LayoutAnimatedBackground.jsx"
import LayoutStaticBackground from "/src/components/layout/LayoutStaticBackground.jsx"
import LayoutScene3D from "/src/components/layout/LayoutScene3D.jsx"
import OfflineGame from "/src/components/widgets/OfflineGame.jsx"

function Layout({ id, children, backgroundStyle }) {
    const utils = useUtils()

    const isAnimatedBackground = backgroundStyle === "animated"
    const isStaticBackground = backgroundStyle === "static"
    const isPlainBackground = backgroundStyle === "plain"
    const isScene3DBackground = backgroundStyle === "3d"

    if(!isAnimatedBackground && !isStaticBackground && !isPlainBackground && !isScene3DBackground) {
        utils.log.warn(
            "Layout",
            "Invalid backgroundStyle provided on settings.json. The supported values are 'animated', 'static', 'plain' and '3d'. Defaulting to 'plain'."
        )
    }

    return (
        <div id={id}
             className={`layout ${isScene3DBackground ? "layout-with-scene-3d" : ""}`}>

            {isScene3DBackground && <LayoutScene3D/>}
            {isAnimatedBackground && <LayoutAnimatedBackground/>}
            {isStaticBackground && <LayoutStaticBackground/>}

            <div className={`layout-content`}>
                {children}
            </div>

            <OfflineGame/>
        </div>
    )
}

export default Layout