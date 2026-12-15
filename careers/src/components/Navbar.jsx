import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Logo from "../assets/logo.svg?react";

const NAV_LINKS = [
  { label: "About Us", href: "https://www.achaialabs.tech/about" },
  { label: "Services", href: "https://www.achaialabs.tech/services" },
  { label: "Our Work", href: "https://www.achaialabs.tech/work" },
  { label: "Contact Us", href: "https://www.achaialabs.tech/contact" },
];

export default function Navbar() {
  const [openPath, setOpenPath] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();

  const mobileOpen = openPath === location.pathname;
  const setMobileOpen = (next) => {
    const resolved = typeof next === "function" ? next(mobileOpen) : next;
    setOpenPath(resolved ? location.pathname : null);
  };

  const handleOpenRolesClick = () => {
    setMobileOpen(false);
    if (location.pathname === "/") {
      document.getElementById("open-roles")?.scrollIntoView({ behavior: "smooth" });
    } else {
      navigate("/");
      setTimeout(() => {
        document.getElementById("open-roles")?.scrollIntoView({ behavior: "smooth" });
      }, 80);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-md border-b border-[#EFEFEF]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        {/* Left Navigation Links (Desktop) */}
        <nav aria-label="Achaia Labs main navigation" className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#555555]">
          {NAV_LINKS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="hover:text-[#111111] transition-colors whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Mobile Menu Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#E5E5E7] text-[#111111] hover:bg-[#F7F7F8] transition-colors"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>

        {/* Center Logo */}
        <Link
          to="/"
          aria-label="Achaia Labs Careers Home"
          className="flex items-center justify-center shrink-0 hover:opacity-80 transition-opacity"
        >
          <Logo className="h-5 sm:h-[22px] w-auto text-[#111111]" />
        </Link>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="https://www.achaialabs.tech"
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E2E2E5] text-[13px] font-medium text-[#111111] hover:border-[#111111] transition-colors whitespace-nowrap"
          >
            <span>Main Site</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#666666]" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={handleOpenRolesClick}
            className="inline-flex items-center justify-center px-4 sm:px-5 py-2 rounded-full bg-[#111111] text-white text-[13px] font-medium hover:bg-[#2A2A2A] transition-colors whitespace-nowrap cursor-pointer"
          >
            Open Roles
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="md:hidden border-t border-[#EFEFEF] bg-white px-5 py-4 space-y-2"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="block py-2.5 text-sm font-medium text-[#333333] hover:text-[#111111]"
            >
              {item.label}
            </a>
          ))}
          <a
            href="https://www.achaialabs.tech"
            className="inline-flex items-center gap-1.5 pt-2 text-sm font-medium text-[#111111]"
          >
            <span>Visit achaialabs.tech</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </header>
  );
}
