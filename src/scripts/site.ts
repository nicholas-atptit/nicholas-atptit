export {};
const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) =>
  root.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(s),
];
const searchText = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();

function updateQuery(params: URLSearchParams) {
  history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`);
  syncLanguageLinks();
}

const themeButton = $<HTMLButtonElement>('#theme-toggle');
function syncTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeButton?.setAttribute('aria-pressed', String(dark));
  if (themeButton) themeButton.setAttribute('aria-label', (dark ? themeButton.dataset.lightLabel : themeButton.dataset.darkLabel) ?? '');
}
syncTheme();
themeButton?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {
    /* Theme still works without storage. */
  }
  syncTheme();
});
const menu = $<HTMLButtonElement>('#menu-toggle'),
  nav = $('#navigation');
function closeMenu() {
  nav?.classList.remove('is-open');
  menu?.setAttribute('aria-expanded', 'false');
  if (menu) menu.setAttribute('aria-label', menu.dataset.openLabel ?? '');
}
menu?.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  nav?.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', (open ? menu.dataset.closeLabel : menu.dataset.openLabel) ?? '');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
nav?.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a')) closeMenu();
});
document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('.site-header')) closeMenu();
});
window.matchMedia('(min-width:1181px)').addEventListener('change', (e) => {
  if (e.matches) closeMenu();
});

const languageLinks = $$<HTMLAnchorElement>('[data-language-option]');
function syncLanguageLinks() {
  for (const link of languageLinks) {
    const destination = new URL(link.href);
    destination.search = location.search;
    destination.hash = location.hash;
    link.href = destination.href;
  }
}
syncLanguageLinks();
window.addEventListener('hashchange', syncLanguageLinks);
for (const link of languageLinks) {
  link.addEventListener('focus', syncLanguageLinks);
  link.addEventListener('pointerdown', syncLanguageLinks);
  link.addEventListener('click', () => {
    syncLanguageLinks();
    try {
      localStorage.setItem('preferred-language', link.hreflang);
    } catch {
      // Explicit routes remain available without storage.
    }
  });
}

const library = $<HTMLElement>('[data-library]');
if (library) {
  const input = $<HTMLInputElement>('input[type=search]', library)!;
  const controls = $$<HTMLSelectElement>('select', library);
  const records = $$<HTMLElement>('[data-publication]', library);
  const searchIndex = new Map(records.map((record) => [record, searchText(record.dataset.search ?? '')]));
  const list = $('.publications-list', library)!;
  const query = new URLSearchParams(location.search);
  controls.forEach((c) => {
    const value = query.get(c.name);
    if (value && [...c.options].some((o) => o.value === value)) c.value = value;
  });
  input.value = query.get('search') || '';
  function render() {
    const value = (name: string) => controls.find((x) => x.name === name)?.value || '';
    const term = searchText(input.value);
    let count = 0;
    records.forEach((p) => {
      const d = p.dataset;
      const visible =
        (!term || searchIndex.get(p)?.includes(term)) &&
        (!value('year') || d.year === value('year')) &&
        (!value('venue') || d.venue === value('venue')) &&
        (!value('status') || d.status === value('status')) &&
        (!value('role') || d.role === value('role')) &&
        (!value('pillar') || d.pillars?.split(' ').includes(value('pillar'))) &&
        (!value('track') || d.tracks?.split(' ').includes(value('track')));
      p.hidden = !visible;
      if (visible) count++;
    });
    const sort = value('sort');
    const sorted = [...records].sort((a, b) =>
      sort === 'title'
        ? (a.querySelector('h3')?.textContent || '').localeCompare(
            b.querySelector('h3')?.textContent || '', document.documentElement.lang,
          )
        : sort === 'venue'
          ? (a.dataset.venue || '').localeCompare(b.dataset.venue || '')
          : Number(b.dataset.year) - Number(a.dataset.year),
    );
    sorted.forEach((p) => list.append(p));
    $('#publication-count', library!)!.textContent = `${count} ${count === 1 ? library!.dataset.singular : library!.dataset.plural}`;
    $('#no-results', library!)!.hidden = count !== 0;
    const params = new URLSearchParams();
    if (term) params.set('search', input.value);
    controls.forEach((c) => {
      if (c.value && c.name !== 'sort') params.set(c.name, c.value);
    });
    if (value('sort') !== 'year-desc') params.set('sort', value('sort'));
    updateQuery(params);
  }
  input.addEventListener('input', render);
  controls.forEach((c) => c.addEventListener('change', render));
  $('#clear-filters', library)?.addEventListener('click', () => {
    input.value = '';
    controls.forEach((c) => (c.selectedIndex = 0));
    render();
    input.focus();
  });
  render();
  function revealHash() {
    if (!location.hash) return;
    const record = records.find((r) => r.id === decodeURIComponent(location.hash.slice(1)));
    if (record) {
      input.value = '';
      controls.forEach((c) => (c.selectedIndex = 0));
      render();
      record.querySelector('details')?.setAttribute('open', '');
      requestAnimationFrame(() => record.scrollIntoView({ behavior: 'instant', block: 'start' }));
    }
  }
  revealHash();
  window.addEventListener('hashchange', revealHash);
}
$$<HTMLButtonElement>('.copy-reference').forEach((button) => {
  const label = button.textContent || '';
  button.addEventListener('click', async () => {
    const status = $('.copy-status', button.closest('.paper-details')!)!;
    try {
      await navigator.clipboard.writeText(button.dataset.reference || '');
      status.textContent = button.dataset.success ?? '';
      button.textContent = button.dataset.copied ?? '';
      setTimeout(() => (button.textContent = label), 2200);
    } catch {
      status.textContent = button.dataset.unavailable ?? '';
      let field = $<HTMLTextAreaElement>('textarea', button.closest('.paper-details')!);
      if (!field) {
        field = document.createElement('textarea');
        field.readOnly = true;
        field.setAttribute('aria-label', button.dataset.fallbackLabel ?? '');
        field.style.width = '100%';
        field.style.marginTop = '12px';
        button.closest('.paper-details')!.append(field);
      }
      field.value = button.dataset.reference || '';
      field.focus();
      field.select();
    }
  });
});

$$<HTMLElement>('[data-alignment]').forEach((module) => {
  let pillar = '',
    track = '';
  const pillarButtons = $$<HTMLButtonElement>('[data-pillar]', module),
    trackButtons = $$<HTMLButtonElement>('[data-track]', module);
  const render = () => {
    module.classList.toggle('is-selected', Boolean(pillar || track));
    pillarButtons.forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.pillar === pillar)),
    );
    trackButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.track === track)));
    $$<HTMLElement>('[data-cell-pillar]', module).forEach((c) => {
      const matches =
        (!pillar || c.dataset.cellPillar === pillar) && (!track || c.dataset.cellTrack === track);
      c.classList.toggle('highlighted', Boolean(pillar || track) && matches);
      c.classList.toggle('dimmed', Boolean(pillar || track) && !matches);
    });
    $$<HTMLElement>('[data-related-pillars]', module).forEach((a) => {
      a.hidden = !!(
        (pillar && !a.dataset.relatedPillars?.split(' ').includes(pillar)) ||
        (track && !a.dataset.relatedTracks?.split(' ').includes(track))
      );
    });
    const visible = $$<HTMLElement>('[data-related-pillars]', module).filter(
      (a) => !a.hidden,
    ).length;
    $('#alignment-status', module)!.textContent =
      pillar || track
        ? (module.dataset.selected ?? '').replace('{selection}', [pillar, track ? `${module.dataset.trackLabel} ${track}` : ''].filter(Boolean).join(' + ')).replace('{count}', String(visible))
        : (module.dataset.initial ?? '');
  };
  pillarButtons.forEach((b) =>
    b.addEventListener('click', () => {
      pillar = pillar === b.dataset.pillar ? '' : b.dataset.pillar || '';
      render();
    }),
  );
  trackButtons.forEach((b) =>
    b.addEventListener('click', () => {
      track = track === b.dataset.track ? '' : b.dataset.track || '';
      render();
    }),
  );
  $('[data-reset]', module)?.addEventListener('click', () => {
    pillar = '';
    track = '';
    render();
  });
});

const projectButtons = $$<HTMLButtonElement>('[data-project-filter]');
const categoryButtons = $$<HTMLButtonElement>('[data-category-filter]');
if (projectButtons.length) {
  const input = $<HTMLInputElement>('#project-search');
  const records = $$<HTMLElement>('[data-project]').map((element) => ({
    element, categories: JSON.parse(element.dataset.categories || '[]') as string[],
    pillars: element.dataset.pillars?.split(' ') ?? [], search: searchText(element.dataset.search ?? ''),
  }));
  const count = $<HTMLElement>('[data-project-count]');
  const empty = $<HTMLElement>('#no-projects');
  const params = new URLSearchParams(location.search);
  let pillar = projectButtons.find((b) => b.dataset.projectFilter === params.get('pillar'))?.dataset.projectFilter ?? '';
  let category = categoryButtons.find((b) => b.dataset.categoryFilter === params.get('category'))?.dataset.categoryFilter ?? '';
  if (input) input.value = params.get('search') ?? '';
  function filterProjects() {
    const term = searchText(input?.value ?? '');
    for (const button of projectButtons) button.setAttribute('aria-pressed', String(button.dataset.projectFilter === pillar));
    for (const button of categoryButtons) button.setAttribute('aria-pressed', String(button.dataset.categoryFilter === category));
    for (const { element, categories, pillars, search } of records) {
      element.hidden = Boolean((pillar && !pillars.includes(pillar)) || (category && !categories.includes(category)) || (term && !search.includes(term)));
    }
    const visible = records.filter(({ element }) => !element.hidden).length;
    if (count) count.textContent = `${visible} ${count.dataset.label}`;
    if (empty) empty.hidden = visible !== 0;
    const query = new URLSearchParams();
    if (pillar) query.set('pillar', pillar);
    if (category) query.set('category', category);
    if (term && input) query.set('search', input.value);
    updateQuery(query);
  }
  for (const button of projectButtons) button.addEventListener('click', () => { pillar = button.dataset.projectFilter ?? ''; filterProjects(); });
  for (const button of categoryButtons) button.addEventListener('click', () => { category = button.dataset.categoryFilter ?? ''; filterProjects(); });
  input?.addEventListener('input', filterProjects);
  filterProjects();
}
const criterion = $<HTMLSelectElement>('#decision-mode');
criterion?.addEventListener('change', () => {
  const result = $<HTMLElement>('[data-ranking-result]');
  if (result) result.textContent = (criterion.value === 'ranking' ? result.dataset.ranking : result.dataset.regret) ?? '';
});
$$<HTMLButtonElement>('[data-print]').forEach((b) =>
  b.addEventListener('click', () => window.print()),
);

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const animated = $$<HTMLElement>(
  '.evidence-visual,.pillar-diagram,.project-art,.architecture-diagram,.progression',
);
const visibility = new Map<Element, boolean>();
function updateMotion() {
  animated.forEach((el) => {
    const stopped = motion.matches || document.hidden || visibility.get(el) === false;
    el.classList.toggle('motion-off', stopped);
    $$<SVGSVGElement>('svg', el).forEach((svg) => {
      if (stopped) svg.pauseAnimations?.();
      else svg.unpauseAnimations?.();
    });
  });
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => visibility.set(e.target, e.isIntersecting));
      updateMotion();
    },
    { rootMargin: '60px' },
  );
  animated.forEach((el) => observer.observe(el));
}
document.addEventListener('visibilitychange', updateMotion);
motion.addEventListener('change', updateMotion);
updateMotion();
if ('IntersectionObserver' in window && !motion.matches) {
  const reveal = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          reveal.unobserve(e.target);
        }
      }),
    { rootMargin: '0px 0px 15px 0px', threshold: 0.02 },
  );
  $$<HTMLElement>('.section-heading,.publication,.project-feature').forEach((el) => {
    el.classList.add('reveal-ready');
    reveal.observe(el);
  });
}
const visual = $<HTMLElement>('[data-pointer-visual]');
if (visual && window.matchMedia('(pointer:fine)').matches) {
  visual.addEventListener('pointermove', (event) => {
    if (motion.matches) return;
    const rect = visual.getBoundingClientRect();
    visual.style.setProperty('--ry', `${((event.clientX - rect.left) / rect.width - 0.5) * 7}deg`);
    visual.style.setProperty('--rx', `${-((event.clientY - rect.top) / rect.height - 0.5) * 5}deg`);
  });
  visual.addEventListener('pointerleave', () => {
    visual.style.setProperty('--rx', '0deg');
    visual.style.setProperty('--ry', '0deg');
  });
}

// Local-only architecture and experiment controls; no external data requests.
$$<HTMLElement>('[data-explorer]').forEach((root) => {
  $$<HTMLButtonElement>('[data-flow]', root).forEach((button) =>
    button.addEventListener('click', () => {
      const flow = button.dataset.flow || 'rest';
      $$<HTMLButtonElement>('[data-flow]', root).forEach((b) =>
        b.setAttribute('aria-pressed', String(b === button)),
      );
      $$<HTMLElement>('[data-flows]', root).forEach((n) =>
        n.classList.toggle('is-active', n.dataset.flows?.split(' ').includes(flow)),
      );
      const copy = $<HTMLTemplateElement>(`[data-flow-copy="${flow}"]`, root);
      const description = $('[data-flow-description]', root);
      if (copy && description) description.textContent = copy.content.textContent;
      const path = $('[data-flow-path]', root);
      if (path) path.textContent = button.dataset.flowPathLabel ?? '';
    }),
  );
});
function panelGroup(buttonSelector: string, panelSelector: string, key: string, panelKey: string) {
  const buttons = $$<HTMLButtonElement>(buttonSelector);
  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      $$<HTMLElement>(panelSelector).forEach(
        (p) => (p.hidden = p.dataset[panelKey] !== button.dataset[key]),
      );
    }),
  );
}
panelGroup('[data-version]', '[data-version-panel]', 'version', 'versionPanel');
panelGroup('[data-experiment]', '[data-experiment-panel]', 'experiment', 'experimentPanel');
panelGroup('[data-lake-layer]', '[data-lake-panel]', 'lakeLayer', 'lakePanel');
$$<HTMLButtonElement>('[data-gallery-open]').forEach((b) =>
  b.addEventListener('click', () => {
    const dialog = document.getElementById(b.dataset.galleryOpen || '') as HTMLDialogElement | null;
    dialog?.showModal();
  }),
);
$$<HTMLButtonElement>('[data-gallery-close]').forEach((b) =>
  b.addEventListener('click', () => b.closest('dialog')?.close()),
);

panelGroup('[data-ml-stage]', '[data-ml-panel]', 'mlStage', 'mlPanel');

// Research library: image lightbox, lazy document viewer and gallery filters.
const lightbox = $<HTMLDialogElement>('dialog.lightbox');
if (lightbox) {
  // The image element exists only once opened, so the page never carries an image without a source.
  const image = document.createElement('img');
  const stage = $('.lightbox-stage', lightbox)!;
  const caption = $('.lightbox-caption', lightbox)!;
  const file = $<HTMLAnchorElement>('[data-lightbox-file]', lightbox)!;
  const zoom = $<HTMLButtonElement>('[data-lightbox-zoom]', lightbox)!;
  let group: HTMLAnchorElement[] = [];
  let index = 0;
  let opener: HTMLAnchorElement | undefined;
  const setZoom = (on: boolean) => {
    lightbox.classList.toggle('is-zoomed', on);
    zoom.setAttribute('aria-pressed', String(on));
    image.style.width = on ? `${group[index]?.dataset.width}px` : '';
  };
  const show = (next: number) => {
    index = (next + group.length) % group.length;
    const link = group[index]!;
    image.src = link.href;
    if (!image.isConnected) stage.append(image);
    image.alt = $<HTMLImageElement>('img', link)?.alt ?? '';
    caption.textContent = link.dataset.caption ?? '';
    file.href = link.href;
    setZoom(false);
    // Zoom is offered only when the file is larger than the space it is shown in.
    const offerZoom = () => (zoom.hidden = image.naturalWidth <= image.clientWidth + 1);
    zoom.hidden = false;
    image.onload = () => lightbox.open && offerZoom();
  };
  $$<HTMLAnchorElement>('a[data-lightbox]').forEach((link) =>
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      group = $$<HTMLAnchorElement>('a[data-lightbox]').filter((a) => a.getClientRects().length > 0);
      opener = link;
      $$<HTMLButtonElement>('[data-lightbox-previous],[data-lightbox-next]', lightbox).forEach((b) => (b.hidden = group.length < 2));
      show(group.indexOf(link));
      lightbox.showModal();
      if (image.complete && image.naturalWidth) zoom.hidden = image.naturalWidth <= image.clientWidth + 1;
    }),
  );
  $('[data-lightbox-previous]', lightbox)?.addEventListener('click', () => show(index - 1));
  $('[data-lightbox-next]', lightbox)?.addEventListener('click', () => show(index + 1));
  $('[data-lightbox-close]', lightbox)?.addEventListener('click', () => lightbox.close());
  zoom.addEventListener('click', () => setZoom(!lightbox.classList.contains('is-zoomed')));
  lightbox.addEventListener('keydown', (event) => {
    if (lightbox.classList.contains('is-zoomed') || group.length < 2) return;
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener('close', () => opener?.focus());
}

// The embedded reader is offered only where the browser has a built-in PDF viewer.
const inlinePdf = (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled === true;
$$<HTMLButtonElement>('[data-viewer]').forEach((button) => {
  if (!inlinePdf) return;
  button.hidden = false;
  const card = button.closest('.document-card')!;
  const frame = $<HTMLElement>('.document-frame', card)!;
  const viewer = $<HTMLIFrameElement>('iframe', frame)!;
  const fullscreen = $<HTMLButtonElement>('[data-fullscreen]', frame)!;
  button.addEventListener('click', () => {
    const open = frame.hidden;
    if (open && !viewer.src) viewer.src = button.dataset.viewer!;
    frame.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  });
  if (document.fullscreenEnabled) {
    fullscreen.hidden = false;
    fullscreen.addEventListener('click', () => void viewer.requestFullscreen());
  }
});

const galleryFilters = $<HTMLElement>('[data-gallery-filters]');
if (galleryFilters) {
  galleryFilters.hidden = false;
  const buttons = $$<HTMLButtonElement>('[data-category-filter]', galleryFilters);
  const apply = (category: string) => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.categoryFilter === category)));
    $$<HTMLElement>('.gallery-grid .evidence').forEach((f) => (f.hidden = Boolean(category) && f.dataset.category !== category));
  };
  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      const category = b.dataset.categoryFilter ?? '';
      apply(category);
      const params = new URLSearchParams(location.search);
      if (category) params.set('category', category);
      else params.delete('category');
      updateQuery(params);
    }),
  );
  const initial = new URLSearchParams(location.search).get('category') ?? '';
  if (buttons.some((b) => b.dataset.categoryFilter === initial)) apply(initial);
}
