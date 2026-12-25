import React from 'react';

export const CAT_ICON_KEYS = [
  'cart', 'car', 'home', 'wifi', 'utensils', 'health', 'bag', 'users',
  'film', 'fees', 'briefcase', 'laptop', 'gift', 'plus', 'shield', 'plane',
  'target', 'tag', 'piggy', 'book', 'phone', 'bolt', 'droplet', 'music'
] as const;

function catPaths(name: string): React.ReactNode {
  switch (name) {
    case 'cart': return <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2.5 3h2.6l2.2 11.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L21.5 7H6.2" /></>;
    case 'car': return <><path d="M5 17h14v-5l-2.2-5.5A2 2 0 0 0 14.9 5H9.1a2 2 0 0 0-1.9 1.5L5 12v5z" /><path d="M3 17h18M7 17v2M17 17v2" /><circle cx="7.5" cy="14" r="1" /><circle cx="16.5" cy="14" r="1" /></>;
    case 'home': return <><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" /><path d="M9.5 21v-6h5v6" /></>;
    case 'wifi': return <><path d="M5 12.55a11 11 0 0 1 14 0" /><path d="M1.42 9a16 16 0 0 1 21.16 0" /><path d="M8.53 16.11a6 6 0 0 1 6.95 0" /><circle cx="12" cy="20" r="1" fill="currentColor" /></>;
    case 'utensils': return <><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18" /><path d="M15 3v18M15 3c2.8 0 4 2.5 4 6.5V13h-4" /></>;
    case 'health': return <><path d="M12 21s-7-4.5-7-10.2A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 7 3.3C19 16.5 12 21 12 21z" /><path d="M12 10.5v4M10 12.5h4" /></>;
    case 'bag': return <><path d="M6 7h12l1 13H5L6 7z" /><path d="M9 7V5a3 3 0 0 1 6 0v2" /></>;
    case 'users': return <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0" /><circle cx="17" cy="9" r="2.5" /><path d="M17.5 14a5 5 0 0 1 4 5.5" /></>;
    case 'film': return <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 4v16M17 4v16M3 9h4M17 9h4M3 15h4M17 15h4" /></>;
    case 'fees': return <><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></>;
    case 'briefcase': return <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" /></>;
    case 'laptop': return <><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 19h20" /></>;
    case 'gift': return <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" /></>;
    case 'plus': return <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>;
    case 'shield': return <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />;
    case 'plane': return <path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />;
    case 'target': return <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></>;
    case 'piggy': return <path d="M19 11c0-3.3-3.1-6-7-6-3.4 0-6.2 2-6.9 4.7L3 10.5v3l2 .7c.5 1.3 1.4 2.4 2.6 3.1V20h2.5v-1.8c.6.1 1.2.2 1.9.2s1.3-.1 1.9-.2V20h2.5v-2.8c1.6-1.1 2.6-2.7 2.6-4.6v-.1l1.5-1.5" />;
    case 'book': return <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>;
    case 'phone': return <><rect x="6" y="2.5" width="12" height="19" rx="2" /><path d="M11 18h2" /></>;
    case 'bolt': return <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" />;
    case 'droplet': return <path d="M12 2.7l5.5 6.3a7.5 7.5 0 1 1-11 0L12 2.7z" />;
    case 'music': return <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>;
    case 'tag':
    default: return <><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.3" fill="currentColor" /></>;
  }
}

export function CatIcon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {catPaths(name)}
    </svg>
  );
}

export function UiIcon({ name, size = 18 }: { name: string; size?: number }) {
  const paths = (() => {
    switch (name) {
      case 'home': return <><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" /></>;
      case 'list': return <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />;
      case 'plan': return <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>;
      case 'chart': return <path d="M18 20V10M12 20V4M6 20v-6" />;
      case 'settings': return <><circle cx="12" cy="12" r="3" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></>;
      case 'plus': return <path d="M12 5v14M5 12h14" />;
      case 'close': return <path d="M18 6L6 18M6 6l12 12" />;
      case 'left': return <path d="M15 18l-6-6 6-6" />;
      case 'right': return <path d="M9 18l6-6-6-6" />;
      case 'transfer': return <><path d="M7 16l-4-4 4-4" /><path d="M3 12h18" /><path d="M17 8l4 4-4 4" /></>;
      case 'upRight': return <path d="M7 17L17 7M9 7h8v8" />;
      case 'downLeft': return <path d="M17 7L7 17M15 17H7V9" />;
      case 'edit': return <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></>;
      case 'trash': return <><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /></>;
      case 'check': return <polyline points="20 6 9 17 4 12" />;
      case 'receipt': return <><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z" /><path d="M8 7h8M8 11h8M8 15h4" /></>;
      case 'download': return <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>;
      case 'upload': return <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></>;
      case 'search': return <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></>;
      case 'user': return <><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0 1 16 0" /></>;
      case 'logout': return <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>;
      case 'printer': return <><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></>;
      case 'eye': return <><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.8" /></>;
      case 'eyeOff': return <><path d="M17.9 17.9A10.1 10.1 0 0 1 12 19.5C5.5 19.5 2 12 2 12a18.2 18.2 0 0 1 5.1-5.9M9.9 5.7A9.4 9.4 0 0 1 12 5.5C18.5 5.5 22 12 22 12a18.2 18.2 0 0 1-2.5 3.6" /><line x1="2" y1="2" x2="22" y2="22" /></>;
      case 'alert':
      default: return <><circle cx="12" cy="12" r="9" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></>;
    }
  })();

  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths}
    </svg>
  );
}

export function KasaMark({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect width="32" height="32" rx="7" fill="var(--brand)" />
      <path d="M10.5 8.5v15M21.5 8.5l-8.5 7.5 8.5 7.5" fill="none" stroke="var(--on-brand)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
