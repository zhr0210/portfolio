import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import './hero.css';
import './site.css';
import { applySiteConfig } from './config/site';
import App from './App.jsx';

applySiteConfig();
const root = document.getElementById('root');
if (!root) throw new Error('Portfolio root element is missing.');
createRoot(root).render(<App />);

if (import.meta.hot) {
  import.meta.hot.accept('./config/site', (config) => config?.applySiteConfig());
}
