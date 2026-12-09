import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import LandingPage from './landing_page.jsx';
import Register from './register.jsx';
import Login from './log-in.jsx';
import HomePage from './HomePage.jsx';
import ProfilePage from './ProfilePage.jsx';
import Events from './EventList_page.jsx';
import News from './NewsAndUpdates_page.jsx';
import { Navbar } from './navbar.jsx';
import DirectoryPage from './DirectoryPage.jsx';
import AlumniDetail from './AlumniDetail.jsx';
import Phase2Register from './phase2register.jsx';
import Phase3Register from './phase3register.jsx';
import RequireAdmin from './admin/Requireadmin.jsx';
import AdminDashboardPage from './admin/Adminverification.jsx';
import AdminVerificationPage from './admin/Admindashboard.jsx';
import AdminContentManagement from './admin/AdminContentManagement.jsx';
import AlumniSurveyPage from './AlumniSurveyPage.jsx';
import AlumniSurveysPage from './AlumniSurveysPage.jsx';
import AdminRecords from './admin/AdminRecords.jsx';
import AdminSurveys from './admin/AdminSurveys.jsx';
import AdminAuditLog from './admin/AdminAuditLog.jsx';

import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Navbar />

      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/phase2register" element={<Phase2Register />} />
        <Route path="/phase3register" element={<Phase3Register />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/directory" element={<DirectoryPage />} />
        <Route path="/alumni/:id" element={<AlumniDetail />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminDashboardPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/content"
          element={
            <RequireAdmin>
              <AdminContentManagement />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/verification"
          element={
            <RequireAdmin>
              <AdminVerificationPage />
            </RequireAdmin>
          }
        />
        <Route path="/admin/records" element={<RequireAdmin><AdminRecords /></RequireAdmin>} />
        <Route path="/admin/surveys" element={<RequireAdmin><AdminSurveys /></RequireAdmin>} />
        <Route path="/admin/audit-log" element={<RequireAdmin><AdminAuditLog /></RequireAdmin>} />
        <Route path="/Eventlist_page" element={<Events />} />
        <Route path="/events" element={<Events />} />
        <Route path="/NewsAndUpdates_page" element={<News />} />
        <Route path="/news" element={<News />} />
        <Route path="/newsandupdates" element={<News />} />
        <Route path="/survey" element={<AlumniSurveyPage />} />
        <Route path="/census" element={<AlumniSurveyPage />} />
        <Route path="/surveys" element={<AlumniSurveysPage />} />
        <Route path="/surveys/:id" element={<AlumniSurveysPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
