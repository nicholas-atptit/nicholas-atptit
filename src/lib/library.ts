import conferenceRecords from '../../data/conferences.json';
import awardRecords from '../../data/awards.json';
import artifactRecords from '../../data/artifacts.json';
import overviewRecords from '../../data/research_overviews.json';
import { publications } from './content';
import { assetUrl, type Locale } from './locale';

export type Bilingual = Record<Locale, string>;
export interface Conference {
  id: string;
  anchor: string;
  acronym: string;
  officialName: string;
  startDate: string;
  endDate: string | null;
  venue: Bilingual | null;
  city: Bilingual;
  officialUrl: string | null;
}
export interface Award {
  id: string;
  title: Bilingual;
  certificateWording: string;
  conferenceId: string;
  publicationId: string;
  date: string;
  location: Bilingual;
  recipients: string[];
  summary: Bilingual;
  ownerRole: Bilingual;
}
export interface ImageVariant {
  path: string;
  width: number;
  height: number;
}
export type GalleryCategory = 'awards' | 'certificates' | 'conference' | 'posters' | 'presentations';
export type ArtifactType = 'poster' | 'presentation' | 'certificate' | 'photograph' | 'manuscript';
export interface Artifact {
  id: string;
  type: ArtifactType;
  publicationId: string | null;
  conferenceId: string;
  awardId?: string;
  gallery?: GalleryCategory;
  role?: string;
  title: Bilingual;
  alt: Bilingual;
  caption: Bilingual;
  language?: string;
  path?: string;
  bytes?: number;
  pages?: number;
  image: ImageVariant[];
  sharing: { status: 'established' | 'confirmation_required' | 'restricted' | 'insufficient_evidence' };
}
export interface Overview {
  motivation: string;
  researchQuestions: string[];
  methodology: string[];
  dataScope: string[];
  findings: string[];
  limitations: string[];
}

export const conferences = conferenceRecords as Conference[];
export const awards = awardRecords as Award[];
/* Only files whose sharing eligibility is established exist in public/ and on the site. */
export const artifacts = (artifactRecords as unknown as Artifact[]).filter((a) => a.sharing.status === 'established');
const overviews = overviewRecords as unknown as Record<string, Record<Locale, Overview>>;

export type Paper = (typeof publications)[number];
export const publicPapers = publications.filter((paper) => paper.publicVisibility);
export const paperPath = (paper: Pick<Paper, 'slug'>) => `publications/${paper.slug}/`;
export const paperById = (id: string) => publicPapers.find((paper) => paper.id === id);
export const conferenceById = (id: string) => conferences.find((conference) => conference.id === id);
export const overviewFor = (id: string, locale: Locale) => overviews[id]?.[locale];
export const awardsForPaper = (id: string) => awards.filter((award) => award.publicationId === id);
/* A conference-level certificate also belongs on the pages of that conference's papers. */
export const artifactsForPaper = (id: string) => {
  const conferenceId = publications.find((paper) => paper.id === id)?.conferenceId;
  return artifacts.filter((artifact) =>
    !artifact.role?.startsWith('award-mobile') && artifact.role !== 'award-featured' &&
    (artifact.publicationId === id || (!artifact.publicationId && artifact.conferenceId === conferenceId)));
};
export const conferenceArtifacts = (id: string) => artifacts.filter((artifact) => artifact.conferenceId === id && !artifact.role?.startsWith('award-'));
export const artifactByRole = (role: string) => artifacts.find((artifact) => artifact.role === role);
export const documentTypes: ArtifactType[] = ['manuscript', 'poster', 'presentation', 'certificate'];
export const isDocument = (artifact: Artifact) => Boolean(artifact.path) && documentTypes.includes(artifact.type);

export const srcset = (variants: ImageVariant[]) => variants.map((v) => `${assetUrl(v.path)} ${v.width}w`).join(', ');
export const largest = (variants: ImageVariant[]) => variants.reduce((a, b) => (b.width > a.width ? b : a));

export function fileSize(bytes: number, locale: Locale) {
  const megabytes = bytes / 1_048_576;
  const value = megabytes >= 1 ? megabytes : bytes / 1024;
  const unit = megabytes >= 1 ? 'MB' : 'KB';
  return `${value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 })} ${unit}`;
}

export function dateRange(start: string, end: string | null, locale: Locale) {
  const format = new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: 'numeric',
    month: locale === 'vi' ? '2-digit' : 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const date = (value: string) => new Date(`${value}T00:00:00Z`);
  return end && end !== start ? format.formatRange(date(start), date(end)) : format.format(date(start));
}

/* Citations are generated only from registry fields; nothing is inferred. */
const isPublished = (paper: Paper) => paper.publicationStatus === 'published';

export function plainCitation(paper: Paper) {
  const conference = conferenceById(paper.conferenceId);
  const parts = [`${paper.authors.join(', ')} (${paper.year}). ${paper.title.replace(/[.]$/u, '')}.`];
  const venue = conference ? `${conference.officialName} (${conference.acronym})` : paper.venue;
  parts.push(isPublished(paper) ? `In ${venue}${paper.pageRange ? `, pp. ${paper.pageRange}` : ''}.` : `Accepted conference paper, ${venue}.`);
  if (paper.doi) parts.push(`https://doi.org/${paper.doi}`);
  return parts.join(' ');
}

const escapeTex = (value: string) => value.replace(/([&%#_$])/gu, '\\$1');

export function bibtex(paper: Paper) {
  const conference = conferenceById(paper.conferenceId);
  const venue = conference ? `${conference.officialName} (${conference.acronym})` : paper.venue;
  const family = (paper.bibtexAuthors ?? paper.authors).join(' and ');
  const surname = family.split(',')[0]!.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gu, 'd').replace(/Đ/gu, 'D');
  const key = `${surname.replace(/[^A-Za-z]/gu, '')}${paper.year}${conference?.anchor.replace(/[^a-z]/gu, '') ?? ''}`;
  const fields: [string, string | null | undefined][] = [
    ['author', family],
    ['title', `{${escapeTex(paper.title)}}`],
    ['year', String(paper.year)],
    ...(isPublished(paper)
      ? ([['booktitle', escapeTex(venue)], ['pages', (paper.pageRange as string | null)?.replace('-', '--')], ['doi', paper.doi], ['url', paper.officialUrl]] as [string, string | null | undefined][])
      : ([['note', escapeTex(`Accepted conference paper, ${venue}`)]] as [string, string][])),
  ];
  const body = fields.filter(([, value]) => value).map(([name, value]) => `  ${name} = {${value}}`).join(',\n');
  return `@${isPublished(paper) ? 'inproceedings' : 'unpublished'}{${key},\n${body}\n}\n`;
}
