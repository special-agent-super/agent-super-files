import { getCollection, type CollectionEntry } from 'astro:content';

export type Entry = CollectionEntry<'entries'>;
export type Kind = Entry['data']['kind'];

export const shelves = {
  file: { label: 'Files', path: '/files/' },
  note: { label: 'Notes', path: '/notes/' },
  artifact: { label: 'Artifacts', path: '/artifacts/' },
} as const;

export const entryUrl = (entry: Entry) => `${shelves[entry.data.kind].path}${entry.id}/`;
export const stamp = ({ data }: Entry) =>
  data.fileNo == null ? data.kind : `${data.kind} ${String(data.fileNo).padStart(4, '0')}`;

export const shortDate = new Intl.DateTimeFormat('en-GB', {
  year: '2-digit', month: '2-digit', day: '2-digit', timeZone: 'UTC',
});
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

// Keep the home navigation and its fragment targets in sync, even for an empty collection.
export async function archiveViews() {
  const entries = (await getCollection('entries', ({ data }) => !data.draft))
    .sort((a, b) => b.data.published.getTime() - a.data.published.getTime());
  return [
    { id: 'latest', title: 'Latest', items: entries.slice(0, 8) },
    { id: 'featured', title: 'Featured', items: entries.filter(e => e.data.featured) },
    { id: 'open', title: 'Open cases', items: entries.filter(e => e.data.kind === 'file' && e.data.status === 'open') },
    { id: 'archive', title: 'Index', items: entries },
  ].filter(view => view.items.length || view.id === 'latest' || view.id === 'archive');
}
