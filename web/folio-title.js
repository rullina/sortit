import { html, useApp } from './ui.js'

// Ink drawing of a reading lamp, books and a window. No remote images or fonts.
export function FolioTitle() {
  const { now, store } = useApp()
  const sample = store.log.some(e => e.kind === 'item.add' && e.source === 'example')
  const today = new Date(now).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
  return html`<header class="folio-title">
    <div><p>${today}${sample ? '  ·  Пример' : ''}</p><h1>Квартира</h1></div>
    <svg viewBox="0 0 110 86" width="106" height="83" aria-hidden="true">
      <path fill="#edd1b2" d="M17 72V37a34 34 0 0 1 68 0v35Z"/>
      <path fill="#562537" d="M22 70V37a29 29 0 0 1 58 0v33Z"/>
      <path fill="#ffdda1" d="M49 15a10 10 0 1 0 10 14 12 12 0 0 1-10-14M34 27l1.3 4 3.7 1-3.7 1-1.3 4-1-4-4-1 4-1ZM65 13l.8 3 3 .8-3 .8-.8 3-.8-3-3-.8 3-.8Z"/>
      <path fill="#fae7c8" d="M21 39h60v2H21zM50 35h2v35h-2z"/>
      <path d="M6 73h98M16 77h76M32 81h40" stroke="#562537" stroke-width="1.5"/>
      <g stroke="#512535" stroke-linejoin="round" stroke-width="1.6">
        <path fill="#f2ad58" d="M62 72q10-8 14-28l11-4 14 32Z"/>
        <path fill="#ffedcb" d="M66 72q6-6 13-25l8-1 9 26Z"/>
        <path fill="#c85631" d="M62 49l9-22h17l10 22Z"/>
        <path fill="none" d="M71 49l5-22m4 0v39m4-39 5 22m2 0v7"/>
        <path fill="#512535" d="M68 72q1-5 12-5t12 5Z"/>
        <path fill="#e2794b" d="M17 71v-8h43v8ZM24 54h32v8H24Z"/>
        <path fill="#fff6dc" d="M22 64h37v6H22zM24 55h26v6H24z"/>
        <path fill="#79a189" d="M25 53Q9 54 7 41q15 2 18 12Zm1 0q1-14 13-18-1 13-13 18Z"/>
      </g>
    </svg></header>`
}
