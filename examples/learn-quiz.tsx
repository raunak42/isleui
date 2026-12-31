'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { LearnQuiz, type QuizQuestion } from '../components/learn-quiz'

/* Sample content. The people and companies are made up. */
const forms = (why: Partial<Record<'es' | 'está' | 'son' | 'están', [string, string?]>>) =>
  (['es', 'está', 'son', 'están'] as const).map((text) => ({ text, why: why[text]?.[0], clue: why[text]?.[1] }))

const questions: QuizQuestion[] = [
  {
    id: 'cafe', before: 'Mi café ', after: ' frío.', meaning: 'My coffee is cold.', answer: 1, clue: 'frío',
    right: 'Cold is how the coffee is right now, and it will change. States like that take estar.',
    options: forms({
      es: ['Good instinct: es is how you say what something is. But cold is how it is right now, and it will change, so it takes estar.', 'frío'],
      son: ['Son is for more than one thing. There’s one coffee here, and it’s only cold for now, so estar.', 'Mi café'],
      están: ['Right verb, which is the hard part. Están is for more than one thing, and there’s only one coffee.', 'Mi café'],
    }),
  },
  {
    id: 'lucia', before: 'Lucía ', after: ' médica.', meaning: 'Lucía is a doctor.', answer: 0, clue: 'médica',
    right: 'Being a doctor is what she is, not how she feels today. Jobs take ser.',
    options: forms({
      está: ['Fair: she may well be at work right now. But a job is what someone is, not how they are today, so ser.', 'médica'],
      son: ['The right verb for a job. Son is for more than one person, and it’s only Lucía.', 'Lucía'],
      están: ['Están is estar for more than one. A job takes ser, and it’s one person.', 'médica'],
    }),
  },
  {
    id: 'fiesta', before: 'La fiesta ', after: ' en mi casa.', meaning: 'The party is at my place.', answer: 0, clue: 'La fiesta',
    right: 'Places usually take estar, but where an event happens takes ser: a party, a class, a concert.',
    options: forms({
      está: ['Almost everyone picks this, and for good reason: where things are takes estar. Events are the exception. Where a party happens takes ser.', 'La fiesta'],
      son: ['The right verb, because it’s an event. Son is for more than one, and there’s one party.', 'La fiesta'],
      están: ['Están would be for more than one thing in a place. One party, and events take ser.', 'La fiesta'],
    }),
  },
]

export const Demo = () => <LearnQuiz topic="Spanish · Ser and estar" questions={questions} />
