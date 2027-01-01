import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';



import { ui } from './data/ui';
import { guideEvent, usageEventsEnabled } from './utils/usage';

import { getExtraText } from './utils/localization';
import { navGoogle, navApple, embedMapUrl } from './utils/navigation';
import { readIds, readFontScale, clampFontScale, savePreference, muralIdFromHash } from './utils/preferences';
import FoodCard from './components/FoodCard';
import GuideImage from './components/GuideImage';
import AppErrorBoundary from './components/AppErrorBoundary';
import NearbyExplorer from './components/NearbyExplorer';
import Passport from './components/Passport';
import AudioDock from './components/AudioDock';
import CollapsibleSection from './components/CollapsibleSection';
import { ChevronDown, Menu, Map, Maximize2, WifiOff, Coffee } from 'lucide-react';
import OfflinePack, { useOnline } from './components/OfflinePack';
import VisitExperience from './components/VisitExperience';
import Favorites, { FavoriteButton } from './components/Favorites';
import PhotoViewer from './components/PhotoViewer';
import { toggleFavorite } from './utils/interactive';
import { collectionYear, filterCollection, distanceKm, passportProgress } from './utils/experience';
const ImmersiveThematicMap = lazy(() => import('./components/ImmersiveThematicMap'));
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Analytics } from '@vercel/analytics/react';

const familyHuntItems = [
  { id: 'cinghiale', it: 'un cinghiale', en: 'a wild boar' },
  { id: 'cavallo', it: 'un cavallo', en: 'a horse' },
  { id: 'colomba', it: 'una colomba', en: 'a dove' },
  { id: 'anfora', it: 'un’anfora', en: 'an amphora' },
  { id: 'mare', it: 'il mare', en: 'the sea' },
  { id: 'pettirosso', it: 'un pettirosso', en: 'a robin' },
  { id: 'gazza', it: 'una gazza ladra', en: 'a magpie' },
  { id: 'melograno', it: 'un melograno', en: 'a pomegranate' },
  { id: 'giallo-azzurro', it: 'il colore giallo e azzurro', en: 'yellow and blue colours' },
  { id: 'pentola', it: 'una pentola', en: 'a cooking pot' },
  { id: 'vaso-etrusco', it: 'un vaso etrusco', en: 'an Etruscan vase' },
  { id: 'oliva', it: 'un’oliva', en: 'an olive' }
];

const muralLabel = (mural, language) => language === 'en' && mural.pending ? mural.title.replace('Nuova opera', 'New artwork') : mural.title;
const newBadge = (badge, language) => language === 'en' && badge === 'NOVITÀ 2026' ? 'NEW FOR 2026' : badge;

const mapCategoryConfig = {
  murals: { icon: '🎨', labelKey: 'mapFilterMurals' },
  beyond: { icon: '✦', labelKey: 'mapFilterBeyond' },
  parking: { icon: 'P', labelKey: 'mapFilterParking' },
  food: { icon: '🍴', labelKey: 'mapFilterFood' }
};



export default function App({murals, parkingSpots, placesToEat, extraPlaces}) {
  const [language, setLanguage] = useState('it');
  const online = useOnline();
  const [schematicMap,setSchematicMap] = useState(false);
  const offlineMap = !online || schematicMap;
  const [selectedId, setSelectedId] = useState(() => muralIdFromHash(window.location.hash, murals) || murals[0].id);
  const [query, setQuery] = useState('');
  const [isMuralSheetOpen, setIsMuralSheetOpen] = useState(() => Boolean(muralIdFromHash(window.location.hash, murals)));
  const [isImmersiveMapOpen, setIsImmersiveMapOpen] = useState(false);
  const [isFloatingMenuOpen, setIsFloatingMenuOpen] = useState(false);
  const [fontScale, setFontScale] = useState(readFontScale);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const audioRef = useRef(null);
  const [audioActive, setAudioActive] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [menuHidden, setMenuHidden] = useState(false);
  const favoriteKeys = useMemo(() => [...murals.map(m => 'mural-' + m.id), ...extraPlaces.map(p => 'beyond-' + p.id)], []);
  const [favoriteIds, setFavoriteIds] = useState(() => readIds('riparbellaFavorites', favoriteKeys));
  const toggleSaved = key => setFavoriteIds(ids => toggleFavorite(ids, key, favoriteKeys));
  useEffect(() => { savePreference('riparbellaFavorites', JSON.stringify(favoriteIds)); }, [favoriteIds]);
  useEffect(() => {
    let lastY = window.scrollY, anchor = lastY, direction = 0;
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      const next = Math.sign(y - lastY);
      if (next && next !== direction) { direction = next; anchor = lastY; }
      if (y < 160 || (direction < 0 && anchor - y > 18)) setMenuHidden(false);
      else if (direction > 0 && y - anchor > 48) setMenuHidden(true);
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, {passive:true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [collectionYearFilter, setCollectionYearFilter] = useState('');
  const [artistFilter, setArtistFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [mapCategory, setMapCategory] = useState('murals');
  const [mapSelectedKey, setMapSelectedKey] = useState(null);
  const [familyFoundIds, setFamilyFoundIds] = useState(() =>
    readIds('riparbellaFamilyHunt', familyHuntItems.map(item => item.id))
  );
  const [nearestStatus, setNearestStatus] = useState('idle');
  const [nearestResult, setNearestResult] = useState(null);
  const detailsRef = useRef(null);
  const tourRef = useRef(null);
  const mapRef = useRef(null);

  const t = ui[language];
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const selectedIndex = Math.max(0, murals.findIndex((m) => m.id === selectedId));
  const selectedMural = murals[selectedIndex] || murals[0];
  const nearbyItems = useMemo(() => [
    ...murals.map(item => ({ ...item, key: 'mural-' + item.id, sourceId: item.id, category: 'murals', title: muralLabel(item, language), mapsUrl: navGoogle(item.lat, item.lng) })),
    ...extraPlaces.map(item => ({ ...item, key: 'beyond-' + item.id, category: 'beyond', title: getExtraText(item, 'title', language), mapsUrl: navGoogle(item.lat, item.lng) })),
    ...placesToEat.map((item, index) => ({ ...item, key: 'food-' + index, category: 'food', title: item.name, mapsUrl: item.mapsUrl || navGoogle(item.lat, item.lng) })),
    ...parkingSpots.map((item, index) => ({ ...item, key: 'parking-' + index, category: 'parking', title: getExtraText(item, 'name', language), mapsUrl: navGoogle(item.lat, item.lng) }))
  ], [language]);
  const collectionYears = [...new Set(murals.map(collectionYear).filter(Boolean))].sort((a,b) => b.localeCompare(a));
  const collectionArtists = [...new Set(murals.map(item => item.artist).filter(Boolean))].sort((a,b) => a.localeCompare(b));
  const thematicMapItems = useMemo(() => {
    if (mapCategory === 'beyond') {
      return extraPlaces
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng))
        .map((item) => ({
          key: `beyond-${item.id}`,
          sourceId: item.id,
          category: 'beyond',
          title: getExtraText(item, 'title', language),
          subtitle: item.address,
          image: item.image,
          lat: item.lat,
          lng: item.lng,
          mapsUrl: navGoogle(item.lat, item.lng)
        }));
    }

    if (mapCategory === 'parking') {
      return parkingSpots.map((item, index) => ({
        key: `parking-${index}`,
        category: 'parking',
        title: getExtraText(item, 'name', language),
        subtitle: getExtraText(item, 'note', language),
        image: null,
        lat: item.lat,
        lng: item.lng,
        mapsUrl: navGoogle(item.lat, item.lng)
      }));
    }

    if (mapCategory === 'food') {
      return placesToEat
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng))
        .map((item, index) => ({
          key: `food-${index}`,
          category: 'food',
          title: item.name,
          subtitle: item.address,
          image: item.image,
          lat: item.lat,
          lng: item.lng,
          mapsUrl: item.mapsUrl || navGoogle(item.lat, item.lng)
        }));
    }

    return murals.map((item, index) => ({
      key: `mural-${item.id}`,
      sourceId: item.id,
      category: 'murals',
      title: muralLabel(item, language),
      subtitle: item.pending ? (language === 'en' ? item.en : item.it) : item.address,
      badge: item.badge,
      image: item.image,
      lat: item.lat,
      lng: item.lng,
      mapsUrl: navGoogle(item.lat, item.lng),
      number: index + 1
    }));
  }, [mapCategory, language]);

  const thematicSelectedItem =
    thematicMapItems.find((item) => item.key === mapSelectedKey) ||
    thematicMapItems[0] ||
    null;

  const selectMapCategory = (category) => {
    setMapCategory(category);
    setMapSelectedKey(null);
  };
  const [visitedIds, setVisitedIds] = useState(() =>
    readIds('riparbellaVisitedMurals', murals.map(item => item.id))
  );
  const filteredMurals = useMemo(() => filterCollection(murals, { query, year: collectionYearFilter, artist: artistFilter, project: projectFilter }), [query, collectionYearFilter, artistFilter, projectFilter]);

  useEffect(() => {
    const onHash = () => {
      const id = muralIdFromHash(window.location.hash, murals);
      if (id) {
        setSelectedId(id);
        setIsMuralSheetOpen(true);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    savePreference('riparbellaVisitedMurals', JSON.stringify(visitedIds));
  }, [visitedIds]);

  useEffect(() => {
    savePreference('riparbellaFamilyHunt', JSON.stringify(familyFoundIds));
  }, [familyFoundIds]);

  useEffect(() => {
    if (!isImmersiveMapOpen && !isMuralSheetOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') { if (isMuralSheetOpen) closeMuralSheet(); else setIsImmersiveMapOpen(false); }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isImmersiveMapOpen, isMuralSheetOpen]);

  const selectMural = (id, scroll = true) => {
    setSelectedId(id);
    window.history.replaceState(null, '', `#${id}`);
    if (scroll) {
      setIsMuralSheetOpen(true);
      guideEvent('mural_open', { mural: id, language });
    }
  };

  const toggleVisited = (id = selectedMural.id) => {
    setVisitedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const resetVisited = () => {
    setVisitedIds([]);
  };

  const visitProgress = passportProgress(murals, visitedIds);
  const isVisited = (id) => visitedIds.includes(id);


  const toggleFamilyFound = (id) => {
    setFamilyFoundIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  const resetFamilyHunt = () => {
    setFamilyFoundIds([]);
  };

  const findNearestMural = () => {
    if (!navigator.geolocation) {
      setNearestStatus('error');
      return;
    }

    setNearestStatus('loading');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userPosition = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };

        const candidates = murals.filter(
          (mural) => Number.isFinite(mural.lat) && Number.isFinite(mural.lng)
        );

        if (!candidates.length) {
          setNearestStatus('error');
          return;
        }

        const nearest = candidates.reduce((closest, mural) => {
          const muralDistance = distanceKm(userPosition, mural);
          const closestDistance = distanceKm(userPosition, closest);
          return muralDistance < closestDistance ? mural : closest;
        }, candidates[0]);

        const distance = distanceKm(userPosition, nearest);
        setNearestResult({ mural: nearest, distance });
        setNearestStatus('ready');
        selectMural(nearest.id, true);
      },
      () => {
        setNearestStatus('error');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    );
  };

  const closeMuralSheet = () => {
    setPhotoOpen(false);
    setIsMuralSheetOpen(false);
    if (muralIdFromHash(window.location.hash, murals)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  useEffect(() => {
    const value = clampFontScale(fontScale);
    document.documentElement.style.setProperty('--app-font-scale', value);
    savePreference('riparbellaFontScale', String(value));
  }, [fontScale]);

  const changeFontScale = (delta) => setFontScale(v => clampFontScale(v + delta));

  const goToSection = (id) => {
    setIsFloatingMenuOpen(false);
    const target = document.getElementById(id);
    const disclosure = target?.querySelector(':scope > .compact-guide-details');
    if (disclosure) disclosure.open = true;
    window.setTimeout(() => {
      target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    }, 40);
  };

  useEffect(() => {
    if (!isFloatingMenuOpen) return;
    const escape = event => { if (event.key === 'Escape') setIsFloatingMenuOpen(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [isFloatingMenuOpen]);

  useEffect(() => {
    function revealHashSection() {
      const target = document.getElementById(window.location.hash.slice(1));
      const disclosure = target?.querySelector(':scope > .compact-guide-details');
      if (disclosure) disclosure.open = true;
    }
    revealHashSection();
    window.addEventListener('hashchange', revealHashSection);
    return () => window.removeEventListener('hashchange', revealHashSection);
  }, []);

  const openDiscovery = item => {
    if (item.category === 'murals') selectMural(item.sourceId, true);
    else if (item.category === 'beyond') {
      const section = document.getElementById('oltre-murales');
      const parent = section?.querySelector(':scope > .compact-guide-details');
      const place = document.getElementById('place-' + item.id);
      if (parent) parent.open = true;
      if (place) { place.open = true; place.scrollIntoView({block:'start'}); }
    }
  };

  const shareMural = async (mural = selectedMural) => {
    const url = `${window.location.origin}${window.location.pathname}#${mural.id}`;
    const title = `${muralLabel(mural, language)} — Murales di Riparbella`;
    const text = language === 'it'
      ? `Scopri il murale "${muralLabel(mural, language)}" nel percorso dei murales di Riparbella.`
      : `Discover the mural "${muralLabel(mural, language)}" on the Riparbella mural route.`;

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      alert(language === 'it' ? 'Link della scheda copiato.' : 'Card link copied.');
    } catch {
      window.prompt(language === 'it' ? 'Copia il link della scheda:' : 'Copy the card link:', url);
    }
  };

  const goToStep = (index) => {
    const safe = (index + murals.length) % murals.length;
    selectMural(murals[safe].id, false);
    setIsMuralSheetOpen(true);
  };

  return (
    <div className={audioActive && !isImmersiveMapOpen && !privacyOpen ? "app experience-audio-active" : "app"}>
      <header id="top" className="hero premium-hero immersive-hero">
        <GuideImage src="/images/memoria-desiderio.jpg" alt="" className="immersive-hero-photo" variant="detail" fetchPriority="high" sizes="100vw" />
        <nav className="topbar">
          <div className="brand">Riparbella Murales</div>
          <div className="lang">
            <button onClick={() => { setLanguage('it'); guideEvent('language_change', { language: 'it' }); }} className={language === 'it' ? 'active' : ''}>ITA</button>
            <button onClick={() => { setLanguage('en'); guideEvent('language_change', { language: 'en' }); }} className={language === 'en' ? 'active' : ''}>ENG</button>
          </div>
        </nav>

        <div className="hero-grid">
          <div className="immersive-hero-copy">
            <p className="kicker">{t.heroKicker}</p>
            <h1>{language === 'en' ? 'Explore Riparbella' : 'Esplora Riparbella'}</h1>
            <p className="subtitle">{t.subtitle}</p>
            <div className="compact-hero-actions">
              <button type="button" onClick={() => goToSection('mappa')}><Map size={19} aria-hidden="true"/>{t.navMap}</button>
              <button type="button" aria-expanded={isFloatingMenuOpen} aria-controls="app-navigation" onClick={() => setIsFloatingMenuOpen(v => !v)}><Menu size={19} aria-hidden="true"/>{language === 'en' ? 'Menu' : 'Menu'}</button>
            </div>
            <div className="nearest-mural-action">
              <button type="button" onClick={findNearestMural} disabled={nearestStatus === 'loading'}>
                <span aria-hidden="true">⌖</span>
                <span>{nearestStatus === 'loading' ? t.nearestLoading : t.nearestButton}</span>
              </button>
              {nearestStatus === 'ready' && nearestResult && (
                <p>
                  {t.nearestFound}: <strong>{muralLabel(nearestResult.mural, language)}</strong>
                  {' · '}
                  {nearestResult.distance < 1
                    ? `${Math.max(1, Math.round(nearestResult.distance * 1000))} m`
                    : `${nearestResult.distance.toFixed(1)} km`}
                </p>
              )}
              {nearestStatus === 'error' && <p className="nearest-error">{t.nearestError}</p>}
            </div>
            <button type="button" className="hero-visit-meter" onClick={() => goToSection('passaporto')}>
              <span>{language === 'en' ? 'Your visit' : 'La tua visita'} · {visitProgress.count}/{murals.length}</span>
              <span className="hero-visit-track" aria-hidden="true"><span style={{width: visitProgress.percent + '%'}}/></span>
              <strong>{visitProgress.percent}%</strong>
            </button>
          </div>
        </div>
      </header>

      <main>
        {!online && <div className="offline-status-banner" role="status"><WifiOff size={19} aria-hidden="true"/><span>{language === 'en' ? 'Offline mode · saved content is available' : 'Modalità offline · contenuti salvati disponibili'}</span></div>}
        <VisitExperience language={language} murals={murals} items={nearbyItems} visitedIds={visitedIds} label={muralLabel}
          onOpen={openDiscovery} onListen={mural => audioRef.current?.start(mural, language)}
          onVisited={id => setVisitedIds(ids => ids.includes(id) ? ids : [...ids, id])}
          onPassport={() => goToSection('passaporto')} blocked={isMuralSheetOpen || isImmersiveMapOpen || privacyOpen || isFloatingMenuOpen}/>
        <OfflinePack language={language} online={online} dynamicMedia={[...murals,...extraPlaces,...placesToEat].some(i=>[i.image,i.audioIt,i.audioEn].some(v=>typeof v==='string'&&v.startsWith('/api/guide-media?path=')))}/>
        <NearbyExplorer items={nearbyItems} language={language} t={t} onOpenMural={id => selectMural(id, true)} />
        <CollapsibleSection id="percorso" className="route-section" title={t.route}>
          <div className="text-card">
            <p>{t.routeText}</p>
            <p>{t.routeText2}</p>
          </div>
        </CollapsibleSection>

        <CollapsibleSection id="consigli" className="tips-section" title={t.visitTipsTitle}>
          <div className="tips-grid">
            <article className="tip-card">
              <strong>{t.visitCard1Title}</strong>
              <span>{t.visitCard1Text}</span>
            </article>
            <article className="tip-card">
              <strong>{t.visitCard2Title}</strong>
              <span>{t.visitCard2Text}</span>
            </article>
            <article className="tip-card">
              <strong>{t.visitCard3Title}</strong>
              <span>{t.visitCard3Text}</span>
            </article>
            <article className="tip-card">
              <strong>{t.visitCard4Title}</strong>
              <span>{t.visitCard4Text}</span>
            </article>
          </div>
        </CollapsibleSection>

        <Passport murals={murals} visitedIds={visitedIds} onOpen={id => selectMural(id, true)} onReset={resetVisited} language={language} label={muralLabel}/>

        <Favorites items={nearbyItems} ids={favoriteIds} onOpen={openDiscovery} onToggle={toggleSaved} language={language}/>
        <CollapsibleSection id="progetto" className="project-section" title={t.projectTitle}>
          <div className="text-card">
            <p>{t.projectText1}</p>
            <p>{t.projectText2}</p>
          </div>
        </CollapsibleSection>


        <section id="mappa" className="section map-section" ref={mapRef}>
          <div className="section-heading">
            <p className="kicker">{t.stopOf} {selectedIndex + 1} {t.of} {murals.length}</p>
            <h2>{t.map}</h2>
          </div>

          <div className="map-intro-card">
            <p>{t.mapIntro}</p>
            <div className="map-intro-actions">
              <button className="primary immersive-map-launch" onClick={() => { setIsImmersiveMapOpen(true); guideEvent('map_open', { category: mapCategory, language }); }}>
                <span aria-hidden="true">⌖</span>
                {t.openImmersiveMap}
              </button>
              <button className="secondary open-current-sheet" onClick={() => setIsMuralSheetOpen(true)}>
                {language === 'it' ? 'Apri scheda tappa' : 'Open stop card'}
              </button>
            </div>
          </div>

          <div className="map-layout map-layout-v11">
            <div className="map-panel">
              {offlineMap ? <div className="offline-map-placeholder"><Map size={32} aria-hidden="true"/><strong>{language === 'en' ? 'Offline map of points' : 'Mappa offline dei punti'}</strong><p>{language === 'en' ? 'View the geographical markers without street tiles.' : 'Visualizza i punti geografici senza cartografia stradale.'}</p><button className="primary" onClick={() => setIsImmersiveMapOpen(true)}>{language === 'en' ? 'Open map' : 'Apri mappa'}</button></div> : <iframe title={language === 'it' ? 'Mappa murale selezionato' : 'Map of selected mural'} src={embedMapUrl(selectedMural.lat, selectedMural.lng)} loading="lazy"></iframe>}
              <div className="selected-map-caption">
                <strong>{selectedIndex + 1}. {muralLabel(selectedMural, language)}</strong>
                <span>{selectedMural.address}</span>
              </div>
            </div>

            <div id="murales" className="compact-map-list">
              <details className="compact-guide-details">
                <summary className="compact-guide-summary">
                  <h2>{language === 'en' ? 'Artwork collections' : 'Collezioni dei murales'}</h2>
                  <span className="compact-guide-count">{murals.length}</span>
                  <ChevronDown size={22} aria-hidden="true" className="compact-guide-chevron"/>
                </summary>
                <div className="compact-guide-content route-list">
              <div className="experience-collection">
                <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={language === 'en' ? 'Search artworks' : 'Cerca un’opera'} aria-label={language === 'en' ? 'Search artworks' : 'Cerca un’opera'}/>
                <div className="experience-collection-selects">
                  <label>{language === 'en' ? 'Year' : 'Anno'}<select value={collectionYearFilter} onChange={e => setCollectionYearFilter(e.target.value)}><option value="">{language === 'en' ? 'All years' : 'Tutti gli anni'}</option>{collectionYears.map(year => <option key={year}>{year}</option>)}</select></label>
                  <label>{language === 'en' ? 'Artist' : 'Artista'}<select value={artistFilter} onChange={e => setArtistFilter(e.target.value)}><option value="">{language === 'en' ? 'All artists' : 'Tutti gli artisti'}</option>{collectionArtists.map(artist => <option key={artist}>{artist}</option>)}</select></label>
                  <label>{language === 'en' ? 'Project' : 'Progetto'}<select value={projectFilter} onChange={e => setProjectFilter(e.target.value)}><option value="">{language === 'en' ? 'All projects' : 'Tutti i progetti'}</option><option value="fiabe2026">Le Colline delle Fiabe 2026</option></select></label>
                </div>
                <small aria-live="polite">{filteredMurals.length} / {murals.length} {language === 'en' ? 'artworks' : 'opere'}</small>
                {(query || collectionYearFilter || artistFilter || projectFilter) && <button className="secondary experience-more" onClick={() => {setQuery('');setCollectionYearFilter('');setArtistFilter('');setProjectFilter('');}}>{language === 'en' ? 'Clear filters' : 'Azzera filtri'}</button>}
              </div>
              {filteredMurals.map((mural) => { const index = murals.indexOf(mural); return (
                <article key={mural.id} className={`${selectedId === mural.id ? 'route-stop active' : 'route-stop'} ${isVisited(mural.id) ? 'visited' : ''}`}>
                  <button className="route-stop-main route-stop-main-with-image" onClick={() => selectMural(mural.id, false)}>
                    <span className="route-number">{index + 1}</span>
                    <GuideImage className="route-thumb" src={mural.image} alt={muralLabel(mural, language)} loading="lazy" variant="thumb" />
                    <span>
                      <strong>{muralLabel(mural, language)}</strong>
                      <small>{mural.pending ? (language === 'en' ? mural.en : mural.it) : mural.address}</small>
                      {mural.badge && <em className="new-work-badge">{newBadge(mural.badge, language)}</em>}
                      {isVisited(mural.id) && <em className="visited-pill">{language === 'it' ? 'Vista' : 'Seen'}</em>}
                    </span>
                  </button>
                  <div className="route-stop-actions">
                    <button onClick={() => selectMural(mural.id, true)}>{t.openCard}</button>
                    <a href={navGoogle(mural.lat, mural.lng)} target="_blank" rel="noreferrer">{t.takeMe}</a>
                  </div>
                </article>
              ); })}
              {!filteredMurals.length && <p>{language === 'en' ? 'No matching artworks.' : 'Nessuna opera corrispondente.'}</p>}
                </div>
              </details>
            </div>
          </div>

          {isImmersiveMapOpen && (
            <div className="immersive-map-overlay thematic-map-overlay" role="dialog" aria-modal="true" aria-label={t.immersiveMapTitle}>
              <div className="immersive-map-shell thematic-map-shell">
                <div className="immersive-map-topbar thematic-map-topbar">
                  <div>
                    <p className="kicker">{t.immersiveMapKicker}</p>
                    <h3>{t.immersiveMapTitle}</h3>
                  </div>
                  <button className="immersive-map-close" onClick={() => setIsImmersiveMapOpen(false)} aria-label={t.close}>×</button>
                </div>

                <div className="thematic-map-filters" role="tablist" aria-label={t.mapCategories}>
                  {Object.entries(mapCategoryConfig).map(([key, config]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={mapCategory === key}
                      className={mapCategory === key ? 'thematic-filter active' : 'thematic-filter'}
                      onClick={() => selectMapCategory(key)}
                    >
                      <span aria-hidden="true">{config.icon}</span>
                      <small>{t[config.labelKey]}</small>
                    </button>
                  ))}
                </div>

                <div className="offline-map-controls">
                  <button type="button" aria-pressed={offlineMap} disabled={!online} onClick={() => setSchematicMap(value=>!value)}>{offlineMap ? (language === 'en' ? 'Point map · offline' : 'Mappa dei punti · offline') : (language === 'en' ? 'Use offline point map' : 'Usa mappa dei punti offline')}</button>
                  {offlineMap && <small>{language === 'en' ? 'Geographical markers · no streets or walking routes' : 'Punti geografici · senza strade o itinerari pedonali'}</small>}
                </div>
                <div className="immersive-map-canvas thematic-map-canvas">
                  <AppErrorBoundary fallback={<p className="map-load-status" role="alert">{language === 'it' ? 'Mappa non disponibile. Chiudi e riprova.' : 'Map unavailable. Close and try again.'}</p>}>
                  <Suspense fallback={<p className="map-load-status" role="status">{language === 'it' ? 'Caricamento mappa…' : 'Loading map…'}</p>}>
                  <ImmersiveThematicMap
                    offline={offlineMap}
                    onTilesUnavailable={() => setSchematicMap(true)}
                    language={language}
                    items={thematicMapItems}
                    selectedKey={thematicSelectedItem?.key || null}
                    onSelect={(key) => {
                      setMapSelectedKey(key);
                      const item = thematicMapItems.find((entry) => entry.key === key);
                      if (item?.category === 'murals' && item.sourceId) {
                        selectMural(item.sourceId, false);
                      }
                    }}
                  />
                  </Suspense>
                  </AppErrorBoundary>

                  {thematicSelectedItem && (
                    <div className="thematic-map-mini-card">
                      {thematicSelectedItem.image ? (
                        <GuideImage src={thematicSelectedItem.image} alt={thematicSelectedItem.title} variant="thumb" />
                      ) : (
                        <div className="thematic-mini-icon" aria-hidden="true">
                          {mapCategoryConfig[thematicSelectedItem.category]?.icon}
                        </div>
                      )}
                      <div className="thematic-mini-copy">
                        <small>{t[mapCategoryConfig[thematicSelectedItem.category]?.labelKey]}</small>
                        <strong>{thematicSelectedItem.title}</strong>
                        <span>{thematicSelectedItem.subtitle}</span>
                        {thematicSelectedItem.badge && <em className="new-work-badge">{newBadge(thematicSelectedItem.badge, language)}</em>}
                      </div>
                      <div className="thematic-mini-actions">
                        {thematicSelectedItem.category === 'murals' && thematicSelectedItem.sourceId && (
                          <button onClick={() => {
                            setIsImmersiveMapOpen(false);
                            selectMural(thematicSelectedItem.sourceId, true);
                          }}>{t.openCard}</button>
                        )}
                        <a href={thematicSelectedItem.mapsUrl} target="_blank" rel="noreferrer">{t.takeMe}</a>
                      </div>
                    </div>
                  )}
                </div>

                <div className="thematic-map-carousel" aria-label={t.mapPoints}>
                  {thematicMapItems.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={thematicSelectedItem?.key === item.key ? 'thematic-carousel-item active' : 'thematic-carousel-item'}
                      onClick={() => {
                        setMapSelectedKey(item.key);
                        if (item.category === 'murals' && item.sourceId) selectMural(item.sourceId, false);
                      }}
                    >
                      <span>{mapCategoryConfig[item.category]?.icon}</span>
                      <strong>{item.title}</strong>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {isMuralSheetOpen && (
            <div className="mural-sheet-overlay" onClick={closeMuralSheet} role="dialog" aria-modal={!audioActive} aria-label={muralLabel(selectedMural, language)}>
          <article className="selected-mural-card mural-glass-sheet" ref={detailsRef} onClick={(e) => e.stopPropagation()}>
            <button className="sheet-close" onClick={closeMuralSheet}>{language === 'it' ? 'Chiudi' : 'Close'}</button>
            <div className="selected-mural-image-wrap">
              <button type="button" className="mural-photo-expand" disabled={!selectedMural.image} onClick={() => setPhotoOpen(true)} aria-label={language === 'en' ? 'View full-screen photo' : 'Foto a schermo intero'}>
                <GuideImage src={selectedMural.image} alt={muralLabel(selectedMural, language)} variant="detail" />
                {selectedMural.image && <span><Maximize2 size={18} aria-hidden="true"/></span>}
              </button>
            </div>
            <div className="selected-mural-content">
              <p className="kicker">{t.selectedMuralCard}</p>
              <p className="step">{t.stopOf} {selectedIndex + 1} {t.of} {murals.length}</p>
              <h3>{muralLabel(selectedMural, language)}</h3>
              {selectedMural.badge && <span className="new-work-badge">{newBadge(selectedMural.badge, language)}</span>}
              {!selectedMural.pending && <p className="meta">{selectedMural.artist} · {selectedMural.year}</p>}
              {selectedMural.address && <p className="address">⌖ {selectedMural.address}</p>}
              <div className="tags">
                {(language === 'en' ? selectedMural.tagsEn || selectedMural.tags : selectedMural.tags).map((tag) => <span key={tag}>{newBadge(tag, language)}</span>)}
              </div>

              <div className="mini-block description-block">
                <h4>{language === 'it' ? 'Descrizione dell’opera' : 'About the artwork'}</h4>
                <p>{language === 'en' ? selectedMural.en : selectedMural.it}</p>
              </div>

              {!selectedMural.pending && <>
              <div className="narration-card">
                <div className="narration-card-copy">
                  <span className="narration-icon" aria-hidden="true">🔊</span>
                  <div>
                    <strong>{language === 'en' ? 'Listen to the story' : 'Ascolta la storia'}</strong>
                    <small>{language === 'en' ? 'Narrative audio guide · AI-generated voice' : 'Audioguida narrativa · Voce generata con AI'}</small>
                  </div>
                </div>

                <button className="primary experience-listen" type="button" onClick={() => audioRef.current?.start(selectedMural, language)} disabled={!(language === 'en' ? selectedMural.audioEn : selectedMural.audioIt)}>{language === 'en' ? 'Play audio guide' : 'Riproduci audioguida'}</button>
              </div>

              <div className="mini-block">
                <h4>{t.observe}</h4>
                <p>{language === 'en' ? (selectedMural.observeEn || selectedMural.observe || selectedMural.en) : (selectedMural.observe || selectedMural.it)}</p>
              </div>

              <div className="mini-block">
                <h4>{t.findDetails}</h4>
                <ul className="detail-list">
                  {(language === 'en' ? selectedMural.detailsToFindEn || selectedMural.detailsToFind : selectedMural.detailsToFind).map((detail) => <li key={detail}>{detail}</li>)}
                </ul>
              </div>

              </>}

              {(language === 'en' ? selectedMural.directionsNextEn || selectedMural.directionsNext : selectedMural.directionsNext) && (
                <div className="mini-block next-direction">
                  <h4>{t.nextDirectionTitle}</h4>
                  <p>{language === 'en' ? selectedMural.directionsNextEn || selectedMural.directionsNext : selectedMural.directionsNext}</p>
                </div>
              )}

              <div className="button-row">
                <a href={navGoogle(selectedMural.lat, selectedMural.lng)} onClick={() => guideEvent('mural_directions', { mural: selectedMural.id, language })} target="_blank" rel="noreferrer" className="primary link">{t.google}</a>
                <a href={navApple(selectedMural.lat, selectedMural.lng)} onClick={() => guideEvent('mural_directions', { mural: selectedMural.id, language })} target="_blank" rel="noreferrer" className="secondary link">{t.apple}</a>
                <button className={isVisited(selectedMural.id) ? 'primary' : 'secondary'} onClick={() => toggleVisited(selectedMural.id)}>{isVisited(selectedMural.id) ? t.seenDone : t.markSeenShort}</button>
                <button className="secondary" onClick={() => shareMural(selectedMural)}>{t.shareCard}</button>
                <FavoriteButton saved={favoriteIds.includes('mural-' + selectedMural.id)} onToggle={() => toggleSaved('mural-' + selectedMural.id)} language={language}/>
              </div>

              <div className="button-row">
                <button className="secondary" onClick={() => goToStep(selectedIndex - 1)}>{t.previousStop}</button>
                <button className="primary" onClick={() => goToStep(selectedIndex + 1)}>{t.nextStop}</button>
              </div>
            </div>
          </article>
            </div>
          )}
        </section>

        <CollapsibleSection id="oltre-murales" className="extra-places-section" title={t.extraTitle} count={extraPlaces.length}>
          <div className="text-card">
            <p>{t.extraIntro}</p>
          </div>

          <div className="extra-places-grid">
            {extraPlaces.map((place) => (
              <details className="extra-place-card compact-place-details" key={place.id} id={'place-' + place.id}>
                <summary className="compact-place-summary">
                  <span><small>{getExtraText(place, 'category', language)}</small><strong>{getExtraText(place, 'title', language)}</strong></span>
                  <ChevronDown size={20} aria-hidden="true" className="compact-guide-chevron"/>
                </summary>
                <div className="compact-place-content">
                {place.image && (
                  <div className="extra-place-image">
                    <GuideImage src={place.image} alt={getExtraText(place, 'title', language)} loading="lazy" sizes="(max-width: 700px) 100vw, 420px" />
                  </div>
                )}
                <p className="address">⌖ {place.address}</p>
                <p className="extra-place-intro">{getExtraText(place, 'intro', language)}</p>
                <details>
                  <summary>{t.readStory}</summary>
                  <div className="extra-place-description">
                    {getExtraText(place, 'description', language).split('\n\n').map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                    <p className="credit">{getExtraText(place, 'credit', language)}</p>
                  </div>
                </details>
                <div className="button-row">
                  <a href={navGoogle(place.lat, place.lng)} target="_blank" rel="noreferrer" className="primary link">Google Maps</a>
                  <a href={navApple(place.lat, place.lng)} target="_blank" rel="noreferrer" className="secondary link">Apple Maps</a>
                  <FavoriteButton saved={favoriteIds.includes('beyond-' + place.id)} onToggle={() => toggleSaved('beyond-' + place.id)} language={language}/>
                  {place.website && <a href={place.website} target="_blank" rel="noreferrer" className="secondary link">{language === 'it' ? 'Sito web' : 'Website'}</a>}
                </div>
                </div>
              </details>
            ))}
          </div>
        </CollapsibleSection>

        <CollapsibleSection id="famiglie" className="family-section" title={t.familyTitle}>

          <div className="text-card family-card interactive-family-card">
            <div className="family-hunt-head">
              <div>
                <p>{t.familySubtitle}</p>
                <p>{t.familyIntro}</p>
              </div>
              <div className="family-hunt-progress" aria-live="polite">
                <strong>{familyFoundIds.length}/{familyHuntItems.length}</strong>
                <span>{t.familyFound}</span>
              </div>
            </div>

            <div className="family-progress-track" aria-hidden="true">
              <span style={{ width: `${Math.round((familyFoundIds.length / familyHuntItems.length) * 100)}%` }} />
            </div>

            <div className="hunt-grid interactive-hunt-grid">
              {familyHuntItems.map((item) => {
                const found = familyFoundIds.includes(item.id);
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={found ? 'hunt-item found' : 'hunt-item'}
                    onClick={() => toggleFamilyFound(item.id)}
                    aria-pressed={found}
                  >
                    <span className="hunt-check" aria-hidden="true">{found ? '✓' : ''}</span>
                    <span>{language === 'en' ? item.en : item.it}</span>
                  </button>
                );
              })}
            </div>

            {familyFoundIds.length === familyHuntItems.length && (
              <div className="family-complete" role="status">
                <span aria-hidden="true" className="hunt-celebration-star">★</span>
                <span className="hunt-confetti" aria-hidden="true">{Array.from({length: 8}, (_, i) => <i key={i} style={{'--burst-angle': (i * 45) + 'deg', '--burst-color': ['#b77826','#2e705d','#b54f67','#4c8db0'][i % 4]}}/>)}</span>
                <strong>{t.familyCompleteTitle}</strong>
                <p>{t.familyCompleteText}</p>
              </div>
            )}

            {familyFoundIds.length > 0 && (
              <button type="button" className="family-reset" onClick={resetFamilyHunt}>
                {t.familyReset}
              </button>
            )}
          </div>
        </CollapsibleSection>

        <CollapsibleSection id="parcheggi" className="practical" title={t.parking} count={parkingSpots.length}>
          <div className="practical-grid">
            {parkingSpots.map((spot) => (
              <article className="info-card" key={spot.name}>
                <h3>{getExtraText(spot, 'name', language)}</h3>
                <p>{getExtraText(spot, 'note', language)}</p>
                <p className="coords">{spot.lat}, {spot.lng}</p>
                <div className="button-row">
                  <a className="primary link" target="_blank" rel="noreferrer" href={navGoogle(spot.lat, spot.lng)}>{t.google}</a>
                  <a className="secondary link" target="_blank" rel="noreferrer" href={navApple(spot.lat, spot.lng)}>{t.apple}</a>
                </div>
              </article>
            ))}
          </div>
        </CollapsibleSection>

                        <CollapsibleSection id="dove-fermarsi" className="practical food-section" title={t.food} count={placesToEat.length}>
          <div className="text-card food-intro">
            <p>{t.foodIntro}</p>
          </div>
          <div className="practical-grid food-grid">
            {placesToEat.map((place) => <FoodCard key={place.id || place.name} place={place} t={t} language={language} />)}
          </div>
          <p className="disclaimer">{t.infoDisclaimer}</p>
        </CollapsibleSection>
      </main>


      <footer>
        <p><strong>{t.footerMade}</strong></p>
        <p>{t.footerPurpose}</p>
        <p className="footer-project">{t.footerProject}</p>
        <div className="support-box support-box-small">
          <p>{t.supportText}</p>
          <a className="support-kofi-link" href="https://ko-fi.com/francescobolognesi" target="_blank" rel="noopener noreferrer"><Coffee size={16} aria-hidden="true" />{language === 'it' ? 'Offrimi un caffè' : 'Buy me a coffee'}</a>
        </div>
        <p>{t.rightsText}</p>
        <p><strong>{t.versionLabel} — 3.2.0</strong></p>
      </footer>
      
      <div className={'floating-menu-shell' + (isFloatingMenuOpen ? ' open' : menuHidden && !audioActive ? ' menu-scroll-hidden' : '')}>
        <button
          type="button"
          className="floating-menu-trigger"
          onClick={() => setIsFloatingMenuOpen((open) => !open)}
          aria-expanded={isFloatingMenuOpen}
          aria-controls="app-navigation"
          aria-label={language === 'en' ? 'Open navigation menu' : 'Apri menu di navigazione'}
        >
          <span className="floating-menu-trigger-icon" aria-hidden="true">{isFloatingMenuOpen ? '×' : '☰'}</span>
        </button>

        {isFloatingMenuOpen && (
          <>
            <button
              type="button"
              className="floating-menu-backdrop"
              onClick={() => setIsFloatingMenuOpen(false)}
              aria-label={language === 'en' ? 'Close menu' : 'Chiudi menu'}
            />
            <nav id="app-navigation" className="floating-menu-panel compact-app-menu" aria-label={language === 'en' ? 'Quick navigation' : 'Navigazione rapida'}>
              {[
                ['top','⌂','Home'],
                ['visita','↗',language === 'en' ? 'Visit mode' : 'Modalità visita'],
                ['offline','↓',language === 'en' ? 'Visit offline' : 'Visita offline'],
                ['preferiti','♡',language === 'en' ? 'Favourites' : 'Preferiti'],
                ['vicino','⌖',language === 'en' ? 'Nearby' : 'Vicino a me'],
                ['mappa','⌖',t.navMap],
                ['murales','🎨',language === 'en' ? 'Murals' : 'Murales'],
                ['passaporto','✦',language === 'en' ? 'Passport' : 'Passaporto'],
                ['percorso','↗',t.route],
                ['consigli','ℹ',t.visitTipsTitle],
                ['oltre-murales','✦',t.extraTitle],
                ['famiglie','★',t.familyTitle],
                ['parcheggi','P',t.parking],
                ['dove-fermarsi','🍴',t.food],
                ['progetto','✧',t.projectTitle]
              ].map(([id, icon, label]) => <button key={id} type="button" onClick={() => goToSection(id)}><span aria-hidden="true">{icon}</span><strong>{label}</strong></button>)}
              <div className="floating-accessibility-tools">
                <button type="button" onClick={() => changeFontScale(-0.1)} aria-label={language === 'it' ? 'Riduci dimensione testo' : 'Decrease text size'}>A−</button>
                <button type="button" onClick={() => changeFontScale(0.1)} aria-label={language === 'it' ? 'Aumenta dimensione testo' : 'Increase text size'}>A+</button>
              </div>
              <button type="button" onClick={() => { setIsFloatingMenuOpen(false); setPrivacyOpen(true); }}>
                <span aria-hidden="true">🔒</span><strong>Privacy</strong>
              </button>
            </nav>
          </>
        )}
      </div>

      {privacyOpen && (
        <div className="privacy-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="privacy-title" onClick={() => setPrivacyOpen(false)}>
          <article className="privacy-dialog" onClick={(e) => e.stopPropagation()}>
            <button className="privacy-close" type="button" onClick={() => setPrivacyOpen(false)} aria-label={t.close}>×</button>
            <p className="kicker">Privacy</p>
            <h2 id="privacy-title">{language === 'en' ? 'Your location stays under your control' : 'La tua posizione resta sotto il tuo controllo'}</h2>
            <p>{language === 'en' ? 'Location is requested only when you use a location feature. It is used to show where you are and calculate distances to nearby places. GPS coordinates are not intentionally stored by the app.' : 'La posizione viene richiesta solo quando utilizzi una funzione di localizzazione. Serve a mostrarti dove ti trovi e a calcolare le distanze dai luoghi vicini. Le coordinate GPS non vengono intenzionalmente memorizzate dall’app.'}</p>
            <p>{language === 'en' ? 'Visit progress, favourites, family hunt progress and accessibility preferences may be stored locally in your browser. Vercel Analytics and Speed Insights are used for aggregate usage and performance information.' : 'L’avanzamento della visita, i preferiti, la caccia ai dettagli e le preferenze di accessibilità possono essere salvati localmente nel browser. Vercel Analytics e Speed Insights sono utilizzati per informazioni aggregate su utilizzo e prestazioni.'}</p>
            <p>{language === 'en' ? 'The optional offline download stores media files on this device. Removing the download leaves your visit progress and favourites unchanged.' : 'Il download offline facoltativo salva i contenuti multimediali sul dispositivo. Rimuoverlo non cancella progressi e preferiti.'}</p>
            {usageEventsEnabled && <p>{language === 'it' ? 'Le interazioni con la guida possono essere conteggiate in forma aggregata, senza inviare coordinate GPS o identificativi personali.' : 'Guide interactions may be counted in aggregate without sending GPS coordinates or personal identifiers.'}</p>}
            <button type="button" className="primary" onClick={() => setPrivacyOpen(false)}>{language === 'en' ? 'Got it' : 'Ho capito'}</button>
          </article>
        </div>
      )}
      {photoOpen && isMuralSheetOpen && <PhotoViewer image={selectedMural.image} title={muralLabel(selectedMural, language)} language={language} onClose={() => setPhotoOpen(false)}/>}
      <AudioDock ref={audioRef} language={language} hidden={isImmersiveMapOpen || privacyOpen || isFloatingMenuOpen} onActiveChange={setAudioActive} onOpen={id => selectMural(id, true)}/>
      <Analytics />
      <SpeedInsights />


    </div>
  );
}
