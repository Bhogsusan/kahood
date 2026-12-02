import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import Join from './pages/Join'
import Play from './pages/Play'
import Host from './pages/Host'
import Quizzes from './pages/Quizzes'
import QuizEditor from './pages/QuizEditor'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/join/:pin?" element={<Join />} />
      <Route path="/play/:pin" element={<Play />} />
      <Route path="/host/:pin" element={<Host />} />
      <Route path="/quizzes" element={<Quizzes />} />
      <Route path="/quizzes/:id" element={<QuizEditor />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
