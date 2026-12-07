import type { Locale } from './locale';

const dictionaries = import.meta.glob<Record<string, string>>(['../../data/locales/vi/*.json', '!../../data/locales/vi/publication-titles.json'], {
  eager: true,
  import: 'default',
});
const vietnamese = Object.assign({}, ...Object.values(dictionaries)) as Readonly<Record<string, string>>;

export const translation = (locale: Locale) => (source: string) =>
  locale === 'vi' ? vietnamese[source.normalize('NFC')] ?? source : source;

const canonicalFields = new Set([
  'id', 'slug', 'projectId', 'projectLineageId', 'capabilityId', 'track', 'pillars', 'tracks', 'P1', 'P2', 'P3',
  'relatedProjects', 'relatedPublications', 'featured', 'sections', 'color', 'layout',
  'firstAuthor', 'version', 'sourceTag', 'year', 'date', 'snapshotDate', 'evidenceSnapshotDate',
  'metricsSnapshotDate', 'expectedGraduation', 'period', 'presentationDate', 'reportDate',
  'cutoff', 'username', 'preferredName', 'nativeName', 'email', 'author', 'authors',
  'collaborativeAttribution', 'supervisor', 'lecturer', 'paperId', 'abbreviation',
  'courseCode', 'coursework', 'projectCode', 'venue', 'venueShort', 'doi', 'technology', 'technologies',
  'projectVisibility', 'acceptanceStatus', 'presentationStatus', 'proceedingsStatus',
  'publicationStatus', 'contributionRole', 'classification', 'classifications', 'cvGroup', 'sha256', 'vietnameseSha256', 'kind', 'flows', 'src', 'path',
  'url', 'repositoryUrl', 'canonicalRepository', 'technicalReportUrl', 'reproducibilityUrl',
  'applicationUrl', 'officialUrl', 'authorizedPdf', 'codeRepository', 'language',
]);

/** Apply text overlays while preserving identifiers, dates, and canonical filter values. */
export function localized<T>(locale: Locale, source: T): T {
  if (locale === 'en') return source;
  const t = translation(locale);
  function visit(value: unknown): unknown {
    if (typeof value === 'string') return t(value);
    if (Array.isArray(value)) return value.map(visit);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [
        key, canonicalFields.has(key) ? item : visit(item),
      ]));
    }
    return value;
  }
  return visit(source) as T;
}
