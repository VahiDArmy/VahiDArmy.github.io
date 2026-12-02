
```js
import { el, icon } from '../utils/dom.js';

let root = null;

function getRoot() {
  if (root && document.body.contains(root)) return root;
  root = document.getElementById('toast-root');
  if (!root) {
    root = el('div', { id: 'toast-root', class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(root);
  }
  return root;
}

export function toast(message, { type = 'info', timeout = 3200, action = null } = {}) {
  const container = getRoot();
  const iconName = type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info';
  const iconColor =
    type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--info)';

  const closeBtn = el('button', {
    class: 'icon-btn toast__close',
    type: 'button',
    'aria-label': 'بستن',
  }, icon('close', 16));

  const node = el(
    'div',
    { class: `toast toast--${type}` },
    el('span', { style: { color: iconColor, flex: '0 0 auto' } }, icon(iconName, 18)),
    el('span', { class: 'toast__msg', style: { flex: '1 1 auto', minWidth: '0' } }, message),
    action
      ? el(
          'button',
          {
            class: 'btn btn--sm btn--ghost',
            type: 'button',
            onClick: () => {
              try { action.onClick(); } finally { dismiss(); }
            },
          },
          action.label
        )
      : null,
    closeBtn
  );

  container.appendChild(node);

  let timer = null;
  const dismiss = () => {
    if (timer) clearTimeout(timer);
    node.style.transition = 'opacity 160ms ease, transform 160ms ease';
    node.style.opacity = '0';
    node.style.transform = 'translateY(8px)';
    setTimeout(() => node.remove(), 180);
  };
  closeBtn.addEventListener('click', dismiss);

  if (timeout > 0) timer = setTimeout(dismiss, timeout);
  return { dismiss };
}

export const toastSuccess = (m, o) => toast(m, { ...o, type: 'success' });
export const toastError = (m, o) => toast(m, { ...o, type: 'error', timeout: o?.timeout ?? 5000 });
export const toastInfo = (m, o) => toast(m, { ...o, type: 'info' });
