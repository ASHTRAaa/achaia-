import Navbar from "../../components/navbar/Navbar";
import Footer from "../../components/footer/Footer.jsx";
import Hero from "../hero/Hero.jsx";
import CookieConsent from "../../components/common/CookieConsent.jsx";
import AchaiaAgentWidget from "../../components/agent/AchaiaAgentWidget.jsx";
import ExperienceProvider from "../../components/experience/ExperienceProvider.jsx";
import { Outlet, useLocation } from "react-router-dom";

const MainLayout = () => {
  const location = useLocation();
  const showHero = location.pathname === "/";

  return (
    <>
      <ExperienceProvider />
      <Navbar />
      {showHero && <Hero />}
      <Outlet />
      <Footer />
      <AchaiaAgentWidget />
      <CookieConsent />
    </>
  );
};

export default MainLayout;
