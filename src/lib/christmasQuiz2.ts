import type { Quiz } from './types'

const img = (name: string) => `quiz/christmas2/${name}.svg`
const MOVIE = 'Guess the Bollywood movie from the emojis'

export const CHRISTMAS_QUIZ_2: Quiz = {
  id: 'sample-christmas-2',
  title: 'Christmas Masala 2 🎅',
  description: '22 more Christmas and Bollywood questions: emoji puzzles, zoom-ins, filmy dialogues and festive facts.',
  createdAt: 0,
  updatedAt: 0,
  questions: [
    { id: 'y1', text: 'Guess the Christmas movie from the emojis', imageUrl: img('emoji-grinch'), timeLimit: 20, answers: ['Elf', 'The Grinch', 'Krampus', 'Shrek'], correct: [1] },
    { id: 'y2', text: MOVIE, imageUrl: img('emoji-pk'), timeLimit: 20, answers: ['PK', 'Koi Mil Gaya', 'Oh My God', 'Bhool Bhulaiyaa'], correct: [0] },
    { id: 'y3', text: 'What is this, zoomed right in?', imageUrl: img('zoom-bauble'), timeLimit: 20, answers: ['Apple', 'Christmas bauble', 'Red balloon', "Rudolph's nose"], correct: [1] },
    { id: 'y4', text: '“Kitne aadmi the?” Which film is this famous line from?', timeLimit: 20, answers: ['Deewaar', 'Don', 'Sholay', 'Zanjeer'], correct: [2] },
    { id: 'y5', text: 'Guess the Christmas song from the emojis', imageUrl: img('emoji-rudolph'), timeLimit: 20, answers: ['Jingle Bells', 'Rudolph the Red-Nosed Reindeer', 'Santa Claus Is Coming to Town', 'Feliz Navidad'], correct: [1] },
    { id: 'y6', text: MOVIE, imageUrl: img('emoji-munna-bhai'), timeLimit: 20, answers: ['Munna Bhai M.B.B.S.', 'Dil Chahta Hai', 'Golmaal', 'Doctor G'], correct: [0] },
    { id: 'y7', text: 'In which country do many families eat KFC for Christmas dinner?', timeLimit: 20, answers: ['USA', 'India', 'Japan', 'Brazil'], correct: [2] },
    { id: 'y8', text: 'Guess the Bollywood star from the emojis', imageUrl: img('emoji-salman'), timeLimit: 20, answers: ['Akshay Kumar', 'Salman Khan', 'Ranveer Singh', 'Sunny Deol'], correct: [1] },
    { id: 'y9', text: 'What is this, zoomed right in?', imageUrl: img('zoom-snowman'), timeLimit: 20, answers: ['A scarecrow', 'A snowman', 'A clown', 'A penguin'], correct: [1] },
    { id: 'y10', text: MOVIE, imageUrl: img('emoji-hera-pheri'), timeLimit: 20, answers: ['Welcome', 'Phir Hera Pheri', 'Hera Pheri', 'Bhagam Bhag'], correct: [2] },
    { id: 'y11', text: '“Pushpa, I hate tears…” Which classic film is this line from?', timeLimit: 20, answers: ['Anand', 'Amar Prem', 'Aradhana', 'Kati Patang'], correct: [1] },
    { id: 'y12', text: 'Guess the Christmas movie from the emojis', imageUrl: img('emoji-polar-express'), timeLimit: 20, answers: ['The Polar Express', 'Frozen', 'Home Alone', 'The Santa Clause'], correct: [0] },
    { id: 'y13', text: MOVIE, imageUrl: img('emoji-taare'), timeLimit: 20, answers: ['Stanley Ka Dabba', 'Taare Zameen Par', 'I Am Kalam', 'Chhichhore'], correct: [1] },
    { id: 'y14', text: 'What is the name of the Grinch’s dog?', timeLimit: 20, answers: ['Max', 'Buddy', 'Rex', 'Charlie'], correct: [0] },
    { id: 'y15', text: 'Guess the Bollywood star from the emojis', imageUrl: img('emoji-amitabh'), timeLimit: 20, answers: ['Anil Kapoor', 'Amitabh Bachchan', 'Anupam Kher', 'Naseeruddin Shah'], correct: [1] },
    { id: 'y16', text: '“Rishte mein toh hum tumhare baap lagte hain, naam hai…”', timeLimit: 20, answers: ['Shahenshah', 'Badshah', 'Sultan', 'Raja'], correct: [0] },
    { id: 'y17', text: 'What is this, zoomed right in?', imageUrl: img('zoom-present'), timeLimit: 20, answers: ['A Christmas present', 'A birthday cake', 'A tablecloth', 'A party hat'], correct: [0] },
    { id: 'y18', text: MOVIE, imageUrl: img('emoji-koi-mil-gaya'), timeLimit: 20, answers: ['Krrish', 'PK', 'Ra.One', 'Koi… Mil Gaya'], correct: [3] },
    { id: 'y19', text: 'Male reindeer lose their antlers before Christmas, so Santa’s antlered reindeer are probably female.', timeLimit: 10, answers: ['True', 'False'], correct: [0] },
    { id: 'y20', text: 'Guess the Christmas song from the emojis', imageUrl: img('emoji-frosty'), timeLimit: 20, answers: ['Let It Snow', 'Frosty the Snowman', 'Winter Wonderland', 'Walking in the Air'], correct: [1] },
    { id: 'y21', text: 'Which film made everyone ask “Kattappa ne Baahubali ko kyun maara?”', timeLimit: 20, answers: ['RRR', 'KGF', 'Baahubali: The Beginning', 'Pushpa'], correct: [2] },
    { id: 'y22', text: '“Don ko pakadna mushkil hi nahi, ___ hai.”', timeLimit: 20, answers: ['Asambhav', 'Namumkin', 'Khatarnak', 'Bekaar'], correct: [1] },
  ],
}
