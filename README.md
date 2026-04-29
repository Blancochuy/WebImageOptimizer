# Local Image Optimizer

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vercel Ready](https://img.shields.io/badge/Vercel-ready-000000?logo=vercel)](https://vercel.com/)

Browser-based image optimization for batch converting and compressing JPEG, PNG, WebP, and AVIF files without uploading assets to a server.

## Screenshots

![Desktop view](./public/readme/local-image-optimizer-desktop.png)

![Interface detail](./public/readme/local-image-optimizer-detail.png)

## Why This Project Exists

Local Image Optimizer is built for developers, designers, and content teams who need smaller production-ready image assets without giving up privacy. Files are decoded, converted, compressed, and packaged directly in the browser.

This project also demonstrates a complete client-side workflow: drag and drop ingestion, ZIP handling, format conversion, compression presets, progress tracking, downloadable artifacts, and a polished responsive interface.

## Features

- Local processing with no server upload path.
- Batch image selection with ZIP archive support.
- Output support for JPEG, WebP, and AVIF.
- Smart optimization mode for automatic compression decisions.
- Manual presets for web, balanced, high quality, and lossless workflows.
- Downloadable optimized files and processing logs.
- Responsive interface built with accessible component primitives.

## Tech Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4
- Radix UI primitives
- JSZip and fflate
- Browser canvas and image APIs

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## Deployment

The project is ready for Vercel deployment. Use the default Next.js build settings:

- Build command: `npm run build`
- Output: Next.js default
- Install command: `npm install`
- Set `NEXT_PUBLIC_SITE_URL` in Vercel to your production URL so social image links resolve correctly.

## Resumen En Espanol

Local Image Optimizer es una herramienta web para comprimir y convertir imagenes en lote directamente en el navegador. Esta pensada para preparar assets web sin subir archivos a un servidor, con soporte para JPEG, PNG, WebP, AVIF y archivos ZIP.

## Portfolio Notes

This project is suitable as a portfolio piece because it shows practical product thinking, browser API usage, file processing, UI state management, and deployment-ready Next.js architecture.
