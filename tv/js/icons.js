'use strict';
/* Tek simge ailesi: 24'lük ızgara, yuvarlak uçlar. Oynatma tuşları dolu, diğerleri çizgi. */
(function () {
  const F = 'fill="currentColor" stroke="none"';
  const turn = (d, n) => '<path d="' + d + '"/><text x="12" y="15.9" ' + F + ' font-size="8.2" font-weight="700" text-anchor="middle" font-family="Bricolage,sans-serif">' + n + '</text>';
  const I = {
    apps: '<rect x="3" y="3" width="7.5" height="7.5" rx="2.2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2.2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2.2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2.2"/>',
    live: '<rect x="2.5" y="6.5" width="19" height="13" rx="3"/><path d="M8 2.5l4 4 4-4"/>',
    vod: '<path d="M3 9.5h18v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5zM3 9.5l-.4-2.7a2 2 0 0 1 1.7-2.3l13.8-2a2 2 0 0 1 2.3 1.7l.3 2.3zM8 8.6L9.8 4M13.5 7.8l1.8-4.6"/>',
    series: '<rect x="3" y="9" width="18" height="12" rx="2.6"/><path d="M5.5 5.7h13M8 2.5h8"/>',
    search: '<circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5"/>',
    power: '<path d="M12 3v8.500"/><path d="M17.700 6.800a8 8 0 1 1-11.400 0"/>',
    moon: '<path d="M20.500 14.200A8.500 8.500 0 1 1 9.800 3.500a6.800 6.800 0 0 0 10.700 10.700z"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M10.7 18.3h2.6"/>',
    setup: '<path d="M4 7h9M18.5 7H20M4 17h2M11.5 17H20"/><circle cx="15.7" cy="7" r="2.6"/><circle cx="8.7" cy="17" r="2.6"/>',
    play: '<path ' + F + ' d="M7 4.4v15.2c0 .9 1 1.5 1.8 1l11.9-7.6c.8-.5.8-1.6 0-2.1L8.8 3.4C8 2.9 7 3.5 7 4.4z"/>',
    pause: '<g ' + F + '><rect x="5.5" y="3.5" width="4.7" height="17" rx="1.7"/><rect x="13.8" y="3.5" width="4.7" height="17" rx="1.7"/></g>',
    stop: '<rect ' + F + ' x="5" y="5" width="14" height="14" rx="2.6"/>',
    next: '<g ' + F + '><path d="M4 5.3v13.4c0 .9 1 1.4 1.7.9l9.3-6.7c.6-.4.6-1.4 0-1.8L5.7 4.4C5 3.9 4 4.4 4 5.3z"/><rect x="17" y="4" width="3.2" height="16" rx="1.5"/></g>',
    prev: '<g ' + F + '><path d="M20 5.3v13.4c0 .9-1 1.4-1.7.9L9 12.9c-.6-.4-.6-1.4 0-1.8l9.3-6.7c.7-.5 1.7 0 1.7.9z"/><rect x="3.8" y="4" width="3.2" height="16" rx="1.5"/></g>',
    back10: turn('M8.2 4.9A8.6 8.6 0 1 1 3.7 10.4M8.9 1.8L6.2 5l3.5 2.4', 10),
    fwd10: turn('M15.8 4.9A8.6 8.6 0 1 0 20.3 10.4M15.1 1.8L17.8 5l-3.5 2.4', 10),
    restart: '<path d="M4 12a8 8 0 1 0 2.6-5.9M4 3.5V8h4.5"/>',
    sub: '<rect x="2.5" y="4.5" width="19" height="15" rx="3.6"/><path d="M6.5 11.5h3.5M13.5 11.5h4M6.5 15.5h7M17 15.5h.5"/>',
    audio: '<path ' + F + ' d="M3.5 9.8v4.4c0 .6.4 1 1 1h2.7l4 3.6c.7.6 1.6.1 1.6-.7V5.9c0-.8-.9-1.3-1.6-.7l-4 3.6H4.5c-.6 0-1 .4-1 1z"/><path d="M16 9a4.3 4.3 0 0 1 0 6M18.7 6.2a8.2 8.2 0 0 1 0 11.6"/>',
    fit: '<path d="M3.5 9V6A2.5 2.5 0 0 1 6 3.5h3M15 3.5h3A2.5 2.5 0 0 1 20.5 6v3M20.5 15v3a2.5 2.5 0 0 1-2.5 2.5h-3M9 20.5H6A2.5 2.5 0 0 1 3.5 18v-3"/>',
    heart: '<path d="M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 9 2.3C21 15 12 20.5 12 20.5z"/>',
    hearted: '<path d="M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 9 2.3C21 15 12 20.5 12 20.5z" fill="currentColor"/>',
    clip: '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9v6l5-3z" fill="currentColor"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18"/>',
    check: '<path d="M4.5 12.5l5 5L19.5 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', off: '<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>',
    left: '<path d="M14.5 5l-7 7 7 7"/>', right: '<path d="M9.5 5l7 7-7 7"/>', up: '<path d="M5 14.5l7-7 7 7"/>', down: '<path d="M5 9.5l7 7 7-7"/>',
    star: '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.3l3.5 2"/>',
    news: '<path d="M4 5h12.5v13A2.5 2.5 0 0 0 19 20.5H6.5A2.5 2.5 0 0 1 4 18zM16.5 9H21v9a2.5 2.5 0 0 1-2.2 2.5M7.5 9h5.5M7.5 12.7h5.5M7.5 16.3h3"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 8V3.2M15.8 10.8l4.7-1.4M14.3 15.2l2.7 4.2M9.7 15.2L7 19.4M8.2 10.8L3.5 9.4"/>',
    leaf: '<path d="M5 19c0-9 5-14.5 15.5-15C20.5 14.5 15.5 19 8 19c-1.3 0-3 0-3 2M5 19c2-4.5 5-7.3 9.5-9.5"/>',
    kid: '<circle cx="12" cy="12" r="9"/><path d="M8 14.2a4.8 4.8 0 0 0 8 0M9 9.4v.1M15 9.4v.1"/>',
    music: '<circle cx="6.5" cy="18" r="3"/><circle cx="17.5" cy="16" r="3"/><path d="M9.5 18V6l11-2.2V16"/>',
    pin: '<path d="M12 21.5s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9.5" r="2.5"/>',
    wind: '<path d="M3 9h11a2.7 2.7 0 1 0-2.5-3.7M3 13h15a2.8 2.8 0 1 1-2.6 3.8M3 17h7a2.2 2.2 0 1 1-2 3"/>',
    drop: '<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>',
    thermo: '<path d="M14.5 13.5V5.5a2.5 2.5 0 0 0-5 0v8a4.5 4.5 0 1 0 5 0zM12 9v8"/>',
    rise: '<path d="M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 9V3M9 6l3-3 3 3M4 12l1.5 1.3M20 12l-1.5 1.3"/>',
    set: '<path d="M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 3v6M9 6l3 3 3-3M4 12l1.5 1.3M20 12l-1.5 1.3"/>',
    umbrella: '<path d="M3 12.5a9 9 0 0 1 18 0zM12 12.5V19a2 2 0 0 0 4 0M12 3.5V2.5"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-3.5L4 9.5M4 4.5v5h5M4 13a8 8 0 0 0 14.5 3.5l1.5-2M20 19.5v-5h-5"/>',
    trash: '<path d="M4 6.5h16M9 6.5V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5v2M6 6.5l1 12A2.5 2.5 0 0 0 9.5 21h5a2.5 2.5 0 0 0 2.5-2.5l1-12M10 11v5.5M14 11v5.5"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    qr: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.6"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.6"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.6"/><path d="M14 14.5h2.5M20.5 14v3M14 18v2.5h3M20.5 20.5v.1"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12.5" rx="3"/><path d="M6 10h.1M10 10h.1M14 10h.1M18 10h.1M7.5 14.5h9"/>',
    remote: '<rect x="7.5" y="2.5" width="9" height="19" rx="4"/><circle cx="12" cy="8" r="2"/><path d="M10.5 14h.1M13.5 14h.1M10.5 17h.1M13.5 17h.1"/>',
    size: '<path d="M3 18.5L7.7 6l4.7 12.5M4.7 14.5h6M14 18.5l3.3-8.5 3.2 8.5M15.2 15.7h4.2"/>',
    place: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7.5 16h9"/>',
    delay: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4h3M9.5 2.5h5"/>',
    glass: '<path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z"/>',
    folder: '<path d="M3 7.5a2 2 0 0 1 2-2h4.2l2.2 2.6H19a2 2 0 0 1 2 2v6.9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    list: '<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.2 6.5h.1M4.2 12h.1M4.2 17.5h.1"/>',
    user: '<circle cx="12" cy="8" r="4.3"/><path d="M4 20.5c.8-4 4-6 8-6s7.2 2 8 6"/>',
    send: '<path d="M21 3.5L10.5 14M21 3.5l-6.5 17-4-6.5-7-4z"/>',
    back: '<path d="M9.5 4.5L4 10l5.5 5.5M4 10h10.5a5 5 0 0 1 0 10H9"/>',
    home: '<path d="M3.5 11.3L12 4l8.5 7.3M5.7 9.5V18a2 2 0 0 0 2 2h8.600a2 2 0 0 0 2-2V9.5M10 20v-5.5h4V20"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.7"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2"/>',
    tvhome: '<rect x="2" y="3.5" width="20" height="14" rx="2.6"/><path d="M8 21h8M8.400 11.200L12 8l3.600 3.200M9.400 10.600v3.400h5.200v-3.400"/>',
    hdmi: '<path d="M4 7h16a1.500 1.500 0 0 1 1.500 1.500v4.300L18.500 17h-13l-3-4.200V8.500A1.500 1.500 0 0 1 4 7zM7.500 11v1.500M12 11v1.500M16.500 11v1.500"/>',
    apps2: '<rect x="3.500" y="3.500" width="7" height="7" rx="2"/><rect x="13.500" y="3.500" width="7" height="7" rx="2"/><rect x="3.500" y="13.500" width="7" height="7" rx="2"/><path d="M17 14v6M14 17h6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.1"/>'
  };
  S.ICONS = I;
  S.icon = (name, cls) => { const s = S.el('span', { class: 'ic' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (I[name] || I.info) + '</svg>'; return s; };
  /* Kategori adından simge: konuyu S.hint tanır (sözcükler dil dosyalarında). */
  const ART = { Sports: 'ball', News: 'news', Kids: 'kid', Animation: 'kid', Anime: 'kid', Music: 'music', Radio: 'music', Documentary: 'leaf', Nature: 'leaf', Cinema: 'vod', 'TV movies': 'vod', Series: 'series', Local: 'pin', New: 'glass' };
  S.catIcon = (name, other) => ART[S.hint(name)] || other || 'live';
})();
