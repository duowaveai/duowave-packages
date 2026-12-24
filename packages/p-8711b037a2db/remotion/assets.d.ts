// Файлы, которые сборка Remotion отдаёт адресом (asset/resource): шрифты и картинки пакета.
declare module '*.woff2' {
  const src: string;
  export default src;
}
declare module '*.svg' {
  const src: string;
  export default src;
}
declare module '*.jpg' {
  const src: string;
  export default src;
}
declare module '*.webp' {
  const src: string;
  export default src;
}
declare module '*.figure' {
  const src: string;
  export default src;
}
declare module '*.moves' {
  const src: string;
  export default src;
}
// All the files of a folder at once, by the bundler (scenes/index.tsx).
declare const require: { context(folder: string, deep: boolean, names: RegExp): { keys(): string[]; (name: string): unknown } };
