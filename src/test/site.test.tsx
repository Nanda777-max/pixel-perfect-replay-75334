import { existsSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import InWords from '@/components/mindscape/InWords';
import { parseAbout } from '@/content/parse';
import { site, siteMeta } from '@/content/site';
import { Route } from '@/routes/index';

describe('search and link previews', () => {
  it('keeps the description short enough for search results', () => {
    expect(site.description.length).toBeLessThanOrEqual(160); expect(site.description.length).toBeGreaterThan(70);
  });
  it('has a preview picture that exists, at a full address', () => {
    expect(site.shareImage.url.startsWith(site.url)).toBe(true);
    expect(existsSync('public/' + site.shareImage.url.slice(site.url.length))).toBe(true);
    expect(siteMeta).toContainEqual({ property: 'og:image', content: site.shareImage.url });
  });
  it('gives the home page one official address', async () => {
    const head = await Route.options.head?.({} as never);
    expect(head?.links).toContainEqual({ rel: 'canonical', href: site.url });
  });
});

describe('my world, in words', () => {
  it('reads the about text and leaves out what has not been supplied', () => {
    const about = parseAbout();
    expect(about.headline).toMatch(/^Data science student/); expect(about.lookingFor).toMatch(/internships/);
    expect(parseAbout('Headline: [PLACEHOLDER]\nBio: Hello')).toEqual({ bio: 'Hello' });
  });
  it('shows real content only, and opens the matching thing in the room', () => {
    const onSelect = vi.fn(); const { container } = render(<InWords onSelect={onSelect} />);
    const text = container.textContent ?? '';
    expect(text.split(/\s+/).length).toBeGreaterThan(200);
    expect(text).not.toMatch(/PLACEHOLDER|§|Do not|undefined/);
    screen.getByRole('button', { name: /open the laptop/i }).click(); expect(onSelect).toHaveBeenCalledWith('projects');
  });
});
