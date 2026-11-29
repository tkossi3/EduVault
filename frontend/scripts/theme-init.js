/* Applique le thème sauvegardé avant le chargement des feuilles de style. */
(() => {
    const navigationKey = "eduvault:internal-navigation";
    const normalizePath = (pathname) => {
        const cleanPath = pathname.replace(/\/index\.html$/i, "/").replace(/\.html$/i, "");
        return cleanPath.length > 1 ? cleanPath.replace(/\/+$/, "") : cleanPath;
    };

    const applyBrandAssets = (theme) => {
        const logoFile = `eduvault-logo-${theme}.png`;
        const iconFile = `eduvault-icon-${theme}.png`;
        document.querySelectorAll("img[src], link[rel~='icon'][href]").forEach((element) => {
            const attribute = element instanceof HTMLImageElement ? "src" : "href";
            const currentValue = element.getAttribute(attribute);
            if (!currentValue) return;

            const assetUrl = new URL(currentValue, window.location.href);
            if (/\/(?:EduVault|eduvault-logo-(?:light|dark)(?:-[\w-]+)?)\.png$/i.test(assetUrl.pathname)) {
                assetUrl.pathname = assetUrl.pathname.replace(/\/[^/]+$/, `/${logoFile}`);
            } else if (/\/(?:EduVault-icon|eduvault-icon-(?:light|dark)(?:-[\w-]+)?)\.png$/i.test(assetUrl.pathname)) {
                assetUrl.pathname = assetUrl.pathname.replace(/\/[^/]+$/, `/${iconFile}`);
            } else {
                return;
            }

            element.setAttribute(attribute, assetUrl.href);
        });
    };

    const markInternalNavigation = (destination) => {
        try {
            const target = new URL(destination, window.location.href);
            if (target.origin !== window.location.origin) return;

            const marker = {
                path: `${normalizePath(target.pathname)}${target.search}`,
                timestamp: Date.now()
            };
            const currentUrl = window.location.href;
            sessionStorage.setItem(navigationKey, JSON.stringify(marker));

            window.setTimeout(() => {
                try {
                    const pending = JSON.parse(sessionStorage.getItem(navigationKey) || "null");
                    if (pending?.timestamp === marker.timestamp && window.location.href === currentUrl) {
                        sessionStorage.removeItem(navigationKey);
                    }
                } catch (error) {
                    console.warn("Le marqueur de navigation interne n’a pas pu être nettoyé.", error);
                }
            }, 1500);
        } catch (error) {
            console.warn("La navigation interne ne peut pas être mémorisée.", error);
        }
    };

    const consumeInternalNavigation = () => {
        try {
            const marker = JSON.parse(sessionStorage.getItem(navigationKey) || "null");
            sessionStorage.removeItem(navigationKey);
            return Boolean(
                marker
                && marker.path === `${normalizePath(window.location.pathname)}${window.location.search}`
                && Date.now() >= marker.timestamp
                && Date.now() - marker.timestamp < 10000
            );
        } catch (error) {
            console.warn("Le marqueur de navigation interne n’a pas pu être lu.", error);
            return false;
        }
    };

    window.EduVaultBranding = { apply: applyBrandAssets };
    window.EduVaultNavigation = {
        markInternal: markInternalNavigation,
        consumeInternal: consumeInternalNavigation
    };

    document.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!(event.target instanceof Element)) return;

        const link = event.target.closest("a[href]");
        if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;

        const destination = new URL(link.href, window.location.href);
        if (
            destination.origin !== window.location.origin
            || (
                normalizePath(destination.pathname) === normalizePath(window.location.pathname)
                && destination.search === window.location.search
            )
        ) return;

        markInternalNavigation(destination.href);
    });

    try {
        const theme = localStorage.getItem("eduvault-theme");
        document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light";
        applyBrandAssets(document.documentElement.dataset.theme);
        document.addEventListener("DOMContentLoaded", () => {
            applyBrandAssets(document.documentElement.dataset.theme || "light");
        }, { once: true });
    } catch (error) {
        console.warn("Préférence du thème inaccessible.", error);
        document.documentElement.dataset.theme = "light";
    }
})();
