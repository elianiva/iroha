import { Option } from 'effect'
import { expect, test } from 'vitest'
import { AppRoute, urlToAppRoute } from './route.ts'

const url = (pathname: string) => ({
  protocol: 'https:',
  host: 'example.test',
  port: Option.none(),
  pathname,
  search: Option.none(),
  hash: Option.none(),
})

test('lesson URLs parse into routes', () => {
  expect(urlToAppRoute(url('/'))._tag).toBe('Books')
  expect(urlToAppRoute(url('/starter'))).toMatchObject({ _tag: 'Home', book: 'starter' })
  expect(urlToAppRoute(url('/pre-intermediate/lesson/12'))).toMatchObject({
    _tag: 'Lesson',
    book: 'pre-intermediate',
    number: 12,
  })
  expect(urlToAppRoute(url('/elementary02/lesson/3/activity-2'))).toMatchObject({
    _tag: 'Section',
    book: 'elementary02',
    number: 3,
    section: 'activity-2',
  })
  expect(urlToAppRoute(url('/elementary01/lesson/banana'))._tag).toBe('NotFound')
})

test('a first segment that is not a book is not found', () => {
  expect(urlToAppRoute(url('/lesson/12'))._tag).toBe('NotFound')
  expect(urlToAppRoute(url('/elementary03'))._tag).toBe('NotFound')
})

test('routes are matchable', () => {
  expect(AppRoute.Books()._tag).toBe('Books')
})
