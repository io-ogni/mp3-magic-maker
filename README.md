# M4A to MP3 Converter

Convert M4A audio files to MP3, entirely in your browser.

- **Private by design** — conversion runs locally using FFmpeg compiled to WebAssembly. Your audio is never uploaded to a server.
- **Free** — no account. Files up to 100 MB.
- FFmpeg core is bundled with the app (not fetched from a CDN), so it works offline.

## Development

Requires Node.js (or Bun).

```sh
npm install
npm run dev      # http://localhost:8080
npm run build    # outputs static site to dist/
npm run preview  # serve the production build locally
```

## Deployment

Static single-page app hosted on **GitHub Pages**, auto-deployed on every push to `main` via `.github/workflows/deploy-pages.yml` (`vite build` → `dist/`, with `index.html` copied to `404.html` for SPA routing).

The custom domain is set in `public/CNAME`. DNS lives at **Strato**: the subdomain is a `CNAME` record pointing to `io-ogni.github.io`, with "Enforce HTTPS" enabled in the repo's Pages settings.

> Note: this app uses the **single-threaded** FFmpeg core, so it does not require cross-origin isolation (COOP/COEP) headers — which GitHub Pages cannot send anyway. GitHub Pages serves `.wasm` with the correct MIME type. Verify audio conversion works after the first deploy.

## Tech stack

Vite · React · TypeScript · Tailwind CSS · shadcn/ui · ffmpeg.wasm

## Credits

Initially scaffolded with [Lovable](https://lovable.dev), then cleaned up, de-branded, and self-hosted.

## License

See [LICENSE](./LICENSE).

© Ioana Ognibeni. All rights reserved.
