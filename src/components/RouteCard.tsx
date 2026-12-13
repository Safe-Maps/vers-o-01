import { ArrowUpRight, Clock3, ShieldCheck, ShieldAlert, Sparkles } from 'lucide-react';
import type { RouteOption } from '../types';

interface RouteCardProps {
  route: RouteOption;
  selected: boolean;
  recommended: boolean;
  onClick: () => void;
}

export default function RouteCard({ route, selected, recommended, onClick }: RouteCardProps) {
  const scoreColor = route.safetyScore >= 78 ? 'safe' : route.safetyScore >= 62 ? 'moderate' : 'elevated';
  return (
    <button
      className={`route-card ${selected ? 'selected' : ''}`}
      onClick={onClick}
      aria-pressed={selected}
    >
      <span className="route-card-top">
        <span className="route-title-wrap">
          <span className="route-line-key" style={{ background: route.color }} />
          <span><strong>{route.name}</strong><small>{route.descriptor}</small></span>
        </span>
        {recommended
          ? <span className="recommended-badge"><Sparkles size={11} /> Best fit</span>
          : <ArrowUpRight size={15} className="route-open-icon" />}
      </span>
      <span className="route-primary-stats">
        <strong>{route.minutes}<small> min</small></strong>
        <span className="route-distance">{route.distanceKm} km</span>
      </span>
      <span className="route-card-divider" />
      <span className="route-secondary-stats">
        <span className={`score-pill ${scoreColor}`}>
          {route.safetyScore >= 78 ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
          <b>{route.safetyScore}</b><span>/100</span>
        </span>
        <span className={`risk-label ${scoreColor}`}>{route.riskLabel} risk</span>
        <span className="risk-crossings"><Clock3 size={12} /> {route.highRiskAreas} {route.highRiskAreas === 1 ? 'area' : 'areas'}</span>
      </span>
    </button>
  );
}
