import { useEffect, useMemo, useState } from 'react';

const pageTemplates = {
  '/': () => import('./templates/index.html?raw'),
  '/index.html': () => import('./templates/index.html?raw'),
  '/pages/document-view.html': () => import('./templates/document-view.html?raw'),
  '/pages/document-view': () => import('./templates/document-view.html?raw'),
  '/pages/library.html': () => import('./templates/library.html?raw'),
  '/pages/library': () => import('./templates/library.html?raw'),
  '/pages/login.html': () => import('./templates/login.html?raw'),
  '/pages/login': () => import('./templates/login.html?raw'),
  '/pages/notifications.html': () => import('./templates/notifications.html?raw'),
  '/pages/notifications': () => import('./templates/notifications.html?raw'),
  '/pages/moderation.html': () => import('./templates/moderation.html?raw'),
  '/pages/moderation': () => import('./templates/moderation.html?raw'),
  '/pages/parcours.html': () => import('./templates/parcours.html?raw'),
  '/pages/parcours': () => import('./templates/parcours.html?raw'),
  '/pages/profile.html': () => import('./templates/profile.html?raw'),
  '/pages/profile': () => import('./templates/profile.html?raw'),
  '/pages/register.html': () => import('./templates/register.html?raw'),
  '/pages/register': () => import('./templates/register.html?raw'),
  '/pages/upload.html': () => import('./templates/upload.html?raw'),
  '/pages/upload': () => import('./templates/upload.html?raw')
};

const startupTemplates = Object.entries(pageTemplates)
  .filter(([pathname]) => pathname === '/' || (pathname.endsWith('.html') && pathname !== '/index.html'))
  .map(([, loadTemplate]) => loadTemplate);
const minimumStartupDuration = 3000;

function shouldShowStartupScreen() {
  const navigationType = performance.getEntriesByType('navigation')[0]?.type;
  if (navigationType === 'reload') {
    window.EduVaultNavigation?.consumeInternal?.();
    return true;
  }
  const isHistoryNavigation = navigationType === 'back_forward';
  const isInternalNavigation = window.EduVaultNavigation?.consumeInternal?.() || false;
  return !isHistoryNavigation && !isInternalNavigation;
}

function getPageTemplateLoader(pathname) {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  return pageTemplates[normalizedPath];
}

function LoadingScreen({ progress = 0 }) {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  return (
    <div className="app-loading-screen" role="status" aria-label="Chargement d’EduVault">
      <img src={`/assets/eduvault-logo-${theme}.png`} alt="" width="280" height="280" />
      <div
        className="loading-progress"
        role="progressbar"
        aria-label="Chargement des pages"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={progress}
      >
        <span className="loading-progress-fill" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

function NotFoundPage() {
  const [secondsRemaining, setSecondsRemaining] = useState(10);
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

  useEffect(() => {
    const countdown = window.setInterval(() => {
      setSecondsRemaining((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    const redirect = window.setTimeout(() => {
      window.location.replace('/');
    }, 10000);

    return () => {
      window.clearInterval(countdown);
      window.clearTimeout(redirect);
    };
  }, []);

  return (
    <main className="not-found-page">
      <header className="not-found-header">
        <a className="brand" href="/" aria-label="EduVault, accueil">
          <img src="/assets/eduvault-logo-light.png" alt="" width="40" height="40" />
          <span>Edu<span className="brand-accent">Vault</span></span>
        </a>
        <nav className="not-found-nav" aria-label="Navigation principale">
          <a href="/">Explorer</a>
          <a href="/pages/library.html">Bibliothèque</a>
          <a href="/pages/parcours.html">Universités</a>
        </nav>
      </header>
      <section className="not-found-content">
        <div className="not-found-copy">
          <p className="not-found-code" aria-label="Erreur 404">404</p>
          <h1>Page introuvable</h1>
          <p>Cette adresse ne mène nulle part. Le document recherché n’a pas été trouvé.</p>
          <a className="button button-primary" href="/">Retour à l’accueil</a>
          <p className="not-found-countdown">
            Retour automatique à l’accueil dans <strong>{secondsRemaining}</strong> s.
          </p>
        </div>
        <div className="not-found-stage" aria-hidden="true">
          <img src={`/assets/eduvault-logo-${theme}.png`} alt="" width="280" height="280" />
          <div className="not-found-platform" />
        </div>
      </section>
    </main>
  );
}

function LegacyPage({ loadTemplate }) {
  const [source, setSource] = useState('');
  const [templateError, setTemplateError] = useState('');
  const [scriptError, setScriptError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setTemplateError('');
    setScriptError('');

    loadTemplate()
      .then((module) => {
        if (!cancelled) setSource(module.default);
      })
      .catch((error) => {
        console.error('Impossible de charger le modèle de page EduVault.', error);
        if (!cancelled) setTemplateError('Cette page n’a pas pu être chargée.');
      });

    return () => {
      cancelled = true;
    };
  }, [loadTemplate]);

  const page = useMemo(() => {
    if (!source) return null;
    const parsed = new DOMParser().parseFromString(source, 'text/html');
    const scripts = Array.from(parsed.querySelectorAll('script')).map((script) => ({
      src: script.getAttribute('src'),
      type: script.getAttribute('type') || '',
      text: script.textContent || ''
    }));

    parsed.body.querySelectorAll('script').forEach((script) => script.remove());

    return {
      body: parsed.body.innerHTML,
      bodyClass: parsed.body.className,
      bodyAttributes: Array.from(parsed.body.attributes)
        .filter((attribute) => attribute.name !== 'class')
        .map(({ name, value }) => [name, value]),
      htmlAttributes: Array.from(parsed.documentElement.attributes)
        .map(({ name, value }) => [name, value]),
      title: parsed.title,
      description: parsed.querySelector('meta[name="description"]')?.content,
      themeColor: parsed.querySelector('meta[name="theme-color"]')?.content,
      links: Array.from(parsed.head.querySelectorAll('link[rel]')).map((link) => ({
        rel: link.rel,
        href: link.getAttribute('href'),
        type: link.type,
        crossOrigin: link.crossOrigin,
        sizes: link.sizes?.value,
        integrity: link.integrity
      })),
      scripts
    };
  }, [source]);

  useEffect(() => {
    if (!page) return undefined;

    const previousTitle = document.title;
    const previousBodyClass = document.body.className;
    const previousBodyAttributes = Array.from(document.body.attributes)
      .filter((attribute) => attribute.name !== 'class')
      .map((attribute) => [attribute.name, attribute.value]);
    const currentTheme = document.documentElement.dataset.theme || 'light';
    const previousHtmlAttributes = Array.from(document.documentElement.attributes)
      .map((attribute) => [attribute.name, attribute.value]);
    const addedLinks = [];

    document.title = page.title;
    document.body.className = page.bodyClass;

    for (const attribute of Array.from(document.body.attributes)) {
      if (attribute.name !== 'class') document.body.removeAttribute(attribute.name);
    }
    for (const [name, value] of page.bodyAttributes) {
      document.body.setAttribute(name, value);
    }
    for (const attribute of Array.from(document.documentElement.attributes)) {
      document.documentElement.removeAttribute(attribute.name);
    }
    for (const [name, value] of page.htmlAttributes) {
      document.documentElement.setAttribute(name, name === 'data-theme' ? currentTheme : value);
    }

    if (page.description) {
      let description = document.head.querySelector('meta[name="description"]');
      if (!description) {
        description = document.createElement('meta');
        description.name = 'description';
        document.head.appendChild(description);
      }
      description.content = page.description;
    }

    if (page.themeColor) {
      let themeColor = document.head.querySelector('meta[name="theme-color"]');
      if (!themeColor) {
        themeColor = document.createElement('meta');
        themeColor.name = 'theme-color';
        document.head.appendChild(themeColor);
      }
      themeColor.content = currentTheme === 'dark' ? '#0b1120' : page.themeColor;
    }

    for (const link of page.links) {
      if (
        !link.href
        || (link.rel === 'stylesheet' && /(?:^|\/)styles\//.test(link.href))
      ) continue;
      const element = document.createElement('link');
      element.rel = link.rel;
      element.href = new URL(link.href, window.location.href).href;
      if (link.type) element.type = link.type;
      if (link.crossOrigin) element.crossOrigin = link.crossOrigin;
      if (link.sizes) element.sizes = link.sizes;
      if (link.integrity) element.integrity = link.integrity;
      document.head.appendChild(element);
      addedLinks.push(element);
    }

    let cancelled = false;
    // Les scripts externes consécutifs sont insérés ensemble avec async=false :
    // le navigateur les télécharge en parallèle mais les exécute dans l'ordre.
    // Un script inline attend la fin du groupe externe qui le précède.
    const loadScripts = async () => {
      const errors = [];
      let pendingGroup = [];

      const flushGroup = async () => {
        if (!pendingGroup.length) return;
        const group = pendingGroup;
        pendingGroup = [];
        await Promise.all(group.map((scriptInfo) => new Promise((resolve) => {
          const script = document.createElement('script');
          if (scriptInfo.type) script.type = scriptInfo.type;
          script.src = new URL(scriptInfo.src, window.location.href).href;
          script.async = false;
          script.addEventListener('load', resolve, { once: true });
          script.addEventListener('error', () => {
            errors.push(`Impossible de charger le script ${scriptInfo.src}`);
            resolve();
          }, { once: true });
          document.body.appendChild(script);
        })));
      };

      for (const scriptInfo of page.scripts) {
        if (cancelled) return;
        if (scriptInfo.src) {
          pendingGroup.push(scriptInfo);
          continue;
        }
        await flushGroup();
        if (cancelled) return;
        const script = document.createElement('script');
        if (scriptInfo.type) script.type = scriptInfo.type;
        script.textContent = scriptInfo.text;
        document.body.appendChild(script);
      }
      await flushGroup();
      if (!cancelled && errors.length) {
        errors.forEach((message) => console.error(message));
        setScriptError(errors.join(' ; '));
      }
    };

    loadScripts();

    return () => {
      cancelled = true;
      addedLinks.forEach((link) => link.remove());
      document.title = previousTitle;
      document.body.className = previousBodyClass;
      for (const attribute of Array.from(document.body.attributes)) {
        if (attribute.name !== 'class') document.body.removeAttribute(attribute.name);
      }
      for (const [name, value] of previousBodyAttributes) {
        document.body.setAttribute(name, value);
      }
      for (const attribute of Array.from(document.documentElement.attributes)) {
        document.documentElement.removeAttribute(attribute.name);
      }
      for (const [name, value] of previousHtmlAttributes) {
        document.documentElement.setAttribute(name, value);
      }
    };
  }, [page]);

  if (templateError) {
    return <p role="alert">{templateError}</p>;
  }
  if (!page) {
    return <LoadingScreen progress={0} />;
  }

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: page.body }} />
      {scriptError && (
        <p role="alert" className="legacy-script-error">
          Une fonctionnalité n’a pas pu être chargée : {scriptError}
        </p>
      )}
    </>
  );
}

function StartupPage({ loadTemplate }) {
  const [startupComplete, setStartupComplete] = useState(() => !shouldShowStartupScreen());
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (startupComplete) return undefined;

    let cancelled = false;
    let completedTemplates = 0;
    const startedAt = performance.now();
    const updateProgress = () => {
      const elapsedProgress = ((performance.now() - startedAt) / minimumStartupDuration) * 70;
      const loadedProgress = (completedTemplates / startupTemplates.length) * 20;
      setProgress(Math.floor(Math.min(90, elapsedProgress + loadedProgress)));
    };
    const progressTimer = window.setInterval(updateProgress, 50);

    const preloadPages = async () => {
      const results = await Promise.allSettled(
        startupTemplates.map(async (loadPageTemplate) => {
          await loadPageTemplate();
          completedTemplates += 1;
          updateProgress();
        })
      );
      const failures = results.filter((result) => result.status === 'rejected');
      failures.forEach((result) => {
        console.error('Impossible de précharger un modèle de page EduVault.', result.reason);
      });

      const remainingTime = Math.max(0, minimumStartupDuration - (performance.now() - startedAt));
      await new Promise((resolve) => window.setTimeout(resolve, remainingTime));
      if (cancelled) return;

      setProgress(100);
      setStartupComplete(true);
    };

    preloadPages();

    return () => {
      cancelled = true;
      window.clearInterval(progressTimer);
    };
  }, [startupComplete]);

  if (!startupComplete) {
    return <LoadingScreen progress={progress} />;
  }

  return <LegacyPage loadTemplate={loadTemplate} />;
}

function App() {
  const loadTemplate = getPageTemplateLoader(window.location.pathname);
  if (!loadTemplate) return <NotFoundPage />;
  return <StartupPage loadTemplate={loadTemplate} />;
}

export default App;
