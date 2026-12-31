import React from 'react';
import { ChevronDown } from 'lucide-react';

export default function CollapsibleSection({ id, className = '', title, count, children }) {
  return <section id={id} className={'section compact-guide-section ' + className}>
    <details className="compact-guide-details">
      <summary className="compact-guide-summary">
        <h2>{title}</h2>
        {count != null && <span className="compact-guide-count">{count}</span>}
        <ChevronDown size={22} aria-hidden="true" className="compact-guide-chevron"/>
      </summary>
      <div className="compact-guide-content">{children}</div>
    </details>
  </section>;
}
