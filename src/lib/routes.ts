import { projects, publications } from './content';

export const staticRoutes = {
  '': 'index',
  'about/': 'about',
  'contact/': 'contact',
  'experience/': 'experience',
  'cv/': 'cv/index',
  'engineering/': 'engineering/index',
  'engineering/lineage/': 'engineering/lineage',
  'engineering/cv/': 'engineering/cv',
  'publications/': 'publications/index',
  'awards/': 'awards/index',
  'conferences/': 'conferences/index',
  'gallery/': 'gallery/index',
  'projects/': 'projects/index',
  'projects/vnfinlake/': 'projects/vnfinlake',
  'research/': 'research/index',
  'research/agenda/': 'research/agenda',
  'research/pillars/': 'research/pillars',
  'research/statement/': 'research/statement',
  'research/tracks/': 'research/tracks',
} as const;

export const projectRoutes = projects.filter((project) => project.publicVisibility && project.id !== 'vnfinlake');
export const paperRoutes = publications.filter((paper) => paper.publicVisibility);
export const publicRoutes = [
  ...Object.keys(staticRoutes),
  ...projectRoutes.map((project) => `projects/${project.slug}/`),
  ...paperRoutes.map((paper) => `publications/${paper.slug}/`),
];
