import { useEffect, useState } from 'react';
import { chartPalette, type ChartPalette, type ChartTheme } from './palette';

function readTheme(): ChartTheme {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

/**
 * Chart colours follow the app theme. Watching the attribute (rather than
 * reading settings) means charts also track the OS-level switch when the theme
 * is set to "system".
 */
export function useChartPalette(): ChartPalette {
  const [theme, setTheme] = useState<ChartTheme>(readTheme);

  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  return chartPalette(theme);
}
