import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ApplicationModal from "./components/ApplicationModal";
import { RolesProvider } from "./context/RolesContext";
import CareersHome from "./pages/CareersHome";
import RoleDetail from "./pages/RoleDetail";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRoleSlug, setSelectedRoleSlug] = useState(null);

  const handleOpenApply = (roleSlug) => {
    setSelectedRoleSlug(roleSlug);
    setModalOpen(true);
  };

  const handleCloseApply = () => {
    setModalOpen(false);
  };

  return (
    <RolesProvider>
      <div className="min-h-screen flex flex-col bg-white text-[#111111]">
        <ScrollToTop />
        <Navbar />

        <div className="flex-1">
          <Routes>
            <Route path="/" element={<CareersHome />} />
            <Route path="/roles/:slug" element={<RoleDetail onApply={handleOpenApply} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>

        <Footer />

        <ApplicationModal
          isOpen={modalOpen}
          initialRoleSlug={selectedRoleSlug}
          onClose={handleCloseApply}
        />
      </div>
    </RolesProvider>
  );
}

