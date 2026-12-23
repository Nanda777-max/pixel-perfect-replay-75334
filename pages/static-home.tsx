// Turns the home page into plain HTML while the GitHub Pages copy is being built (see
// plugins/static-home.ts), so there is something to read before any JavaScript runs.
import { renderToStaticMarkup } from 'react-dom/server';
import { Route } from '@/routes/index';

export function renderHome() {
  const Home = Route.options.component;
  if (!Home) throw new Error('The home route has no component.');
  return renderToStaticMarkup(<Home />);
}
