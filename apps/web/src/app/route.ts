import { Schema, pipe } from 'effect'
import { Route } from 'foldkit'
import { defineRouteUnion, int, literal, slash, string } from 'foldkit/route'
import type { Url } from 'foldkit/url'
import { bookInfo } from '../data/queries.ts'

export const AppRoute = defineRouteUnion({
  Books: {},
  Home: { book: Schema.String },
  Lesson: { book: Schema.String, number: Schema.Finite },
  Section: { book: Schema.String, number: Schema.Finite, section: Schema.String },
  NotFound: { path: Schema.String },
})
export type AppRoute = typeof AppRoute.Type

export const booksRouter = pipe(Route.root, Route.mapTo(AppRoute.Books))
export const homeRouter = pipe(string('book'), Route.mapTo(AppRoute.Home))
export const lessonRouter = pipe(
  string('book'),
  slash(literal('lesson')),
  slash(int('number')),
  Route.mapTo(AppRoute.Lesson),
)
export const sectionRouter = pipe(
  string('book'),
  slash(literal('lesson')),
  slash(int('number')),
  slash(string('section')),
  Route.mapTo(AppRoute.Section),
)

const parser = Route.oneOf(sectionRouter, lessonRouter, homeRouter, booksRouter)
const parse = Route.parseUrlWithFallback(parser, AppRoute.NotFound)

/** A path whose first segment is not one of the books is not found. */
export const urlToAppRoute = (url: Url): AppRoute => {
  const route = parse(url)
  return 'book' in route && !bookInfo(route.book)
    ? AppRoute.NotFound({ path: url.pathname })
    : route
}

/** The book a page belongs to; the book list and the not-found page have none. */
export const bookOf = (route: AppRoute): string | undefined =>
  'book' in route ? route.book : undefined
