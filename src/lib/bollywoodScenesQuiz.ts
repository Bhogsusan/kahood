import type { Clip, Question, Quiz } from './types'

// Scenes play straight from this YouTube video:
// "Guess The Bollywood Movie By One Scene" by Quizzing Hour.
const VIDEO = 'qno6XZbCa8g'

/** The scenes are 10.8 s apart. Each one ends 3.7 s before the video shows its answer. */
const scene = (n: number): Clip => {
  const at = (s: number) => Math.round((10.8 * (n - 1) + s) * 10) / 10
  return { id: VIDEO, start: at(9.1), end: at(12.7) }
}

/** n = the scene's number in the video, a = which answer is right (0–3) */
const q = (n: number, a: number, answers: string[]): Question => ({
  id: `scene${n}`,
  text: 'Guess the Bollywood movie from the scene',
  video: scene(n),
  timeLimit: 20,
  answers,
  correct: [a],
})

export const BOLLYWOOD_SCENES_QUIZ: Quiz = {
  id: 'sample-bollywood-scenes',
  title: 'Bollywood Scenes 🎬',
  description: '20 real movie scenes, played from YouTube. A Christmas special: it disappears on 1 January 2027.',
  createdAt: 0,
  updatedAt: 0,
  questions: [
    q(2, 2, ['Mohabbatein', 'Josh', 'Kuch Kuch Hota Hai', 'Baadshah']),
    q(3, 0, ['Dil To Pagal Hai', 'Yes Boss', 'Pardes', 'Duplicate']),
    q(4, 3, ['Baghban', 'Hum Saath-Saath Hain', 'Hum Aapke Hain Koun..!', 'Kabhi Khushi Kabhie Gham']),
    q(8, 1, ['Swades', 'My Name Is Khan', 'Fanaa', 'New York']),
    q(9, 2, ['Dil Dhadakne Do', 'Rock On!!', 'Zindagi Na Milegi Dobara', 'Yeh Jawaani Hai Deewani']),
    q(10, 1, ['Dhoom', 'Dhoom 2', 'Krrish', 'Bang Bang!']),
    q(11, 0, ['Chak De! India', 'Mary Kom', 'Gold', 'Soorma']),
    q(12, 3, ['Ek Tha Tiger', 'Tubelight', 'Dabangg', 'Bajrangi Bhaijaan']),
    q(13, 2, ['English Vinglish', 'Highway', 'Queen', 'Tamasha']),
    q(20, 0, ['Dil Chahta Hai', 'Rangeela', 'Ghulam', 'Mann']),
    q(21, 1, ['Rab Ne Bana Di Jodi', 'Om Shanti Om', 'Happy New Year', 'Billu']),
    q(25, 3, ['Yuva', 'Lakshya', 'A Wednesday!', 'Rang De Basanti']),
    q(28, 0, ['Barfi!', 'Ae Dil Hai Mushkil', 'Rocket Singh', 'Jagga Jasoos']),
    q(30, 2, ['Ra.One', 'Dilwale', 'Chennai Express', 'Raees']),
    q(31, 3, ['Chalte Chalte', 'Main Hoon Na', 'Veer-Zaara', 'Kal Ho Naa Ho']),
    q(32, 1, ['Jodhaa Akbar', 'Devdas', 'Umrao Jaan', 'Bajirao Mastani']),
    q(37, 2, ['Bhediya', 'Roohi', 'Stree', 'Bhool Bhulaiyaa']),
    q(40, 0, ['Gully Boy', 'Rockstar', 'Simmba', 'Band Baaja Baaraat']),
    q(45, 1, ['Azhar', 'M.S. Dhoni: The Untold Story', '83', 'Iqbal']),
    q(48, 3, ['Kai Po Che!', 'Student of the Year', 'Fukrey', 'Chhichhore']),
  ],
}

/** The scenes are only for Christmas 2026. From this moment on, Kahood removes them by itself. */
const SCENES_END = new Date(2027, 0, 1).getTime()
export const scenesOver = () => Date.now() >= SCENES_END

/**
 * Takes the scenes out of a quiz list, including copies that were duplicated or shared.
 * Other questions stay; a quiz only goes if the scenes were all it had.
 */
export function withoutScenes(quizzes: Quiz[]): Quiz[] {
  const isScene = (x: Question) => x.video?.id === VIDEO
  if (!quizzes.some((quiz) => quiz.questions.some(isScene))) return quizzes
  return quizzes
    .filter((quiz) => !quiz.questions.length || !quiz.questions.every(isScene))
    .map((quiz) => (quiz.questions.some(isScene) ? { ...quiz, questions: quiz.questions.filter((x) => !isScene(x)) } : quiz))
}
