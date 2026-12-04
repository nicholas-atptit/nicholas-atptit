export {};
const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) =>
  root.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(s),
];

const themeButton = $<HTMLButtonElement>('#theme-toggle');
function syncTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeButton?.setAttribute('aria-pressed', String(dark));
  themeButton?.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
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
  menu?.setAttribute('aria-label', 'Open navigation');
}
menu?.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  nav?.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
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
window.matchMedia('(min-width:851px)').addEventListener('change', (e) => {
  if (e.matches) closeMenu();
});

const library = $('[data-library]');
if (library) {
  const input = $<HTMLInputElement>('input[type=search]', library)!;
  const controls = $$<HTMLSelectElement>('select', library);
  const records = $$<HTMLElement>('[data-publication]', library);
  const list = $('.publications-list', library)!;
  const query = new URLSearchParams(location.search);
  controls.forEach((c) => {
    const value = query.get(c.name);
    if (value && [...c.options].some((o) => o.value === value)) c.value = value;
  });
  input.value = query.get('search') || '';
  function render() {
    const value = (name: string) => controls.find((x) => x.name === name)?.value || '';
    const term = input.value.trim().toLowerCase();
    let count = 0;
    records.forEach((p) => {
      const d = p.dataset;
      const visible =
        (!term || d.search?.includes(term)) &&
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
            b.querySelector('h3')?.textContent || '',
          )
        : sort === 'venue'
          ? (a.dataset.venue || '').localeCompare(b.dataset.venue || '')
          : Number(b.dataset.year) - Number(a.dataset.year),
    );
    sorted.forEach((p) => list.append(p));
    $('#publication-count', library!)!.textContent =
      `${count} research record${count === 1 ? '' : 's'}`;
    $('#no-results', library!)!.hidden = count !== 0;
    const params = new URLSearchParams();
    if (term) params.set('search', input.value);
    controls.forEach((c) => {
      if (c.value && c.name !== 'sort') params.set(c.name, c.value);
    });
    if (value('sort') !== 'year-desc') params.set('sort', value('sort'));
    history.replaceState(
      null,
      '',
      `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`,
    );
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
$$<HTMLButtonElement>('.copy-reference').forEach((button) =>
  button.addEventListener('click', async () => {
    const status = $('.copy-status', button.closest('.paper-details')!)!;
    try {
      await navigator.clipboard.writeText(button.dataset.reference || '');
      status.textContent = 'Reference copied.';
      button.textContent = 'Copied ✓';
      setTimeout(() => (button.textContent = 'Copy incomplete reference'), 2200);
    } catch {
      status.textContent = 'Clipboard unavailable. Select and copy the reference below.';
      let field = $<HTMLTextAreaElement>('textarea', button.closest('.paper-details')!);
      if (!field) {
        field = document.createElement('textarea');
        field.readOnly = true;
        field.setAttribute('aria-label', 'Incomplete reference to copy');
        field.style.width = '100%';
        field.style.marginTop = '12px';
        button.closest('.paper-details')!.append(field);
      }
      field.value = button.dataset.reference || '';
      field.focus();
      field.select();
    }
  }),
);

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
        ? `${[pillar, track ? `Track ${track}` : ''].filter(Boolean).join(' + ')} selected · ${visible} related research records and projects. Relationships are qualitative.`
        : 'Select a pillar or track to trace its research connections.';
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
let selectedPillar = '';
let selectedCategory = '';
const categoryButtons = $$<HTMLButtonElement>('[data-category-filter]');
function filterProjects(pillar: string) {
  selectedPillar = pillar;
  projectButtons.forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.projectFilter === pillar)),
  );
  $$<HTMLElement>('[data-project]').forEach((p) => {
    const categories: string[] = JSON.parse(p.dataset.categories || '[]');
    p.hidden = Boolean(
      (selectedPillar && !p.dataset.pillars?.split(' ').includes(selectedPillar)) ||
      (selectedCategory && !categories.includes(selectedCategory)),
    );
  });
  const count = $('[data-project-count]');
  if (count)
    count.textContent = `${$$<HTMLElement>('[data-project]').filter((p) => !p.hidden).length} projects shown`;
}
categoryButtons.forEach((b) =>
  b.addEventListener('click', () => {
    selectedCategory = b.dataset.categoryFilter || '';
    categoryButtons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    filterProjects(selectedPillar);
  }),
);
projectButtons.forEach((b) =>
  b.addEventListener('click', () => filterProjects(b.dataset.projectFilter || '')),
);
if (projectButtons.length) {
  const p = new URLSearchParams(location.search).get('pillar') || '';
  if (projectButtons.some((b) => b.dataset.projectFilter === p)) filterProjects(p);
}
const criterion = $<HTMLSelectElement>('#decision-mode');
criterion?.addEventListener('change', () => {
  const result = $('[data-ranking-result]')!;
  result.textContent =
    criterion.value === 'ranking'
      ? 'Method α: 0/3 ordered pairs. Method β: 2/3 ordered pairs.'
      : 'Method α: top-choice regret = 2 utility units. Method β: top-choice regret = 0 utility units.';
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
  const paths: Record<string, string> = {
    rest: 'DNSE REST → EC2 in Hanoi → SHA-256 verification → S3 in Singapore',
    stream: 'DNSE WebSocket → Fargate → validation → queue → S3; latest state → DynamoDB',
    lake: 'Raw → curated → validated datasets → features → models → forecasts → reports',
    ml: 'EventBridge → Step Functions → Lambda / ECR → runtime verification → immutable release',
    api: 'Browser ↔ CloudFront ↔ API Gateway ↔ Lambda ↔ approved S3 / DynamoDB outputs',
    security: 'IAM + Secrets Manager + Cognito → separate public and private boundaries',
    recovery:
      'S3 previous version → restore copy → SHA-256 verification; previous-release pointer retained',
  };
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
      if (path) path.textContent = paths[flow];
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
