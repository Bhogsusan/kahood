import type { Quiz } from './types'

const img = (name: string) => `quiz/christmas/${name}.svg`

export const CHRISTMAS_QUIZ: Quiz = {
  id: 'sample-christmas',
  title: 'Christmas Masala 🎄',
  description: 'Christmas fun with a Bollywood twist: emoji puzzles, zoom-ins and filmy dialogues.',
  createdAt: 0,
  updatedAt: 0,
  questions: [
    { id: 'x1', text: 'Guess the Christmas movie from the emojis', imageUrl: img('emoji-home-alone'), timeLimit: 20, answers: ['Elf', 'Home Alone', 'The Grinch', 'Jingle All the Way'], correct: [1] },
    { id: 'x2', text: 'What is this, zoomed right in?', imageUrl: img('zoom-candy-cane'), timeLimit: 20, answers: ['Candy cane', "Santa's belt", 'Barber pole', 'Christmas stocking'], correct: [0] },
    { id: 'x3', text: 'Guess the Bollywood movie from the emojis', imageUrl: img('emoji-3-idiots'), timeLimit: 20, answers: ['Dhamaal', 'Golmaal', '3 Idiots', 'Hera Pheri'], correct: [2] },
    { id: 'x4', text: 'How many reindeer pull Santa’s sleigh, counting Rudolph?', timeLimit: 20, answers: ['6', '8', '9', '12'], correct: [2] },
    { id: 'x5', text: 'Guess the Bollywood movie from the emojis', imageUrl: img('emoji-ddlj'), timeLimit: 20, answers: ['Kuch Kuch Hota Hai', 'Veer-Zaara', 'Kal Ho Naa Ho', 'Dilwale Dulhania Le Jayenge'], correct: [3] },
    { id: 'x6', text: 'Guess the Christmas song from the emojis', imageUrl: img('emoji-carol'), timeLimit: 20, answers: ['Silent Night', 'Jingle Bells', 'Deck the Halls', 'Let It Snow'], correct: [0] },
    { id: 'x7', text: '“Mogambo khush hua!” Which film is this famous line from?', timeLimit: 20, answers: ['Sholay', 'Mr. India', 'Don', 'Karan Arjun'], correct: [1] },
    { id: 'x8', text: 'What is this, zoomed right in?', imageUrl: img('zoom-gingerbread'), timeLimit: 20, answers: ['Snowman', 'Teddy bear', 'Gingerbread man', 'Cookie Monster'], correct: [2] },
    { id: 'x9', text: 'Guess the Bollywood movie from the emojis', imageUrl: img('emoji-lagaan'), timeLimit: 20, answers: ['Chak De! India', 'Lagaan', 'M.S. Dhoni', '83'], correct: [1] },
    { id: 'x10', text: 'Which country started the tradition of the Christmas tree?', timeLimit: 20, answers: ['England', 'USA', 'Germany', 'Finland'], correct: [2] },
    { id: 'x11', text: 'Guess the Bollywood star from the emojis', imageUrl: img('emoji-srk'), timeLimit: 20, answers: ['Salman Khan', 'Shah Rukh Khan', 'Aamir Khan', 'Hrithik Roshan'], correct: [1] },
    { id: 'x12', text: 'Guess the Christmas movie from the emojis', imageUrl: img('emoji-elf'), timeLimit: 20, answers: ['Elf', 'The Polar Express', 'Home Alone 2', 'Arthur Christmas'], correct: [0] },
    { id: 'x13', text: '“Kabhi kabhi jeetne ke liye kuch haarna padta hai… aur haar kar jeetne wale ko ___ kehte hain.”', timeLimit: 20, answers: ['Don', 'Baadshah', 'Baazigar', 'Sikandar'], correct: [2] },
    { id: 'x14', text: '“Jingle Bells” was first written for Thanksgiving, not Christmas.', timeLimit: 10, answers: ['True', 'False'], correct: [0] },
    { id: 'x15', text: 'Guess the Bollywood movie from the emojis', imageUrl: img('emoji-dangal'), timeLimit: 20, answers: ['Sultan', 'Mary Kom', 'Dangal', 'Bhaag Milkha Bhaag'], correct: [2] },
  ],
}
