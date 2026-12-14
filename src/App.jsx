import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import ActiveClients from './pages/ActiveClients';
import BrokingIndustry from './pages/BrokingIndustry';
import News from './pages/News';
import Competition from './pages/Competition';
import SipMfTracker from './pages/SipMfTracker';

export default function App() {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-col">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/active-clients" element={<ActiveClients />} />
          <Route path="/broking-industry" element={<BrokingIndustry />} />
          <Route path="/news" element={<News />} />
          <Route path="/mutual-funds" element={<Navigate to="/sip-mf-tracker" replace />} />
          <Route path="/sip-mf-tracker" element={<SipMfTracker />} />
          <Route path="/competition" element={<Competition />} />
        </Routes>
      </div>
    </div>
  );
}
