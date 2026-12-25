import { Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import AdminLayout from "./components/AdminLayout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Applications from "./pages/Applications";
import BlogPostEditor from "./pages/BlogPostEditor";
import Blogs from "./pages/Blogs";
import ExperienceAssets from "./pages/ExperienceAssets";
import ExperienceEditor from "./pages/ExperienceEditor";
import ExperienceStudio from "./pages/ExperienceStudio";
import JobEditor from "./pages/JobEditor";
import Jobs from "./pages/Jobs";
import Login from "./pages/Login";
import MediaLibrary from "./pages/MediaLibrary";
import Overview from "./pages/Overview";

function ProtectedRoutes() {
  const { session, adminProfile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F4F2] flex items-center justify-center gap-2 text-sm text-[#52525B]">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Verifying admin session...</span>
      </div>
    );
  }

  if (!session || !adminProfile) {
    return <Login />;
  }

  return (
    <Routes>
      <Route path="/" element={<AdminLayout />}>
        <Route index element={<Overview />} />
        <Route path="jobs" element={<Jobs />} />
        <Route path="jobs/new" element={<JobEditor />} />
        <Route path="jobs/:id" element={<JobEditor />} />
        <Route path="applications" element={<Applications />} />
        <Route path="blogs" element={<Blogs />} />
        <Route path="blogs/new" element={<BlogPostEditor />} />
        <Route path="blogs/:id" element={<BlogPostEditor />} />
        <Route path="experiences" element={<ExperienceStudio />} />
        <Route path="experiences/new" element={<ExperienceEditor />} />
        <Route path="experiences/assets" element={<ExperienceAssets />} />
        <Route path="experiences/:id" element={<ExperienceEditor />} />
        <Route path="media" element={<MediaLibrary />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ProtectedRoutes />
    </AuthProvider>
  );
}

