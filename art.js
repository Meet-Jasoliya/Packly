const Art = (() => {
  'use strict';
  const paths = {
    scene:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 16l4-4 3 3 5-6 6 7M9 8.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
    play:'M6 4l13 8-13 8Z',pause:'M8 5v14M16 5v14',
    plus:'M5 12h14M12 5v14', minus:'M5 12h14',close:'m6 6 12 12M18 6 6 18',
    check:'M4 12.5 9.5 18 20 6.5',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
    pen:'m15 5 4 4M4 16l13-13q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
    filter:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    layers:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
    help:'M9 18h6m-5 3h4M9 15c0-2-3.5-3.5-3.5-7a6.5 6.5 0 0 1 13 0c0 3.5-3.5 5-3.5 7Z',
    gear:'m9.5 4 .6-2h3.8l.6 2 2.1 1.2 2.1-.4 2 3.4-1.4 1.6V14l1.4 1.8-2 3.4-2.2-.5-2 1.2-.6 2.1h-3.8l-.6-2.1-2-1.2-2.2.5-2-3.4L4.7 14v-4.2L3.3 8.2l2-3.4 2.1.4zM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0Z',
    calendar:'M8 3v4m8-4v4M3 10h18M5.5 5h13A2.5 2.5 0 0 1 21 7.5v11A2.5 2.5 0 0 1 18.5 21h-13A2.5 2.5 0 0 1 3 18.5v-11A2.5 2.5 0 0 1 5.5 5Z',
    clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM12 6.5V12l3.5 2',
    bag:'M8 7V4q0-1.5 1.5-1.5h5Q16 2.5 16 4v3M6 7h12q3 0 3 3v7q0 3-3 3H6q-3 0-3-3v-7q0-3 3-3ZM8 7v13m8-13v13',
    personal:'M6 21h12q2 0 2-2v-8a8 8 0 0 0-16 0v8q0 2 2 2Zm3-18V2h6v1m-7 18v-7q0-1 1-1h6q1 0 1 1v7M10 8h4',
    copy:'M9 9h12v12H9zM15 6V3H3v12h3',
    share:'M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8 10.5l7-4m-7 7 7 4',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10l.3 7m3.7-7-.3 7',
    reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7', print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zm11-2.5h.1',
    note:'M18 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9l5-5V6a2 2 0 0 0-2-2ZM8 9h8m-8 4h4m3 7v-5h5',
    pin:'M19.5 10C19.5 16 12 22 12 22S4.5 16 4.5 10a7.5 7.5 0 1 1 15 0Zm-5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    menu:'M3 6h18M3 12h18M3 18h18', list:'m3 6 1.5 1.5L7 4.5M10 6h11M3 12l1.5 1.5L7 10.5M10 12h11M3 18l1.5 1.5L7 16.5M10 18h11',
    plane:'M22.5 12c0-1.3-2-2-4-2H15L9 2H6.7l3.1 8H5L2.7 7.5H1L2 12l-1 4.5h1.7L5 14h4.8l-3.1 8H9l6-8h3.5c2 0 4-.7 4-2z'
  };
  function icon(id,size=20) {
    return '<svg aria-hidden="true" class="icon i-'+id+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+(id==='more'?[5,12,19].map(x=>'<circle cx="'+x+'" cy="12" r="1.65" stroke="none" fill="currentColor"/>').join(''):'<path d="'+paths[id]+'"/>')+'</svg>';
  }
  // Tiny luggage stickers drawn for the category headings.
  const stickers = {
    essentials:'<g transform="rotate(14 25 22)"><rect x="14" y="4" width="25" height="33" rx="3" fill="#f49a57"/><path d="M14 10h25v13H14z" fill="#ffe4bd"/></g><g transform="rotate(-12 18 23)"><rect x="6" y="6" width="26" height="34" rx="3.6" fill="#133659"/><rect x="7.5" y="6" width="25" height="32" rx="3.5" fill="#255887"/><path d="M10 7v29" stroke="#447aaa"/><g fill="none" stroke="#ffda87" stroke-width="1.4"><circle cx="20.5" cy="21" r="7"/><ellipse cx="20.5" cy="21" rx="3" ry="7"/><path d="M13.5 21h14M16 32h9"/></g></g>',
    clothing:'<g transform="rotate(9 22 22)"><path d="m15 5-7 3-7 9 7 6 3-3v18h22V20l3 3 7-6-7-9-7-3z" fill="#5a9bc1"/><path d="M15 5q7 14 14 0" fill="#fff8e7" stroke="#257393" stroke-width="2.4"/><path d="M11 22h22m-22 6h22m-22 6h22" stroke="#fff6dd" stroke-width="2.7"/></g>',
    toiletries:'<rect x="9" y="3" width="10" height="8" rx="2" fill="#266263"/><rect x="5" y="10" width="18" height="30" rx="5" fill="#72bbaf"/><rect x="7" y="17" width="14" height="15" rx="3" fill="#fff8db"/><g transform="rotate(11 31 23)"><path d="m25 10 2 25h10l3-25" fill="#ffab65"/><rect x="27" y="34" width="10" height="6" rx="2" fill="#c75f40"/><circle cx="32" cy="21" r="4" fill="#ffffe6"/></g>',
    electronics:'<g transform="rotate(-9 22 22)"><path fill="#324855" d="M5 12h7l3-5h14l3 5h7v24H5z"/><rect x="3" y="16" rx="3" width="38" height="19" fill="#819cab"/><circle cx="22" cy="24" r="11" fill="#142f3d" stroke="#f0ebcd" stroke-width="2.5"/><circle cx="20" cy="21" r="3" fill="#73919d"/><path stroke="#ff885e" stroke-width="3" d="M33 19h5"/></g>',
    default:'<path fill="#cb8554" d="M4 14 22 5l18 9v19l-18 8-18-8z"/><path fill="#efae66" d="m4 14 18 8v19L4 33z"/><path fill="#ffce8e" d="M4 14 22 5l18 9-18 8z"/><path d="m13 10 18 8v9" fill="none" stroke="#fff1c9" stroke-width="5"/>'
  };
  function sticker(name) {
    const art=stickers[name.toLowerCase()];
    return '<svg width="40" height="40" class="sticker" aria-hidden="true" viewBox="0 0 44 44">'+(typeof art==='string'?art:stickers.default)+'</svg>';
  }
  return {icon,sticker};
})();
