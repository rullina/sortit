// Match the committed selection by identity, even when searching twice for the same ID.
export function focusSearchCard(request, selection, doc) {
  if (request !== selection || doc.querySelector('[aria-modal="true"]')) return
  const heading = doc.querySelector('.panel.r h2[data-focus-item]')
  if (heading?.dataset.focusItem === String(request.item)) heading.focus()
}

// The app paints equal-z-index veils in document order, including a nested veil.
export function isTopDialog(root) {
  return [...root.ownerDocument.querySelectorAll('[role="dialog"][aria-modal="true"]')].at(-1) === root
}

export function dialogControls(root) {
  return [...root.querySelectorAll('button,input,select,textarea,summary,a[href],[tabindex]')]
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled,[aria-disabled="true"]') &&
      !el.closest('[hidden],[inert]') && el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
}

export function focusDialog(root) {
  const list = dialogControls(root)
  const target = list.find(el => !el.classList.contains('close')) || list[0] || root
  target.focus()
}
