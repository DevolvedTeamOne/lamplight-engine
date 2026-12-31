declare module '*.woff2' { const s: string; export default s; }
declare module '*.png' { const s: string; export default s; }
declare module '*.webp' { const s: string; export default s; }
/** true in builds for working on a game, false in what `npm run export` makes. Code behind it is left out there */ declare const DEV: boolean;
