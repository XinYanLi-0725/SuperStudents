try {
  const preferred = localStorage.getItem('superstudents-theme');
  if (preferred === 'dark' || preferred === 'light') document.documentElement.dataset.theme = preferred;
} catch { /* The dashboard also works without web storage. */ }
