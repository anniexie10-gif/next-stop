const paths={
fold:'<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15m8-12v15"/><path d="m5 12 3-2 4 3 6-5" stroke-dasharray="1.4 2"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-14 4h2m3 0h2"/>',
layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
album:'<path d="M5 3h13a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V6a3 3 0 0 1 2-3Zm-2 15q0-2 3-2h14M7 3v13"/><path d="m10 12 3-3 3 3"/><circle cx="16.5" cy="7" r=".6"/>',
time:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
rise:'<path d="M3 16h18M5 20h14m-12-7a5 5 0 0 1 10 0M12 2v3M3 6l2 2m16-2-2 2"/>',
cloud:'<path d="M5 18a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 1 1 1 7z"/>',
moon:'<path d="M19 15A8.5 8.5 0 0 1 9 4a8.5 8.5 0 1 0 10 11Z"/>',
pin:'<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0Z"/><circle cx="12" cy="9" r="2.4"/>',note:'<path d="M5 3h14v12l-5 6H5zM14 21v-6h5M8 8h8M8 11h5"/>',
bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',prev:'<path d="m14 6-6 6 6 6"/>',next:'<path d="m9 6 6 6-6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
save:'<path d="M4 3h13l4 4v14H3V3zM7 3v6h9V3M7 21v-8h10v8"/>',
pencil:'<path d="m4 16-1 5 5-1L20 8l-4-4zM13 7l4 4M3 22h17"/>',
plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',pic:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 18 5-5 3 3 4-6 6 8"/>',
check:'<path d="m4 12 5 5L20 6"/>',range:'<path d="M4 6v12m16-12v12M4 12h16"/>'
}
export const icon=(name)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||'')+'</svg>'
