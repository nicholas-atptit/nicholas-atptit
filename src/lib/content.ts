import profile from '../../data/profile.json';
import identity from '../../data/research_identity.json';
import education from '../../data/education.json';
import experience from '../../data/experience.json';
import affiliations from '../../data/affiliations.json';
import publications from '../../data/publications.json';
import publicationTitles from '../../data/locales/vi/publication-titles.json';
import projectRecords from '../../data/projects.json';
import pillars from '../../data/research_pillars.json';
import tracks from '../../data/research_tracks.json';
import alignment from '../../data/research_alignment.json';
import agenda from '../../data/research_agenda.json';
import progression from '../../data/research_progression.json';
import principles from '../../data/research_principles.json';
import skills from '../../data/skills.json';
import certifications from '../../data/certifications.json';
import links from '../../data/links.json';
import vnfinlake from '../../data/projects/vnfinlake.json';
import engineering from '../../data/engineering.json';
import type { Locale } from './locale';
import { localized, translation } from './translate';
export interface ResearchProject {
  id: string;
  slug: string;
  title: string;
  category: string;
  status: string;
  summary: string;
  problem: string;
  motivation: string;
  question: string;
  scope: string[];
  architecture: string[];
  methodology: string[];
  evaluation: string[];
  findings: string[];
  limitations: string[];
  reproducibility: string;
  availability: string;
  pillars: string[];
  tracks: string[];
  relatedPublications: string[];
  publicVisibility: boolean;
  year?: number;
  role?: string;
  classifications?: string[];
  technologies?: string[];
  flagship?: boolean;
  institution?: string;
  faculty?: string;
  course?: string;
  courseCode?: string;
  supervisor?: string;
  contribution?: string;
  projectCode?: string;
  repositoryUrl?: string;
  applicationUrl?: string;
  applicationAvailable?: boolean;
  version?: string;
  cvBullets?: string[];
  projectLineageId?: string;
  canonicalRepository?: string | null;
  relatedRepositories?: { url: string; relationship: string }[];
  repositoryRelationship?: string;
  collaborativeAttribution?: string[];
  implementationStatus?: string;
  evidenceSnapshotDate?: string;
  quantitativeClaims?: { label: string; value: number; definition: string }[];
  artifactAvailability?: string;
  technicalReportUrl?: string | null;
  reproducibilityUrl?: string | null;
  licenseDistribution?: string;
  engineeringCapabilities?: { capabilityId: string; classification: string }[];
  scientificLimitations?: string[];
  resourceLinks?: { label: string; url: string }[];
  cvGroup?: string | null;
  diagram?: { title: string; nodes: string[]; caption: string; layout?: string };
  implementationLayers?: { label: string; items: string[] }[];
  researchLineageNote?: string;
  releaseBoundary?: string;
}
const projects: ResearchProject[] = projectRecords;
export {
  profile,
  identity,
  education,
  experience,
  affiliations,
  publications,
  projects,
  pillars,
  tracks,
  alignment,
  agenda,
  progression,
  principles,
  skills,
  certifications,
  links,
  vnfinlake,
  engineering,
};
export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const url = (path = '') => `${base}/${path.replace(/^\//, '')}`;
export const accepted = publications.filter(
  (p) => p.publicVisibility && p.acceptanceStatus === 'accepted',
);
export const metrics = {
  accepted: accepted.length,
  firstAuthor: accepted.filter((p) => p.ownerAuthorPosition === 1).length,
};
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
/** Render an ISO YYYY-MM value as "Month YYYY" for public display. */
export function monthYear(value: string | null | undefined, locale: Locale = 'en'): string {
  if (!value) return '';
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (!match) return translation(locale)(value);
  return locale === 'vi' ? `tháng ${Number(match[2])}/${match[1]}` : `${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}
export function academicDate(value: string, locale: Locale = 'en'): string {
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    month: locale === 'vi' ? '2-digit' : 'long',
    day: locale === 'vi' ? '2-digit' : 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`));
}
export function presentationLabel(p: (typeof publications)[number], locale: Locale = 'en'): string {
  const t = translation(locale);
  if (p.presentationStatus === 'presented') {
    const parts = [t('Presented')];
    if (p.presentationSchedule) parts.push(t(p.presentationSchedule));
    if (p.presentationLocation) parts.push(t(p.presentationLocation));
    if (p.proceedingsStatus === 'tentative') parts.push(t('Included in Tentative Proceedings'));
    return parts.join(' · ');
  }
  if (p.presentationStatus === 'scheduled')
    return `${t('Presentation scheduled')}${p.presentationDate ? ` · ${academicDate(p.presentationDate, locale)}` : p.presentationSchedule ? ` · ${t(p.presentationSchedule)}` : ''}`;
  return '';
}

const canonical = { profile, identity, education, experience, affiliations, publications, projects, pillars,
  tracks, alignment, agenda, progression, principles, skills, certifications, links, vnfinlake, engineering };
const viPublicationTitles: Readonly<Record<string, string>> = publicationTitles;
export function publicationDisplayTitle(record: (typeof publications)[number], locale: Locale) {
  return locale === 'vi' ? viPublicationTitles[record.id] : undefined;
}

const localizedCanonical = Object.fromEntries(Object.entries(canonical).map(([name, records]) => [
  name, localized('vi', records),
])) as typeof canonical;
// Bibliographic titles remain authoritative regardless of a displayed translation.
for (const [index, record] of localizedCanonical.publications.entries()) {
  record.title = publications[index].title;
}
export const contentFor = (locale: Locale) => locale === 'vi' ? localizedCanonical : canonical;
export function incompleteReference(p: (typeof publications)[number]) {
  return `${p.title}. ${p.authors.join(', ')}. ${p.venue}, ${p.year}. ${p.contributionRole}. Accepted conference record.`;
}
