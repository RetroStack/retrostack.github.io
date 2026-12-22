/**
 * The Brotli decoder's lower entry point, which its package ships without
 * types and outside its export map (tsconfig.json and jest.config.js point
 * this name at the file). `fontBytes.ts` says why the plain `decompress` is
 * not used.
 */
declare module "brotli/dec/decode.js" {
  /** Where the decoder pulls its input from: up to `count` bytes into `target` at `at`, and how many it got. */
  export interface BrotliSource {
    read(target: Uint8Array, at: number, count: number): number;
  }

  /** Where the decoder puts its output. It assigns `buffer` a larger array when a block will not fit the one it has. */
  export interface BrotliSink {
    buffer: Uint8Array;
    write(chunk: Uint8Array, count: number): number;
  }

  /** Decodes one whole stream from `input` into `output`, throwing on a stream that is not Brotli. */
  export function BrotliDecompress(input: BrotliSource, output: BrotliSink): void;
}
