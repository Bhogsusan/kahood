import { BOLLYWOOD_SCENES_QUIZ, scenesOver } from './bollywoodScenesQuiz'
import { CHRISTMAS_QUIZ } from './christmasQuiz'
import { CHRISTMAS_QUIZ_2 } from './christmasQuiz2'
import type { Question, Quiz } from './types'

/** Two medium hints about someone from Nepali or Indian movies. a = which answer is right (0–3) */
const who = (n: number, a: number, answers: string[], hints: string): Question => ({
  id: `who${n}`,
  text: `Who am I? “${hints}”`,
  imageUrl: 'quiz/mix/who-am-i.svg',
  timeLimit: 20,
  answers,
  correct: [a],
})

const WHO = [
  who(1, 3, ['Kamal Haasan', 'Chiranjeevi', 'Allu Arjun', 'Rajinikanth'],
    'I flip my sunglasses on, and physics resigns. I was a bus conductor before I became a superstar.'),
  who(2, 3, ['Mala Sinha', 'Preity Zinta', 'Karishma Manandhar', 'Manisha Koirala'],
    'My grandfather was Prime Minister of Nepal. I chose Bollywood instead, and SRK chased me across India in Dil Se.'),
  who(3, 2, ['Mogambo', 'Shakaal', 'Gabbar Singh', 'Kancha Cheena'],
    'Mothers 50 kos away use my name to put their children to sleep. I really wanted the Thakur’s hands.'),
  // Names Loot and Kabaddi, so it has to come after those two emoji puzzles.
  who(4, 2, ['Saugat Malla', 'Bipin Karki', 'Dayahang Rai', 'Khagendra Lamichhane'],
    'I helped rob a bank in Loot. Then, in Kabaddi, I just would not stop trying to marry my cousin Maiya.'),
  who(5, 0, ['Udit Narayan', 'Kumar Sanu', 'Sonu Nigam', 'Narayan Gopal'],
    'Bollywood knows me for singing Papa Kehte Hain. Nepal also saw me act, in the classic Kusume Rumal.'),
  who(6, 2, ['Bhuwan KC', 'Nikhil Upreti', 'Rajesh Hamal', 'Dayahang Rai'],
    'Nepal has its own ‘Chuck Norris facts’, and they are all about me. My Nepali is so pure the dictionary takes notes from me.'),
  who(7, 3, ['Amrish Puri', 'Gulshan Grover', 'Shakti Kapoor', 'Danny Denzongpa'],
    'I was the scary Kancha Cheena in the first Agneepath. I also wrote the Nepali film Saino, and starred in it.'),
]

/** A Nepali movie as emojis, drawn in public/quiz/nepali. a = which answer is right (0–3) */
const nepali = (picture: string, a: number, answers: string[]): Question => ({
  id: `np-${picture}`,
  text: 'Guess the Nepali movie from the emojis',
  imageUrl: `quiz/nepali/emoji-${picture}.svg`,
  timeLimit: 20,
  answers,
  correct: [a],
})

const NEPALI = [
  nepali('chhakka-panja', 0, ['Chhakka Panja', 'Woda Number 6', 'How Funny', 'Dui Rupaiyan']),
  nepali('prem-geet', 3, ['Samjhana', 'Kusume Rumal', 'Mero Euta Saathi Chha', 'Prem Geet']),
  nepali('loot', 2, ['Chhadke', 'Kohinoor', 'Loot', 'Lappan Chhappan']),
  nepali('boksi-ko-ghar', 0, ['Boksi Ko Ghar', 'Maitighar', 'Hostel Returns', 'Kalo Pothi']),
  nepali('kabaddi', 3, ['Captain', 'Damaru Ko Dandibiyo', 'Gopi', 'Kabaddi']),
  nepali('selfie-king', 1, ['Bir Bikram', 'Selfie King', 'Hostel Returns', 'Gopi']),
  nepali('pashupati-prasad', 3, ['Kagbeni', 'Jaari', 'Saino', 'Pashupati Prasad']),
  nepali('jatra', 0, ['Jatra', 'Loot', 'Dui Rupaiyan', 'Woda Number 6']),
  nepali('darpan-chhaya', 1, ['Saino', 'Darpan Chhaya', 'Kusume Rumal', 'Samjhana']),
  nepali('purna-bahadur', 0, ['Purna Bahadur Ko Sarangi', 'Lahure', 'Gopi', 'Hostel']),
]

// Only the Bollywood emoji puzzles: the Hollywood movies and Christmas songs stay in the Christmas quizzes.
const BOLLYWOOD = [...CHRISTMAS_QUIZ.questions, ...CHRISTMAS_QUIZ_2.questions].filter(
  (x) => x.imageUrl?.includes('/emoji-') && x.text.includes('Bollywood'),
)
const SCENES = scenesOver() ? [] : BOLLYWOOD_SCENES_QUIZ.questions

/** Spreads each list evenly over the whole quiz, so the same kind of question doesn't come in a row */
const mix = (...lists: Question[][]) =>
  lists
    .flatMap((list) => list.map((question, i) => ({ question, place: (i + 0.5) / list.length })))
    .sort((a, b) => a.place - b.place)
    .map((x) => x.question)

export const MEGA_MIX_QUIZ: Quiz = {
  id: 'sample-mega-mix',
  title: 'Christmas Mega Mix 🎁',
  description: 'Only Nepali and Indian movies: Bollywood scenes, emoji puzzles and Guess Who, all mixed up.',
  createdAt: 0,
  updatedAt: 0,
  questions: mix(mix(BOLLYWOOD, NEPALI), SCENES, WHO),
}
