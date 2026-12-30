import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import GuideImage from './GuideImage';

// Native dialog provides an isolated top-layer, focus trapping and focus restoration.
export default function PhotoViewer({ image, title, language, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className="photo-viewer" aria-label={title} onCancel={event => {event.preventDefault();onClose();}} onKeyDown={event => {if (event.key === 'Escape') event.stopPropagation();}} onClick={event => {if (event.target === dialog.current) onClose();}}>
    <div className="photo-viewer-bar"><strong>{title}</strong><button autoFocus onClick={onClose} aria-label={language === 'en' ? 'Close photo' : 'Chiudi foto'}><X size={25}/></button></div>
    <GuideImage src={image} alt={title} variant="detail" sizes="100vw"/>
  </dialog>;
}
