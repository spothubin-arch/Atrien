import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const origin = 'https://atrein.com/';
const read = file => readFileSync(file, 'utf8');
const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const pages = new Map(urls.map(url => [url, read(url.slice(origin.length) + 'index.html')]));

test('sitemap pages agree with their search metadata', () => {
  assert(pages.has(origin));
  assert.equal(pages.size, urls.length);
  const titles = new Set();
  const descriptions = new Set();
  for (const [url, html] of pages) {
    assert(url.startsWith(origin));
    assert(html.includes('<link rel="canonical" href="' + url + '">'), url);
    assert(html.includes('<meta property="og:url" content="' + url + '">'), url);
    assert.equal(html.match(/<h1\b/g)?.length, 1, url);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const page = graph.find(entry => entry['@id'] === url + '#page');
    assert.equal(page.url, url);
    assert(page.name && page.description);
    assert(html.includes('<title>' + page.name.replaceAll('&','&amp;') + '</title>'), url);
    assert(html.includes('name="description" content="' + page.description.replaceAll('&','&amp;') + '"'), url);
    titles.add(page.name);
    descriptions.add(page.description);
  }
  assert.equal(titles.size, pages.size);
  assert.equal(descriptions.size, pages.size);
});

test('internal links, section targets and solutions are reachable from the homepage', () => {
  const reached = new Set([origin]);
  for (const url of reached) {
    for (const [, href] of pages.get(url).matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      const target = new URL(href, url);
      if (!target.href.startsWith(origin)) continue;
      const page = origin + target.pathname.slice(1);
      assert(pages.has(page), url + ' links to ' + href);
      if (target.hash) assert(pages.get(page).includes('id="' + target.hash.slice(1) + '"'), href);
      reached.add(page);
    }
  }
  assert.equal(reached.size, pages.size);
  assert.equal(pages.get(origin).match(/<details name="solution"/g)?.length, 6);
});
