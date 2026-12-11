import { Routes, Route, Navigate } from 'react-router'
import Login from '@/pages/Login'
import Dashboard from '@/pages/Dashboard'
import DashboardLayout from '@/components/layout/DashboardLayout'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import NotFound from '@/pages/NotFound'
import AcademicYearsPage from '@/pages/academic-years/AcademicYearsPage'
import ClassesPage from '@/pages/classes/ClassesPage'
import ClassDetailPage from '@/pages/classes/ClassDetailPage'
import SubjectsPage from '@/pages/subjects/SubjectsPage'
import SubjectDetailPage from '@/pages/subjects/SubjectDetailPage'
import UsersPage from '@/pages/users/UsersPage'
import UserDetailPage from '@/pages/users/UserDetailPage' // NEW
import ExamsPage from '@/pages/exams/ExamsPage'
import ExamDetailPage from '@/pages/exams/ExamDetailPage'
import TimetablePage from '@/pages/timetable/TimetablePage'
import ActivitiesPage from '@/pages/activities/ActivitiesPage'
import ExamEditPage from '@/pages/exams/ExamEditPage'
import ExamResponsesPage from '@/pages/exams/ExamResponsesPage'
import StudentResultsPage from '@/pages/exams/StudentResultsPage'
import OfflineResultsPage from '@/pages/offline-results/OfflineResultsPage'
import BroadsheetPage from '@/pages/offline-results/BroadsheetPage'
import ReportCardPage from '@/pages/offline-results/ReportCardPage'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/academic-years" element={<AcademicYearsPage />} />
          
          <Route path="/classes" element={<ClassesPage />} />
          <Route path="/classes/:id" element={<ClassDetailPage />} />
          
          <Route path="/subjects" element={<SubjectsPage />} />
          <Route path="/subjects/:id" element={<SubjectDetailPage />} />
          
          <Route path="/users" element={<UsersPage />} />
          <Route path="/users/:id" element={<UserDetailPage />} /> {/* NEW */}
          
          <Route path="/exams" element={<ExamsPage />} />
          <Route path="/exams/:id" element={<ExamDetailPage />} />
          <Route path="/timetable" element={<TimetablePage />} />
          <Route path="/activities" element={<ActivitiesPage />} />
          <Route path="/exams/:id/edit" element={<ExamEditPage />} />
          <Route path="/exams/:id/responses" element={<ExamResponsesPage />} />
          <Route path="/results" element={<StudentResultsPage />} />
          <Route path="/offline-results" element={<OfflineResultsPage />} />
          <Route path="/broadsheet" element={<BroadsheetPage />} />
          <Route path="/report-card" element={<ReportCardPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default App