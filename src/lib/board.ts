// The rules for notes, reviews and work enquiries. The forms and the noticeboard service
// (netlify/) both use this file, so a message is checked the same way in both places.
import { z } from 'zod';

export const RETENTION_DAYS = 7;
export const PAPERS = ['butter', 'sage', 'rose', 'sky'] as const;
export type Paper = (typeof PAPERS)[number];
export const LIMITS = { name: 40, email: 254, note: 280, review: 600, subject: 120, organisation: 80, enquiry: 3000 };

/** What visitors can see. Contact emails are never part of these. */
export interface Note { id: string; name: string; message: string; colour: Paper; createdAt: string }
export interface Review { id: string; name: string; message: string; rating: number | null; createdAt: string }

export type Kind = 'notes' | 'reviews' | 'enquiries';

const HTML_TAG = /<\/?[a-z!][^>]*>/i;
const LINK = /https?:\/\/|\bwww\./i;
/** Removes control and invisible characters, but keeps the joiners that Malayalam and emoji need. */
const tidy = (value: string) => value.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[^\P{C}\n\u200C\u200D]/gu, '');
const hasInk = (value: string) => /[\p{L}\p{N}\p{P}\p{S}]/u.test(value);
const oneLine = (value: string) => tidy(value).replace(/\s+/g, ' ').trim();
const paragraphs = (value: string) => tidy(value).replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const text = (label: string, max: number, clean: (value: string) => string) => z
  .string({ required_error: `Please add ${label}.`, invalid_type_error: `Please add ${label}.` })
  .transform(clean)
  .refine(hasInk, `Please add ${label}.`)
  .refine(value => value.length <= max, `Please keep ${label} under ${max} characters.`);
/** Text that other visitors will see: plain words only. */
const publicText = (label: string, max: number, clean: (value: string) => string) => text(label, max, clean)
  .refine(value => !HTML_TAG.test(value), 'Please use plain text, without any code.')
  .refine(value => !LINK.test(value), 'Please leave out web links.');

const email = z.string({ required_error: 'Please add your email address.', invalid_type_error: 'Please add your email address.' })
  .transform(oneLine).pipe(z.string().max(LIMITS.email, 'That email address is too long.').email('Please check your email address.'));
const blank = (value: unknown) => (value === '' || value === null || (typeof value === 'string' && !hasInk(value)) ? undefined : value);
const optionalEmail = z.preprocess(blank, email.optional());

export const noteInput = z.object({
  name: publicText('your name', LIMITS.name, oneLine),
  message: publicText('a message', LIMITS.note, paragraphs),
  colour: z.enum(PAPERS, { message: 'Please choose a paper colour.' }).default('butter'),
  email: optionalEmail,
});
export const reviewInput = z.object({
  name: publicText('your name', LIMITS.name, oneLine),
  message: publicText('your review', LIMITS.review, paragraphs),
  rating: z.preprocess(blank, z.number({ message: 'Please choose one to five stars.' }).int('Please choose one to five stars.').min(1, 'Please choose one to five stars.').max(5, 'Please choose one to five stars.').optional()),
  email: optionalEmail,
});
/** Private, so links are welcome (a job advert, for example). */
export const enquiryInput = z.object({
  name: text('your name', LIMITS.name, oneLine),
  email,
  subject: text('a subject', LIMITS.subject, oneLine),
  message: text('a message', LIMITS.enquiry, paragraphs),
  organisation: z.preprocess(blank, text('your organisation', LIMITS.organisation, oneLine).optional()),
});
export const inputs = { notes: noteInput, reviews: reviewInput, enquiries: enquiryInput };

/** "Tue 1 Dec 2026, 1:30 pm", in the reader's own time zone unless another is given. */
export const formatWhen = (iso: string, timeZone?: string) => new Intl.DateTimeFormat('en-AU', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', ...(timeZone ? { timeZone } : {}),
}).format(new Date(iso));
