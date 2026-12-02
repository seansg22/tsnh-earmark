interface Book {
  id: string;
  name: string;
  files: string[]; // absolute paths, kept in natural name order: file N = chapter N
  chapter: number; // index of the earmarked chapter
  time: number; // earmarked second inside that chapter
  speed?: number;
  durations?: Record<string, number>; // seconds per file path, read once from the audio files
}
interface Library {
  books: Book[];
  last?: string; // id of the book that was open last
}
interface EarmarkApi {
  load(): Promise<Library>;
  save(lib: Library): Promise<void>;
  pick(): Promise<string[]>;
  onDrop(cb: (paths: string[]) => void): void;
}
interface Window {
  api: EarmarkApi;
}
