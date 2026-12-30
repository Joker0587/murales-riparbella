import React from 'react';
import GuideImage from './GuideImage';
import { getExtraText } from '../utils/localization';
import { placeMapUrl, phoneLabel } from '../utils/navigation';

export default function FoodCard({ place, t, language }) {
  return (
    <article className="info-card food-card">
      <div className="food-visual" aria-hidden="true">
        {place.image ? <GuideImage src={place.image} alt="" loading="lazy" sizes="(max-width: 700px) 100vw, 360px" /> : <span>{place.name.split(' ').slice(0, 2).map((word) => word[0]).join('')}</span>}
      </div>
      <div className="food-card-top">
        <p className="type">{getExtraText(place, 'type', language)}</p>
        {place.bestFor && <span className="food-badge">{getExtraText(place, 'bestFor', language)}</span>}
      </div>
      <h3>{place.name}</h3>
      <p className="address">⌖ {place.address}</p>
      {place.note && <p className="place-note">{getExtraText(place, 'note', language)}</p>}
      {place.phone ? <p className="phone">{phoneLabel(place.phone)}</p> : <p className="phone muted">{t.phoneUnavailable}</p>}
      <div className="button-row food-buttons">
        {place.phone && <a className="primary link" href={`tel:${place.phone}`}>{t.call}</a>}
        <a className={place.phone ? 'secondary link' : 'primary link'} target="_blank" rel="noreferrer" href={placeMapUrl(place)}>{t.takeMe}</a>
        {place.website && <a className="secondary link" target="_blank" rel="noreferrer" href={place.website}>{t.infoButton}</a>}
      </div>
    </article>
  );
}
