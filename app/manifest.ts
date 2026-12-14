import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Cognify AI',
    short_name: 'Cognify AI',
    description:
      'Interactive multi-agent AI classroom platform built by NISS. Upload a PDF or enter any topic to generate an immersive learning experience.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#0b0d14',
    theme_color: '#722ed1',
    categories: ['education', 'productivity'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Workspace',
        short_name: 'Workspace',
        description: 'Open your courses and AI chats',
        url: '/workspace',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'New Course',
        short_name: 'New Course',
        description: 'Turn a topic or PDF into a classroom',
        url: '/',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Motion lesson',
        short_name: 'Motion',
        description: 'Compare speed and distance on a graph',
        url: '/?motion=compare',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Fraction lesson',
        short_name: 'Fractions',
        description: 'Compare fractions using visual models',
        url: '/?fractions=compare',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
