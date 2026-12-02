import type { Quiz } from './types'

export const SAMPLE_QUIZ: Quiz = {
  id: 'sample-nepal',
  title: 'Nepal Warm-up',
  description: 'A short sample quiz to try Kahood. Edit it or make your own!',
  createdAt: 0,
  updatedAt: 0,
  questions: [
    { id: 's1', text: 'What is the capital of Nepal?', timeLimit: 20, answers: ['Pokhara', 'Kathmandu', 'Lalitpur', 'Bhaktapur'], correct: [1] },
    { id: 's2', text: 'How tall is Mount Everest (Sagarmatha), roughly?', timeLimit: 20, answers: ['6,848 m', '7,848 m', '8,848 m', '9,848 m'], correct: [2] },
    { id: 's3', text: 'Which two symbols appear on the flag of Nepal?', timeLimit: 20, answers: ['Sun and moon', 'Star and moon', 'Mountain and sun', 'Two stars'], correct: [0] },
    { id: 's4', text: 'Momo is a kind of dumpling.', timeLimit: 10, answers: ['True', 'False'], correct: [0] },
  ],
}
