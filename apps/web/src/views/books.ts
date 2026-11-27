import type { HtmlBuilder } from 'foldkit/html'
import { cn } from '@/lib/utils'
import { BOOKS } from '../data/queries.ts'
import type { Message, Model } from '../app/state.ts'
import { chapterClass } from '../ui/theme.ts'
import type { Child } from '../ui/common.ts'

type H = HtmlBuilder<Message>

/** The four books as one line, in course order. Each station opens that book's line guide. */
export const booksPage = (model: Model, h: H): Child =>
  h.div(
    [h.Class('page')],
    [
      h.h1([h.Class('sr-only')], ['Irodori books']),
      h.div(
        [h.Class('guide')],
        [
          h.div(
            [h.Class('guide-top')],
            [
              h.div(
                [h.Class('guide-label')],
                [h.span([h.Lang('ja')], ['教科書']), h.span([], ['Books'])],
              ),
            ],
          ),
          h.section(
            [h.Class(cn('guide-line', chapterClass(1)))],
            [
              h.div(
                [h.Class('track'), h.Style({ '--n': String(BOOKS.length) })],
                BOOKS.map((book, at) => {
                  const done = model.progress.done.filter((k) => k.startsWith(`${book.id}/`)).length
                  return h.a(
                    [
                      h.Key(book.id),
                      h.Href(`/${book.id}`),
                      h.AriaLabel(`Irodori ${book.en}, ${book.level}, ${done} pages done`),
                      h.Class('station'),
                    ],
                    [
                      h.span(
                        [h.Class(cn('station-mark', done > 0 && 'is-current'))],
                        [String(at + 1).padStart(2, '0')],
                      ),
                      h.span(
                        [h.Class('station-text')],
                        [
                          h.span([h.Class('station-ja')], [h.span([h.Lang('ja')], [book.ja])]),
                          h.span([h.Class('station-en')], [`${book.en} · ${book.level}`]),
                          done > 0
                            ? h.span([h.Class('station-no')], [`${done} pages done`])
                            : h.empty,
                        ],
                      ),
                    ],
                  )
                }),
              ),
            ],
          ),
        ],
      ),
    ],
  )
