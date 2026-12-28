const icons={
 audio:'M3 10v4M7 6v12M12 3v18M17 7v10M21 10v4',
 play:'M6 4v16l14-8z',target:'M2 12h5m10 0h5M12 2v5m0 10v5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M11 12h2',
 next:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7',out:'M6 18 18 6M6 6h12v12',close:'M5 5l14 14M5 19 19 5',
 info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 11v5m0-9v.5',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
 book:'M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 grid:'M12 2 1 8l11 6 11-6zM2 12l10 6 10-6M2 16l10 6 10-6',
 flight:'m2 10 20-8-8 20-4-8zm8 4L22 2',
 check:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M7 12l3 3 7-7',
 units:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 hit:'m13 1-9 13h7l-1 9 10-14h-8z',person:'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 7 0 0 1 16 0'
};
export const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(id==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
Object.assign(icons,{
 home:'m3 10 9-7 9 7v11h-6v-7H9v7H3z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
 star:'m12 2 3 6.6 7 .9-5 5 1.2 7-6.2-3.4-6.2 3.4L7 14.5l-5-5 7-.9z',
 history:'M3 5v6h6M3 11a9 9 0 1 1 2 7M12 7v5l3 2',
 menu:'M3 5h18M3 12h18M3 19h18',
 doc:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6',
 folder:'M2 5h8l2 3h10v12H2z',
 refresh:'M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16-1M20 15a8.5 8.5 0 0 1-16 1',
 wide:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 copy:'M9 9h12v12H9zM15 6V3H3v12h3',
 world:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
 story:'M3 4h18v16H3zM3 9h18M8 4l-2 5M14 4l-2 5M20 4l-2 5m-8 3 5 2.5-5 2.5z'
})
