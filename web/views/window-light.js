import { html } from '../ui.js'

// Evening vignette. Decorative only. Task lamps live on the map.
export function WindowLight() {
  return html`<svg class="window-light" viewBox="0 0 128 120" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="#274846" /><stop offset="1" stop-color="#9d8052" />
      </linearGradient>
      <radialGradient id="moonlight"><stop stop-color="#ffd999" stop-opacity=".4"/><stop offset="1" stop-color="#ffd999" stop-opacity="0"/></radialGradient>
    </defs>
    <path d="M29 100V47a36 36 0 0 1 72 0v53" />
    <path d="M34 100V47a31 31 0 0 1 62 0v53Z" fill="url(#sky)" />
    <circle cx="77" cy="36" r="30" fill="url(#moonlight)" stroke="none"/>
    <path d="M79 26a9 9 0 1 0 7 13 10 10 0 0 1-7-13" fill="#ffe7ac" stroke="none"/>
    <path d="M48 35h6m-3-3v6M42 48h3m36 3h3M57 23v2" />
    <path d="M35 82l9-9 11 6 18-13 14 9 9-7v32H35Z" stroke="none" fill="#40544b"/>
    <path d="M35 85l20-7 15 8 15-9 11 5v18H35Z" fill="#243b37" stroke="none"/>
    <path d="M65 16v83M34 59h62M43 53l12-12m-7 12 6-6" />
    <path d="M8 101h112m-99 5h76m-48 5h23" />
    <g stroke="#bfceaf">
      <path d="M86 80q4-17 15-27M85 81q-4-10-12-14M90 71q6-4 11-2"/>
      <path d="M95 60q0-16 15-17-2 14-15 17Zm2 9q9-12 19-4-8 8-19 4Zm-16 5q-14-1-14-15 12 1 14 15Z" fill="#36574a"/>
    </g>
    <path d="M71 81h32l-5 18H76Z" fill="#495441"/><path d="M73 86h28"/>
    <path d="M20 101q-7-8-6-16h25q0 12-6 16Zm18-13q9-3 8 2t-9 6" fill="#364b42"/>
    <path d="M22 79c5-6-6-7 0-14m8 14c6-4-4-7 1-10"/>
  </svg>`
}
