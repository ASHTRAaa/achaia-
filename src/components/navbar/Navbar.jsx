import { Link, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion as Motion, useReducedMotion } from "framer-motion";
import Logo from "../../assets/logo.svg?react";

const servicesList = [
  {
    name: "Shopify & E-Commerce",
    desc: "Custom storefronts, checkout & logistics",
    href: "/services/shopify",
    icon: "storefront",
  },
  {
    name: "ERP & Business Systems",
    desc: "Internal tools, workflows & databases",
    href: "/services/erp",
    icon: "account_tree",
  },
  {
    name: "Application Development",
    desc: "Production Android apps & web platforms",
    href: "/services/apps",
    icon: "smartphone",
  },
  {
    name: "AI & Workflow Automation",
    desc: "API integrations, document parsing & triage",
    href: "/services/ai-automation",
    icon: "smart_toy",
  },
];

const Navbar = () => {
  const prefersReducedMotion = useReducedMotion();
  const [menuPath, setMenuPath] = useState(null);
  const [servicesPath, setServicesPath] = useState(null);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const servicesDropdownRef = useRef(null);
  const location = useLocation();

  const menuOpen = menuPath === location.pathname;
  const servicesOpen = servicesPath === location.pathname;
  const setMenuOpen = (open) => {
    setMenuPath(open ? location.pathname : null);
    if (!open) setMobileServicesOpen(false);
  };
  const setServicesOpen = (open) => setServicesPath(open ? location.pathname : null);

  // Handle scroll state for compact sticky header
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (servicesDropdownRef.current && !servicesDropdownRef.current.contains(e.target)) {
        setServicesPath(null);
      }
    };
    document.addEventListener("pointerdown", handleClickOutside);
    return () => document.removeEventListener("pointerdown", handleClickOutside);
  }, []);

  // Lock body scroll and listen for Escape when mobile menu is open
  useEffect(() => {
    if (!menuOpen) {
      document.body.style.overflow = "";
      return;
    }

    document.body.style.overflow = "hidden";
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        setMenuPath(null);
        setMobileServicesOpen(false);
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  const isServicesActive = location.pathname.startsWith("/services");

  return (
    <>
      <header
        className={`sticky top-0 z-50 w-full transition-all duration-300 ${
          scrolled
            ? "bg-[#111111]/95 backdrop-blur-md border-b border-[#303030] shadow-lg py-3.5"
            : "bg-[#111111]/80 backdrop-blur-sm border-b border-[#262626] py-4 sm:py-5"
        }`}
      >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-margin-desktop flex items-center justify-between">
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2 group transition-opacity hover:opacity-90"
          aria-label="Achaia Labs home"
        >
          <Logo className="h-6 sm:h-7 w-auto text-[#F5F5F3]" />
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-2">
          {/* Services Dropdown */}
          <div className="relative" ref={servicesDropdownRef}>
            <button
              type="button"
              onClick={() => setServicesOpen(!servicesOpen)}
              onMouseEnter={() => setServicesOpen(true)}
              className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isServicesActive
                  ? "text-[#315EFB] font-semibold"
                  : "text-[#A6A6A6] hover:text-[#F5F5F3] hover:bg-[#181818]"
              }`}
              aria-expanded={servicesOpen}
            >
              <span>Services</span>
              <span
                className={`material-symbols-outlined text-base transition-transform duration-200 ${
                  servicesOpen ? "rotate-180 text-[#315EFB]" : ""
                }`}
              >
                keyboard_arrow_down
              </span>
            </button>

            {/* Dropdown Menu */}
            {servicesOpen && (
              <div
                onMouseLeave={() => setServicesOpen(false)}
                className="absolute top-full left-0 mt-2 w-80 p-2 rounded-2xl bg-[#181818] border border-[#303030] shadow-2xl transition-all z-50"
              >
                <div className="px-3 py-2 border-b border-[#282828] mb-1">
                  <Link
                    to="/services"
                    className="text-xs font-semibold uppercase tracking-wider text-[#777777] hover:text-[#315EFB] flex items-center justify-between"
                  >
                    <span>All Services Overview</span>
                    <span className="material-symbols-outlined text-sm">arrow_forward</span>
                  </Link>
                </div>
                <div className="space-y-1">
                  {servicesList.map((item) => (
                    <Link
                      key={item.href}
                      to={item.href}
                      className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#202020] transition-colors group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#242424] text-[#315EFB] flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-[#315EFB] group-hover:text-white transition-colors">
                        <span className="material-symbols-outlined text-lg">{item.icon}</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#F5F5F3] group-hover:text-[#315EFB] transition-colors">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#777777] line-clamp-1">{item.desc}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <NavLink
            to="/work"
            className={({ isActive }) =>
              `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "text-[#F5F5F3] font-semibold bg-[#181818]"
                  : "text-[#A6A6A6] hover:text-[#F5F5F3] hover:bg-[#181818]"
              }`
            }
          >
            Work
          </NavLink>

          <NavLink
            to="/about"
            className={({ isActive }) =>
              `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "text-[#F5F5F3] font-semibold bg-[#181818]"
                  : "text-[#A6A6A6] hover:text-[#F5F5F3] hover:bg-[#181818]"
              }`
            }
          >
            About
          </NavLink>

          <NavLink
            to="/contact"
            className={({ isActive }) =>
              `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "text-[#F5F5F3] font-semibold bg-[#181818]"
                  : "text-[#A6A6A6] hover:text-[#F5F5F3] hover:bg-[#181818]"
              }`
            }
          >
            Contact
          </NavLink>
        </nav>

        {/* Primary CTA and Mobile Menu Toggle */}
        <div className="flex items-center gap-3">
          <Link
            to="/contact"
            className="hidden sm:inline-flex items-center gap-2 bg-[#315EFB] hover:bg-[#254EDB] text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-full transition-all shadow-md active:scale-95"
          >
            <span>Discuss a Project</span>
            <span className="material-symbols-outlined text-sm">arrow_forward</span>
          </Link>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden text-[#F5F5F3] p-2 rounded-lg hover:bg-[#181818] transition-colors"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
          >
            <span className="material-symbols-outlined text-2xl">
              {menuOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>
    </header>

    {/* Slide-in Right Navigation Drawer rendered outside <header> */}
    <AnimatePresence>
      {menuOpen && (
        <div className="fixed inset-0 z-[70] md:hidden">
          <Motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            aria-hidden="true"
          />

          <Motion.nav
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            initial={prefersReducedMotion ? { opacity: 0 } : { x: "100%" }}
            animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="absolute top-0 right-0 bottom-0 w-[min(80vw,310px)] h-[100dvh] bg-[#141417] border-l border-[#2A2A32] shadow-[0_20px_60px_rgba(0,0,0,0.85)] flex flex-col justify-between overflow-y-auto overscroll-y-contain"
          >
            <div>
              <div className="px-5 py-4 border-b border-[#26262C] flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-[#8A8A96]">
                  Menu
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 -mr-1.5 rounded-xl text-[#A6A6A6] hover:text-white hover:bg-[#222228] transition-colors"
                >
                  <span className="material-symbols-outlined text-xl">close</span>
                </button>
              </div>

              <div className="px-4 py-4 space-y-1">
                <div>
                  <button
                    type="button"
                    onClick={() => setMobileServicesOpen((v) => !v)}
                    aria-expanded={mobileServicesOpen}
                    aria-controls="mobile-services-submenu"
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-base font-medium transition-colors ${
                      isServicesActive
                        ? "text-[#315EFB] font-semibold bg-[#1B1F30]/60"
                        : "text-[#F5F5F3] hover:bg-[#1E1E24]"
                    }`}
                  >
                    <span>Services</span>
                    <span
                      className={`material-symbols-outlined text-lg transition-transform duration-200 ${
                        mobileServicesOpen ? "rotate-180 text-[#315EFB]" : "text-[#8A8A96]"
                      }`}
                    >
                      keyboard_arrow_down
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {mobileServicesOpen && (
                      <Motion.div
                        id="mobile-services-submenu"
                        initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={prefersReducedMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <div className="mt-1 ml-2 pl-3 border-l border-[#2A2A34] space-y-1 pb-2">
                          <Link
                            to="/services"
                            onClick={() => setMenuOpen(false)}
                            className="block px-2.5 py-2 rounded-lg text-xs font-semibold text-[#6B8FFF] hover:bg-[#1E1E24]"
                          >
                            All Services Overview →
                          </Link>
                          {servicesList.map((item) => (
                            <Link
                              key={item.href}
                              to={item.href}
                              onClick={() => setMenuOpen(false)}
                              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-[#B8B8C2] hover:text-white hover:bg-[#1E1E24] transition-colors"
                            >
                              <span className="material-symbols-outlined text-[#315EFB] text-base shrink-0">
                                {item.icon}
                              </span>
                              <span className="truncate">{item.name}</span>
                            </Link>
                          ))}
                        </div>
                      </Motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <NavLink
                  to="/work"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2.5 rounded-xl text-base font-medium transition-colors ${
                      isActive
                        ? "text-[#F5F5F3] font-semibold bg-[#1E1E24]"
                        : "text-[#C8C8D0] hover:text-white hover:bg-[#1E1E24]"
                    }`
                  }
                >
                  Work
                </NavLink>

                <NavLink
                  to="/about"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2.5 rounded-xl text-base font-medium transition-colors ${
                      isActive
                        ? "text-[#F5F5F3] font-semibold bg-[#1E1E24]"
                        : "text-[#C8C8D0] hover:text-white hover:bg-[#1E1E24]"
                    }`
                  }
                >
                  About
                </NavLink>

                <NavLink
                  to="/contact"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2.5 rounded-xl text-base font-medium transition-colors ${
                      isActive
                        ? "text-[#F5F5F3] font-semibold bg-[#1E1E24]"
                        : "text-[#C8C8D0] hover:text-white hover:bg-[#1E1E24]"
                    }`
                  }
                >
                  Contact & Inquiries
                </NavLink>

                <div className="pt-3 mt-2 border-t border-[#26262C]">
                  <NavLink
                    to="/cyp"
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-mono uppercase tracking-wider transition-colors ${
                        isActive
                          ? "text-[#6B8FFF] bg-[#1B1F30]/60 font-semibold"
                          : "text-[#8A92A6] hover:text-[#6B8FFF] hover:bg-[#1E1E24]"
                      }`
                    }
                  >
                    <span>Project Estimator</span>
                    <span className="material-symbols-outlined text-sm text-[#315EFB]">
                      calculate
                    </span>
                  </NavLink>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-[#26262C]">
              <Link
                to="/contact"
                onClick={() => setMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 bg-[#315EFB] hover:bg-[#254EDB] text-white font-semibold py-3 rounded-full text-sm transition-colors"
              >
                <span>Discuss a Project</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </Link>
            </div>
          </Motion.nav>
        </div>
      )}
    </AnimatePresence>
    </>
  );
};

export default Navbar;
