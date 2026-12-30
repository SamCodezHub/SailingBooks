(function () {
  'use strict';

  const shapes = {
    localLibrary: '<circle cx="12" cy="12" r="8.3" fill="var(--ui-icon-muted)"/><circle cx="12" cy="12" r="5.4" fill="var(--ui-icon-base)"/><path d="M3.6 12h2M18.4 12h2M12 3.6v2M12 18.4v2M6.05 6.05l1.4 1.4M16.55 16.55l1.4 1.4M17.95 6.05l-1.4 1.4M7.45 16.55l-1.4 1.4"/><path d="M7 10.1c1.8-.6 3.4-.2 5 1.1 1.6-1.3 3.2-1.7 5-1.1v5.7c-1.8-.6-3.4-.2-5 1.1-1.6-1.3-3.2-1.7-5-1.1z" fill="var(--ui-icon-base)"/><path d="M12 11.2v5.7"/>',
    onlineLibrary: '<path d="M4.1 15.8a4.4 4.4 0 0 1 .8-8.7 6.3 6.3 0 0 1 11.8.2 4.3 4.3 0 0 1 3.2 8.5" fill="var(--ui-icon-muted)"/><path d="M10 20h7M11 19.8V9.1l2.1-2.2 2.1 2.2v10.7M11 11.4h4.2M12.1 14.1h2M13.2 16.5h.1"/><path d="M11 11.4h4.2" stroke="var(--ui-icon-accent)"/>',
    flowchart: '<path d="M5 5.5h5.5v4.8H5zM13.5 14h5.5v4.8h-5.5zM4 17.8h5.5v3.2H4z" fill="var(--ui-icon-muted)"/><path d="M10.5 7.9h2.1a2 2 0 0 1 2 2v2.1M14.6 12l-1.6 1.6M14.6 12l1.6 1.6M9.5 19.4h2.3a2.8 2.8 0 0 0 2.8-2.8M19 5.1l-2.6 2.6M19 5.1l-.3 3.1M19 5.1l-3.1-.3"/><circle cx="19" cy="5.1" r="2.3" fill="var(--ui-icon-base)"/>',
    statistics: '<path d="M4 20h16M5.5 19V14M9 19V9M12.5 19V12M16 19V5M19.5 19V8" stroke="var(--ui-icon-accent)"/><path d="m4.2 11.5 4-4 3.2 2.5 5.3-5.1 2.8 1.7"/>',
    continue: '<path d="M3 17.3h17.5l-2 2.2H6z" fill="var(--ui-icon-muted)"/><path d="M7.2 16.8 12.6 6v10.8M13 8.8c2.2 1.6 3.1 4.1 3.3 8M12.4 6l5.1 5.4h-5.1" fill="var(--ui-icon-accent)"/><path d="M3 17.3h17.5l-2 2.2H6zM7.2 16.8 12.6 6v10.8M13 8.8c2.2 1.6 3.1 4.1 3.3 8M12.4 6l5.1 5.4h-5.1"/><circle cx="18.5" cy="17.6" r="4" fill="var(--ui-icon-base)"/><path d="m17.5 15.6 2.5 2-2.5 2z" fill="var(--ui-icon-accent)"/>',
    folders: '<path d="M3.5 7.2a1.7 1.7 0 0 1 1.7-1.7h4l2 2h7.6a1.7 1.7 0 0 1 1.7 1.7v8.9a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7z" fill="var(--ui-icon-muted)"/><path d="M3.7 10h16.5M6.4 15.1c2.2-2.2 4.4 2.2 6.6 0s4.4 2.2 6.6 0" stroke="var(--ui-icon-accent)"/>',
    finished: '<path d="M12 21v-8M12 13 8.6 9.4a2.8 2.8 0 0 1 4-4l1.1 1.1 1.1-1.1a2.8 2.8 0 0 1 4 4L16 13M12 16h4.2M12 19h-2.5M12 21H9"/><path d="m15.6 17.7 1.8 1.8 3.1-3.5" stroke="var(--ui-icon-accent)"/>',
    readAloud: '<path d="M4 6.5c3-.9 5.5-.3 8 1.7 2.5-2 5-2.6 8-1.7v12c-3-.9-5.5-.3-8 1.7-2.5-2-5-2.6-8-1.7z" fill="var(--ui-icon-muted)"/><path d="M12 8.2v12M7 10.1c1.5-.3 2.5.1 3.5.9M7 13.1c1.5-.3 2.5.1 3.5.9M14 11l2.2 1.1v3.4L14 16.6z"/><path d="M18 11a4 4 0 0 1 0 5M19.8 9a7 7 0 0 1 0 9" stroke="var(--ui-icon-accent)"/>',
    loading: '<circle cx="12" cy="12" r="8" stroke-dasharray="31 19"/>',
    markFinished: '<path d="M5 21V4M5.5 5h12l-2.2 3 2.2 3h-12z" fill="var(--ui-icon-muted)"/><path d="m11.5 16.2 2 2 4.6-5" stroke="var(--ui-icon-accent)"/>',
    download: '<path d="M12 3v11M8 10l4 4 4-4M5 16.5v3h14v-3M8.5 19.5l1.5-2h4l1.5 2"/><path d="M8 10l4 4 4-4" stroke="var(--ui-icon-accent)"/>',
    addBooks: '<path d="M4.1 15.4a4.1 4.1 0 0 1 .6-8.1 6.3 6.3 0 0 1 11.9.4 4 4 0 0 1 3.3 7.7" fill="var(--ui-icon-muted)"/><path d="M12 18V9M9.5 11.5 12 9l2.5 2.5M17.5 18v4M15.5 20h4" stroke="var(--ui-icon-accent)"/>',
    storage: '<path d="M4 4.5h12v3H4zM4 9h12v3H4zM4 13.5h12v3H4z" fill="var(--ui-icon-muted)"/><path d="M6 6h8M6 10.5h8M6 15h8M4 20h16M17.5 18v-5M20 18v-8" stroke="var(--ui-icon-accent)"/>',
    tick: '<path d="m4.5 12.5 5 5 10-11"/>',
    return: '<path d="M9 7 4 12l5 5M4.5 12H15a5 5 0 0 1 0 10"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    read: '<path d="M4 6.5c3-.9 5.5-.3 8 1.7 2.5-2 5-2.6 8-1.7v12c-3-.9-5.5-.3-8 1.7-2.5-2-5-2.6-8-1.7z" fill="var(--ui-icon-muted)"/><path d="M12 8.2v12M7 10.5c1.5-.3 2.5.1 3.5.9M7 13.5c1.5-.3 2.5.1 3.5.9"/>',
    notes: '<path d="M5 3.5h9l4 4V20H5z" fill="var(--ui-icon-muted)"/><path d="M14 3.8v4h4M8.5 11h6M8.5 14h4" stroke="var(--ui-icon-base)"/><path d="m13.8 18.2 4-4 1.7 1.7-4 4-2.4.7z" fill="var(--ui-icon-accent)"/>',
    fontDecrease: '<path d="M2.8 19 8.2 5h2L15.6 19M5 14h8.3"/><path d="M19 5.5v8m-3-3 3 3 3-3M17 17.2h4" stroke="var(--ui-icon-accent)"/>',
    fontSize: '<path d="M3 18.5h18M4.5 18.5v-3M8 18.5v-5M11.5 18.5v-3M15 18.5v-5M18.5 18.5v-3" stroke="var(--ui-icon-muted)"/>',
    fontIncrease: '<path d="M2.8 19 8.2 5h2L15.6 19M5 14h8.3"/><path d="M19 14V6m-3 3 3-3 3 3M17 17.2h4" stroke="var(--ui-icon-accent)"/>',
    cleanView: '<path d="M3.5 6.5c3-.9 5.5-.3 8.5 1.8 3-2.1 5.5-2.7 8.5-1.8v12c-3-.9-5.5-.3-8.5 1.8-3-2.1-5.5-2.7-8.5-1.8z" fill="var(--ui-icon-muted)"/><path d="M12 8.3v12M6.5 10.3c1.2-.2 2.4.1 3.5.8M14 11.1c1.2-.7 2.4-1 3.5-.8"/><path d="m18.8 2 .5 1.8 1.7.6-1.7.5-.5 1.8-.6-1.8-1.7-.5 1.7-.6z" fill="var(--ui-icon-accent)"/>',
    fullWidth: '<path d="M3.5 5.5h6.7c.7 0 1.3.2 1.8.7.5-.5 1.1-.7 1.8-.7h6.7v13h-6.7c-.7 0-1.3.2-1.8.7-.5-.5-1.1-.7-1.8-.7H3.5z" fill="var(--ui-icon-muted)"/><path d="M12 6.2v13M9.3 10 6.8 12l2.5 2M14.7 10l2.5 2-2.5 2" stroke="var(--ui-icon-accent)"/>'
  };

  const tooltip = document.createElement('div');
  tooltip.className = 'ui-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  document.body.append(tooltip);

  let target = null;

  function svg(name, className = 'ui-icon-svg') {
    const content = shapes[name] || shapes.close;
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${content}</svg>`;
  }

  function inline(name, label) {
    const element = document.createElement('span');
    element.className = 'ui-icon-tip';
    element.dataset.tooltip = label;
    element.tabIndex = 0;
    element.setAttribute('role', 'img');
    element.setAttribute('aria-label', label);
    element.innerHTML = svg(name);
    return element;
  }

  function setButton(element, name, label) {
    if (!element) return element;
    const input = element.querySelector('input[type="file"]');
    element.replaceChildren();
    element.classList.add('ui-icon-only');
    tooltipFor(element, label);
    element.innerHTML = svg(name);
    if (input) {
      input.setAttribute('aria-label', label);
      element.append(input);
    }
    return element;
  }

  function setIndicator(element, name, value, label) {
    if (!element) return element;
    element.replaceChildren();
    element.classList.add('ui-icon-indicator');
    element.tabIndex = 0;
    element.setAttribute('role', 'img');
    element.setAttribute('aria-label', label);
    element.innerHTML = svg(name);
    const valueElement = document.createElement('span');
    valueElement.className = 'ui-icon-indicator-value';
    valueElement.textContent = value;
    element.append(valueElement);
    tooltipFor(element, label);
    return element;
  }

  function tooltipFor(element, label) {
    if (!element || !label) return element;
    element.dataset.tooltip = label;
    if (!element.getAttribute('aria-label')) element.setAttribute('aria-label', label);
    element.removeAttribute('title');
    if (target === element) {
      tooltip.textContent = label;
      place();
    }
    return element;
  }

  function setHeading(element, name, label, text) {
    if (!element) return element;
    const icon = inline(name, label);
    const caption = document.createElement('span');
    caption.className = 'ui-heading-label';
    caption.textContent = text;
    element.replaceChildren(icon, caption);
    return element;
  }

  function find(node) {
    return node instanceof Element ? node.closest('[data-tooltip]') : null;
  }

  function place() {
    if (!target || !target.isConnected) return;
    const rect = target.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + rect.width / 2 - width / 2));
    const below = rect.bottom + 6;
    const top = below + height <= window.innerHeight - 8 ? below : Math.max(8, rect.top - height - 6);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function show(element) {
    if (!element?.dataset.tooltip) return;
    target = element;
    tooltip.textContent = element.dataset.tooltip;
    tooltip.classList.add('is-visible');
    place();
  }

  function hide() {
    target = null;
    tooltip.classList.remove('is-visible');
  }

  function bindNativeTitles(root) {
    if (!root) return;
    const elements = [];
    if (root instanceof Element && root.matches('button[title], [role="button"][title]')) elements.push(root);
    if (root.querySelectorAll) elements.push(...root.querySelectorAll('button[title], [role="button"][title]'));
    for (const element of elements) tooltipFor(element, element.getAttribute('title'));
  }

  bindNativeTitles(document);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') bindNativeTitles(record.target);
      else for (const node of record.addedNodes) if (node.nodeType === 1) bindNativeTitles(node);
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });

  document.addEventListener('pointerover', event => {
    const element = find(event.target);
    if (element) show(element);
  });
  document.addEventListener('pointerout', event => {
    if (target && !target.contains(event.relatedTarget) && document.activeElement !== target) hide();
  });
  document.addEventListener('focusin', event => {
    const element = find(event.target);
    if (element) show(element);
  });
  document.addEventListener('focusout', event => {
    if (target && !target.contains(event.relatedTarget) && !target.matches(':hover')) hide();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hide();
  });
  window.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);

  window.Icons = window.SailingIcons = { svg, inline, setButton, setIndicator, setHeading, tooltipFor };
})();
