import { Link } from "react-router-dom";
import {
  FaFacebook,
  FaInstagram,
  FaLinkedin,
  FaQuora,
  FaReddit,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { SiSubstack } from "react-icons/si";
import { useRoles } from "../context/RolesContext";
import Logo from "../assets/logo.svg?react";

export default function Footer() {
  const { roles } = useRoles();
  return (
    <footer className="bg-[#0A0A0C] text-[#A1A1AA] pt-16 sm:pt-20 overflow-hidden border-t border-[#1C1C20]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Top Columns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-14 border-b border-white/10">
          <div className="md:col-span-6 space-y-4">
            <Link to="/" aria-label="Achaia Labs Careers" className="inline-block">
              <Logo className="h-6 w-auto text-white" />
            </Link>
            <p className="text-sm text-[#8E8E93] max-w-sm leading-relaxed">
              Product engineering, commerce systems, and business automation studio based in Kolkata—hiring high-ownership talent across Operations and Marketing.
            </p>
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <a
                href="https://www.linkedin.com/company/achaialabs"
                target="_blank"
                rel="noreferrer"
                className="text-[#888888] hover:text-white transition-colors"
                aria-label="LinkedIn"
                title="LinkedIn"
              >
                <FaLinkedin className="text-xl" aria-hidden="true" />
              </a>
              <a
                href="https://x.com/achaialabs"
                target="_blank"
                rel="noreferrer"
                className="text-[#888888] hover:text-white transition-colors"
                aria-label="X (Twitter)"
                title="X (Twitter)"
              >
                <FaXTwitter className="text-xl" aria-hidden="true" />
              </a>
              <a
                href="https://www.instagram.com/achaialabs"
                target="_blank"
                rel="noreferrer"
                className="text-[#888888] hover:text-white transition-colors"
                aria-label="Instagram"
                title="Instagram"
              >
                <FaInstagram className="text-xl" aria-hidden="true" />
              </a>
              <a
                href="https://www.facebook.com/achaialabs"
                target="_blank"
                rel="noreferrer"
                className="text-[#888888] hover:text-white transition-colors"
                aria-label="Facebook"
                title="Facebook"
              >
                <FaFacebook className="text-xl" aria-hidden="true" />
              </a>
              <a
                href="https://www.youtube.com/@achaialabs"
                target="_blank"
                rel="noreferrer"
                className="text-[#888888] hover:text-white transition-colors"
                aria-label="YouTube"
                title="YouTube"
              >
                <FaYoutube className="text-xl" aria-hidden="true" />
              </a>
              <a
                href="https://www.reddit.com/user/AchaiaLabs"
                target="_blank"
                rel="noreferrer"
                className="text-[#888888] hover:text-white transition-colors"
                aria-label="Reddit"
                title="Reddit"
              >
                <FaReddit className="text-xl" aria-hidden="true" />
              </a>
              <a
                href="https://www.quora.com/profile/Achaia-Labs"
                target="_blank"
                rel="noreferrer"
                className="text-[#888888] hover:text-white transition-colors"
                aria-label="Quora"
                title="Quora"
              >
                <FaQuora className="text-xl" aria-hidden="true" />
              </a>
              <a
                href="https://substack.com/@achaialabs"
                target="_blank"
                rel="noreferrer"
                className="text-[#888888] hover:text-white transition-colors"
                aria-label="Substack"
                title="Substack"
              >
                <SiSubstack className="text-lg" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="md:col-span-6 grid grid-cols-2 gap-8 sm:gap-12 md:justify-items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                Open Roles
              </p>
              <ul className="space-y-2.5 text-xs sm:text-sm">
                {roles.map((role) => (
                  <li key={role.slug}>
                    <Link
                      to={`/roles/${role.slug}`}
                      className="text-[#9CA3AF] hover:text-white transition-colors underline underline-offset-4 decoration-white/20"
                    >
                      {role.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                Company
              </p>
              <ul className="space-y-2.5 text-xs sm:text-sm">
                <li>
                  <a
                    href="https://www.achaialabs.tech/about"
                    className="text-[#9CA3AF] hover:text-white transition-colors underline underline-offset-4 decoration-white/20"
                  >
                    Our Story
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.achaialabs.tech/services"
                    className="text-[#9CA3AF] hover:text-white transition-colors underline underline-offset-4 decoration-white/20"
                  >
                    Services
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.achaialabs.tech/work"
                    className="text-[#9CA3AF] hover:text-white transition-colors underline underline-offset-4 decoration-white/20"
                  >
                    Case Studies
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.achaialabs.tech/contact"
                    className="text-[#9CA3AF] hover:text-white transition-colors underline underline-offset-4 decoration-white/20"
                  >
                    Contact Us
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Legal Strip */}
        <div className="py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#71717A]">
          <p>© {new Date().getFullYear()} Achaia Labs. All Rights Reserved.</p>
          <div className="flex items-center gap-6">
            <a
              href="https://www.achaialabs.tech/privacy"
              className="hover:text-white transition-colors underline underline-offset-4 decoration-white/20"
            >
              Privacy Policy
            </a>
            <a
              href="https://www.achaialabs.tech/terms"
              className="hover:text-white transition-colors underline underline-offset-4 decoration-white/20"
            >
              Terms of Use
            </a>
          </div>
        </div>
      </div>

      {/* Monumental Cropped Wordmark matching reference footer */}
      <div
        aria-hidden="true"
        className="w-full max-w-7xl mx-auto px-4 sm:px-8 pt-4 -mb-6 sm:-mb-10 select-none pointer-events-none"
      >
        <Logo className="w-full h-auto text-white/15" />
      </div>
    </footer>
  );
}

