declare module '*.ttf?url' {
  const src: string;
  export default src;
}

declare module 'html2pdf.js';

interface ImportMetaEnv {
  readonly VITE_DATABASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
