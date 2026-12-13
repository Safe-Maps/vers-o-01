import { useMemo, useState } from 'react';
import {
  ArrowDownUp, ArrowLeft, ArrowRight, Bike, Check, ChevronDown, Clock3, Crosshair,
  Footprints, Info, Layers2, LocateFixed, MapPin, Menu, Minus, Navigation, Plus, Search, Shield,
  ShieldCheck, SlidersHorizontal, Sparkles, X,
} from 'lucide-react';
import MapView from './components/MapView';
import RouteCard from './components/RouteCard';
import { locations, neighborhoodFor, occurrences, periods } from './data/mockData';
import { calculateRoutes, recommendedRoute } from './lib/routes';
import type { Category, Location, Period, Preference, RouteOption } from './types';

const categories: Array<'All categories' | Category> = [
  'All categories', 'Vehicle theft', 'Robbery', 'Assault', 'Burglary', 'Other',
];

const scenarios = [
  { origin: 'paulista', destination: 'ibirapuera', label: 'Paulista → Ibirapuera' },
  { origin: 'se', destination: 'pinheiros', label: 'Sé → Pinheiros' },
  { origin: 'faria-lima', destination: 'liberdade', label: 'Faria Lima → Liberdade' },
];

const preferenceLabels: Record<Preference, string> = {
  safety: 'Prioritize safety',
  balanced: 'Balance both',
  speed: 'Prioritize speed',
};

function getLocation(id: string): Location {
  return locations.find((location) => location.id === id) ?? locations[0];
}

function currentTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export default function App() {
  const [originId, setOriginId] = useState('paulista');
  const [destinationId, setDestinationId] = useState('ibirapuera');
  const [departurePeriod, setDeparturePeriod] = useState<Period>('evening');
  const [preference, setPreference] = useState<Preference>('safety');
  const [category, setCategory] = useState<'All categories' | Category>('All categories');
  const [selectedRouteId, setSelectedRouteId] = useState<RouteOption['id']>('safest');
  const [heatmapVisible, setHeatmapVisible] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showMobilePanel, setShowMobilePanel] = useState(false);
  const [area, setArea] = useState<{ neighborhood: string; count: number; topCategory: string; risk: string } | null>(null);

  const origin = getLocation(originId);
  const destination = getLocation(destinationId);
  const routes = useMemo(() => calculateRoutes(origin, destination, departurePeriod), [origin, destination, departurePeriod]);
  const recommendation = recommendedRoute(routes, preference);
  const selectedRoute = routes.find((route) => route.id === selectedRouteId) ?? routes[1];
  const visibleOccurrences = occurrences.filter((occurrence) =>
    occurrence.period === departurePeriod && (category === 'All categories' || occurrence.category === category),
  );
  const arrivalTime = useMemo(() => {
    const arrival = new Date();
    arrival.setMinutes(arrival.getMinutes() + selectedRoute.minutes);
    return arrival.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }, [selectedRoute.minutes]);

  const runSearch = () => {
    if (originId === destinationId) {
      const alternative = locations.find((location) => location.id !== originId);
      if (alternative) setDestinationId(alternative.id);
    }
    setIsLoading(true);
    setIsNavigating(false);
    setShowMobilePanel(false);
    window.setTimeout(() => {
      setHasSearched(true);
      setSelectedRouteId(recommendedRoute(routes, preference).id);
      setIsLoading(false);
    }, 420);
  };

  const chooseScenario = (scenario: typeof scenarios[number]) => {
    setOriginId(scenario.origin);
    setDestinationId(scenario.destination);
    setSelectedRouteId('safest');
    setHasSearched(true);
    setIsNavigating(false);
    setShowMobilePanel(false);
  };

  const inspectArea = (lat: number, lng: number) => {
    const nearby = visibleOccurrences
      .map((occurrence) => ({ occurrence, distance: Math.hypot((occurrence.lat - lat) * 1.1, occurrence.lng - lng) }))
      .filter(({ distance }) => distance < 0.012);
    const categoryCounts = nearby.reduce<Record<string, number>>((counts, { occurrence }) => {
      counts[occurrence.category] = (counts[occurrence.category] ?? 0) + 1;
      return counts;
    }, {});
    const topCategory = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'No dominant category';
    const risk = nearby.length >= 4 ? 'Elevated' : nearby.length >= 2 ? 'Moderate' : 'Lower';
    setArea({ neighborhood: neighborhoodFor(lat, lng), count: nearby.length, topCategory, risk });
  };

  const activePeriod = periods.find((period) => period.id === departurePeriod)!;

  return (
    <main className="app-shell">
      <aside className={`sidebar ${showMobilePanel ? 'mobile-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><Shield size={20} strokeWidth={2.5} /><span /></div>
          <div className="brand-wordmark">safe<span>route</span><small>MOVE WITH CONFIDENCE</small></div>
          <button className="icon-button mobile-close" onClick={() => setShowMobilePanel(false)} aria-label="Close panel"><X size={19} /></button>
        </div>

        <section className="trip-section">
          <div className="section-eyebrow"><span>YOUR JOURNEY</span><span className="live-status"><i /> LIVE</span></div>
          <div className="trip-inputs">
            <div className="trip-input-row">
              <span className="input-marker origin-dot" />
              <label className="sr-only" htmlFor="origin">Starting point</label>
              <select id="origin" value={originId} onChange={(event) => setOriginId(event.target.value)}>
                {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
              </select>
              <small>FROM</small>
            </div>
            <div className="route-dotted-line" />
            <button
              className="swap-button"
              onClick={() => { setOriginId(destinationId); setDestinationId(originId); }}
              aria-label="Swap origin and destination"
            ><ArrowDownUp size={15} /></button>
            <div className="trip-input-row destination-input">
              <span className="input-marker destination-dot" />
              <label className="sr-only" htmlFor="destination">Destination</label>
              <select id="destination" value={destinationId} onChange={(event) => setDestinationId(event.target.value)}>
                {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
              </select>
              <small>TO</small>
            </div>
          </div>
          <button className="search-button" onClick={runSearch} disabled={isLoading}>
            {isLoading ? <span className="loading-spinner" /> : <Search size={16} />}
            {isLoading ? 'Finding your routes…' : 'Find safer routes'}
            {!isLoading && <ArrowRight size={16} />}
          </button>

          <div className="departure-setting">
            <div><Clock3 size={14} /><span>Depart</span></div>
            <label className="sr-only" htmlFor="departure-period">Departure time</label>
            <select id="departure-period" value={departurePeriod} onChange={(event) => setDeparturePeriod(event.target.value as Period)}>
              {periods.map((period) => <option key={period.id} value={period.id}>{period.label} · {period.range}</option>)}
            </select>
            <ChevronDown size={13} />
          </div>
        </section>

        <section className="preference-section">
          <div className="section-title-row"><h2>Route preference</h2><SlidersHorizontal size={15} /></div>
          <div className="preference-options">
            {(['safety', 'balanced', 'speed'] as Preference[]).map((value) => (
              <button
                key={value}
                className={`preference-option ${preference === value ? 'active' : ''}`}
                onClick={() => {
                  setPreference(value);
                  setSelectedRouteId(recommendedRoute(routes, value).id);
                }}
              >
                {value === 'safety' ? <ShieldCheck size={15} /> : value === 'balanced' ? <Crosshair size={15} /> : <Navigation size={15} />}
                <span>{preferenceLabels[value]}</span>
                {preference === value && <Check size={13} className="preference-check" />}
              </button>
            ))}
          </div>
        </section>

        <section className="routes-section">
          <div className="routes-heading">
            <div><div className="section-eyebrow">ROUTE OPTIONS</div><h2>{hasSearched ? 'Choose your way' : 'Your routes'}</h2></div>
            <span className="route-count">03</span>
          </div>
          <p className="route-summary">{origin.name} <ArrowRight size={12} /> {destination.name}</p>
          <div className="route-cards">
            {routes.map((route) => (
              <RouteCard
                key={route.id}
                route={route}
                selected={selectedRouteId === route.id}
                recommended={recommendation.id === route.id}
                onClick={() => { setSelectedRouteId(route.id); setIsNavigating(false); }}
              />
            ))}
          </div>
        </section>

        <section className="safety-note">
          <div className="safety-note-icon"><ShieldCheck size={16} /></div>
          <p><strong>Safer doesn't mean risk-free.</strong> Safety scores are experimental comparisons based on simulated data, not predictions.</p>
          <button aria-label="About safety scores" onClick={() => setArea({ neighborhood: 'About the safety score', count: 36, topCategory: 'Simulated data only', risk: 'Experimental' })}><Info size={14} /></button>
        </section>

        <section className="recent-section">
          <div className="section-title-row"><h2>Recent trips</h2></div>
          {scenarios.map((scenario, index) => (
            <button className="recent-trip" key={scenario.label} onClick={() => chooseScenario(scenario)}>
              <span className="recent-icon">{index === 0 ? <Footprints size={15} /> : index === 1 ? <Navigation size={15} /> : <Bike size={15} />}</span>
              <span><strong>{scenario.label}</strong><small>{index === 0 ? 'Yesterday · 6:24 PM' : index === 1 ? 'Monday · 9:10 AM' : 'Sunday · 2:35 PM'}</small></span>
              <ArrowRight size={14} className="recent-arrow" />
            </button>
          ))}
        </section>

        <footer className="sidebar-footer"><span>© 2025 SafeRoute</span><span><i /> São Paulo, BR</span></footer>
      </aside>

      <section className="map-stage">
        <MapView
          origin={origin}
          destination={destination}
          routes={routes}
          selectedRouteId={selectedRouteId}
          occurrences={visibleOccurrences}
          heatmapVisible={heatmapVisible}
          onSelectRoute={(routeId) => { setSelectedRouteId(routeId); setIsNavigating(false); }}
          onSelectArea={inspectArea}
        />

        <div className="map-topbar">
          <div className="map-location-pill">
            <MapPin size={16} /><span>São Paulo, Brazil</span><ChevronDown size={14} />
          </div>
          <div className="map-topbar-right">
            <div className="map-live-pill"><span /> Data simulation active</div>
            <button className="map-control-button" aria-label="Center map" onClick={() => { setArea(null); window.dispatchEvent(new Event('saferoute-center-map')); }}><LocateFixed size={17} /></button>
          </div>
        </div>

        <div className="map-tools">
          <button className={`layer-toggle ${heatmapVisible ? 'enabled' : ''}`} onClick={() => setHeatmapVisible((visible) => !visible)}>
            <Layers2 size={16} /><span>Safety layer</span><i className={`switch-track ${heatmapVisible ? 'on' : ''}`}><b /></i>
          </button>
          <button className="filter-toggle" onClick={() => setShowFilters((visible) => !visible)}>
            <SlidersHorizontal size={15} /><span>Filters</span><ChevronDown size={13} />
          </button>
          {showFilters && (
            <div className="filter-popover">
              <div className="popover-heading"><span>Map filters</span><button onClick={() => setShowFilters(false)} aria-label="Close filters"><X size={14} /></button></div>
              <label htmlFor="category-filter">Occurrence type</label>
              <select id="category-filter" value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
              <label htmlFor="period-filter">Time period</label>
              <select id="period-filter" value={departurePeriod} onChange={(event) => setDeparturePeriod(event.target.value as Period)}>
                {periods.map((period) => <option key={period.id} value={period.id}>{period.label} · {period.range}</option>)}
              </select>
              <div className="filter-result">{visibleOccurrences.length} simulated occurrences shown</div>
            </div>
          )}
        </div>

        <div className="map-legend">
          <div className="legend-heading"><span>SAFETY INDICATORS</span><span>SIMULATED</span></div>
          <div className="legend-scale">
            <span><i className="legend-low" />Lower</span>
            <span><i className="legend-medium" />Moderate</span>
            <span><i className="legend-high" />Elevated</span>
            <span><i className="legend-very-high" />High</span>
          </div>
          <div className="legend-caption">Based on {visibleOccurrences.length} patterns · {activePeriod.label.toLowerCase()}</div>
        </div>

        {area && (
          <div className="area-insight">
            <button className="area-close" onClick={() => setArea(null)} aria-label="Close area information"><X size={14} /></button>
            <div className="area-kicker"><span className="area-pulse" /> AREA INSIGHT</div>
            <strong>{area.neighborhood}</strong>
            <div className="area-stat-row"><span>Simulated occurrences</span><b>{area.count}</b></div>
            <div className="area-stat-row"><span>Most common</span><b>{area.topCategory}</b></div>
            <div className="area-risk-row"><span>Comparative level</span><span className={`area-risk-chip ${area.risk.toLowerCase()}`}>{area.risk}</span></div>
            <small>Selected time: {activePeriod.label} · Fictional data</small>
          </div>
        )}

        {isNavigating && (
          <div className="navigation-banner">
            <button className="nav-back" onClick={() => setIsNavigating(false)}><ArrowLeft size={17} /><span>Routes</span></button>
            <div className="nav-next-icon"><Navigation size={17} /></div>
            <div className="nav-instruction"><small>SIMULATED TURN-BY-TURN</small><strong>Continue toward {destination.name}</strong><span>Follow the highlighted {selectedRoute.name.toLowerCase()} route</span></div>
            <div className="nav-arrival"><small>ARRIVE</small><strong>{arrivalTime}</strong><span>{selectedRoute.minutes} min · {selectedRoute.distanceKm} km</span></div>
            <button className="nav-end" onClick={() => setIsNavigating(false)}><X size={16} /></button>
          </div>
        )}

        <div className="map-bottom-left">
          <div className="scale-control"><span>© OpenStreetMap contributors</span><i /></div>
          <button className="zoom-control" aria-label="Zoom in" onClick={() => window.dispatchEvent(new Event('saferoute-zoom-in'))}><Plus size={16} /></button>
          <button className="zoom-control" aria-label="Zoom out" onClick={() => window.dispatchEvent(new Event('saferoute-zoom-out'))}><Minus size={16} /></button>
        </div>

        <div className="map-bottom-card">
          <div className="map-bottom-label"><span className="bottom-route-marker" style={{ background: selectedRoute.color }} /><div><small>YOUR SELECTED ROUTE</small><strong>{selectedRoute.name} · {selectedRoute.riskLabel} risk</strong><em>{selectedRoute.summary}</em></div></div>
          <div className="map-bottom-stats"><span><Clock3 size={14} /> {selectedRoute.minutes} min</span><span><MapPin size={14} /> {selectedRoute.distanceKm} km</span><span><ShieldCheck size={14} /> {selectedRoute.safetyScore}/100</span></div>
          <button className="start-navigation" onClick={() => setIsNavigating((navigating) => !navigating)}>
            {isNavigating ? <Check size={15} /> : <Navigation size={15} />}
            {isNavigating ? 'Navigation active' : 'Start navigation'}
          </button>
        </div>

        <div className="mobile-menu-bar">
          <button onClick={() => setShowMobilePanel(true)}><Menu size={18} /> Route options</button>
          <span><Clock3 size={14} /> {selectedRoute.minutes} min</span>
          <button onClick={() => setIsNavigating(true)}><Navigation size={16} /></button>
        </div>

        <div className="simulation-disclaimer"><Sparkles size={12} /> Experimental prototype · All safety data is simulated</div>
      </section>
    </main>
  );
}
