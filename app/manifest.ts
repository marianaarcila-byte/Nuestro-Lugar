import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Nuestro Lugar',
    short_name: 'Nuestro Lugar',
    description: 'El espacio privado de Mariana y Felipe.',
    lang: 'es',
    start_url: '/',
    display: 'standalone',
    background_color: '#faf8f6',
    theme_color: '#5e81ac',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
