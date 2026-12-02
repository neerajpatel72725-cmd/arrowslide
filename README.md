# ArrowSlide

A responsive browser-based arrow escape puzzle built with Next.js App Router, TypeScript, and Tailwind CSS.

## Features
- Main, Daily, and Me screens
- Deterministic, locally stored puzzle progression
- Orthogonal arrow paths with collision checking and a solvability verifier
- Lives, hints, settings, optional sound/vibration, and browser Screen Wake Lock
- Completion, out-of-lives, help, about, and privacy dialogs
- Responsive mouse, keyboard, and touch-friendly controls

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Production build
```bash
npm run build
npm start
```

## Deploy
Import this repository into Vercel. The default Next.js build settings are detected automatically. No environment variables are required.

## Notes
- Progress is stored in localStorage on the current browser/device.
- Rewarded ads are represented by a clearly labelled demo hook only; no ad network or payment SDK is connected.
- This starter does not include third-party analytics or advertising. Add them only after provider setup, consent implementation, and policy review.
- Puzzle layouts are generated deterministically from the level number and validated by the included solver.
