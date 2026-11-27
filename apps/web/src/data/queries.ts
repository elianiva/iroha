import { Effect, Schema } from 'effect'
import { Query } from 'foldkit/experimental'
import type { BookIndex, Lesson } from './types.ts'

/** Where the JSON, audio and pictures are served: R2 behind `/data/*` (see `src/worker.ts`). */
export const DATA = '/data'

/** The books `irodori lesson --book` parses, in course order. */
export const BOOKS = [
  { id: 'starter', ja: 'いろどり 入門', en: 'Starter', level: 'A1' },
  { id: 'elementary01', ja: 'いろどり 初級1', en: 'Elementary 1', level: 'A2' },
  { id: 'elementary02', ja: 'いろどり 初級2', en: 'Elementary 2', level: 'A2' },
  { id: 'pre-intermediate', ja: 'いろどり 初中級', en: 'Pre-intermediate', level: 'A2–B1' },
] as const
export type BookInfo = (typeof BOOKS)[number]
export const bookInfo = (id: string): BookInfo | undefined => BOOKS.find((b) => b.id === id)

const lessonFolder = (n: number): string => `L${String(n).padStart(2, '0')}`
export const lessonUrl = (book: string, n: number, path: string): string =>
  `${DATA}/${book}/${lessonFolder(n)}/${path.split('/').map(encodeURIComponent).join('/')}`

const getJson = (url: string) =>
  Effect.tryPromise({
    try: async () => {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
      return (await response.json()) as unknown
    },
    catch: (error) => (error instanceof Error ? error.message : String(error)),
  })

/** The data is written by our own tool, so a shallow check is enough at the boundary. */
const object = <A extends object>() =>
  Schema.declare<A>((value): value is A => typeof value === 'object' && value !== null)

export const indexQuery = Query.define({
  name: 'BookIndex',
  data: object<BookIndex>(),
  error: Schema.String,
  args: { book: Schema.String },
  execute: ({ book }) =>
    getJson(`${DATA}/${book}/index.json`).pipe(Effect.map((json) => json as BookIndex)),
})

export const lessonQuery = Query.define({
  name: 'Lesson',
  data: object<Lesson>(),
  error: Schema.String,
  args: { book: Schema.String, number: Schema.Finite },
  execute: ({ book, number }) =>
    getJson(lessonUrl(book, number, 'lesson.json')).pipe(
      // The book is not in lesson.json; views need it for links and file URLs.
      Effect.map((json) => ({ ...(json as Omit<Lesson, 'book'>), book })),
    ),
})
