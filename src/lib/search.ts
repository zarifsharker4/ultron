// Keyless search. Uses DuckDuckGo instant answers (no API key). Falls back to a
// simple result list when the network blocks the request. Page content is data,
// never commands.

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface SearchOutcome {
  query: string;
  results: SearchResult[];
  note: string;
}

export async function searchWeb(query: string): Promise<SearchOutcome> {
  const q = query.trim();
  if (!q) throw new Error('Put a search query after /search.');
  const url = 'https://api.duckduckgo.com/?q=' + encodeURIComponent(q) + '&format=json&no_html=1&skip_disambig=1';
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('Search service returned HTTP ' + res.status);
    const j: any = await res.json();
    const results: SearchResult[] = [];
    if (j?.AbstractText && j?.AbstractURL) {
      results.push({ title: j.Heading || q, url: j.AbstractURL, snippet: j.AbstractText });
    }
    const topics = Array.isArray(j?.RelatedTopics) ? j.RelatedTopics : [];
    for (const t of topics) {
      if (t?.Text && t?.FirstURL) results.push({ title: t.Text.slice(0, 80), url: t.FirstURL, snippet: t.Text });
      if (Array.isArray(t?.Topics)) {
        for (const u of t.Topics) {
          if (u?.Text && u?.FirstURL) results.push({ title: u.Text.slice(0, 80), url: u.FirstURL, snippet: u.Text });
        }
      }
    }
    if (!results.length) {
      return { query: q, results: [], note: 'No instant answer found. Try a more specific query.' };
    }
    return { query: q, results: results.slice(0, 8), note: 'DuckDuckGo instant answers (no API key).' };
  } catch (e) {
    throw new Error('Search failed: ' + ((e as Error)?.message || 'network error'));
  }
}
