interface Book {
  id: string;
  name: string;
  files: string[]; // absolute paths, kept in natural name order: file N = chapter N
  chapter: number; // index of the earmarked chapter
  time: number; // earmarked second inside that chapter
  speed?: number;
  repeat?: "off" | "all" | "one"; // off, repeat the whole playlist, or repeat the current track
  shuffle?: boolean;
  names?: Record<string, string>; // custom track names by file path (the file on disk is never renamed)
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
  download(url: string, bookId: string): Promise<string[]>; // yt-dlp: resolves to the mp3 files it made
  onDownloadStatus(cb: (text: string) => void): () => void;
  onDownloadProgress(cb: (percent: number) => void): () => void;
}
interface Window {
  api: EarmarkApi;
}
