/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useRef, useState } from "react";
import "./Home.scss";
import { useHomeContent } from "./use-home-content.js";
import ConciergeWidget from "./components/ConciergeWidget/ConciergeWidget.jsx";
import ApiErrorScreen from "../../components/ApiErrorScreen/ApiErrorScreen.jsx";
import LoadingScreen from "../../components/LoadingScreen/LoadingScreen.jsx";
import HomeNavbar from "./components/HomeNavbar/HomeNavbar.jsx";
import HeroSection from "./components/HeroSection/HeroSection.jsx";
import ExperienceSection from "./components/ExperienceSection/ExperienceSection.jsx";
import PricingSection from "./components/PricingSection/PricingSection.jsx";
import ConciergeSection from "./components/ConciergeSection/ConciergeSection.jsx";
import FoundersSection from "./components/FoundersSection/FoundersSection.jsx";
import EnquiryPopup from "./components/EnquiryPopup/EnquiryPopup.jsx";
import HomeFooter from "./components/HomeFooter/HomeFooter.jsx";
import { apiRequest } from "../../services/api-client.js";
import { PAGES_FUNCTION_ENDPOINTS } from "../../../config/api-endpoints.js";

const HOME_SECTIONS = ["Fleet", "Experience", "Packages", "Enquiry"];
const CALLBACK_REQUEST_KEY = "ren-rental-pending-callback";
const CALLBACK_REQUEST_TTL_MS = 24 * 60 * 60 * 1000;

async function callbackFingerprint(salt, serializedPayload) {
  const bytes = new TextEncoder().encode(
    JSON.stringify([salt, serializedPayload]),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

async function readCallbackRequestState() {
  try {
    const saved = window.sessionStorage.getItem(CALLBACK_REQUEST_KEY);
    if (!saved) return null;
    const state = JSON.parse(saved);
    if (
      typeof state?.requestId === "string" &&
      typeof state.salt === "string" &&
      typeof state.fingerprint === "string" &&
      state.expiresAt > Date.now()
    )
      return state;
    window.sessionStorage.removeItem(CALLBACK_REQUEST_KEY);
    if (
      typeof state?.requestId === "string" &&
      typeof state.payload === "string"
    ) {
      // Upgrade a pending request from the previous UI without retaining raw contact details.
      const salt = crypto.randomUUID();
      const upgraded = {
        requestId: state.requestId,
        salt,
        fingerprint: await callbackFingerprint(salt, state.payload),
        expiresAt: Date.now() + CALLBACK_REQUEST_TTL_MS,
      };
      try {
        window.sessionStorage.setItem(
          CALLBACK_REQUEST_KEY,
          JSON.stringify(upgraded),
        );
      } catch {
        /* The raw payload has been removed. */
      }
      return upgraded;
    }
    return null;
  } catch {
    try {
      window.sessionStorage.removeItem(CALLBACK_REQUEST_KEY);
    } catch {
      /* Storage is unavailable. */
    }
    return null;
  }
}

export default function Home({ onAdminOpen }) {
  const { content, error, retry } = useHomeContent();
  const [activeLink, setActiveLink] = useState("Fleet");
  const [scrolled, setScrolled] = useState(false);
  const [showEnquiryPopup, setShowEnquiryPopup] = useState(false);
  const logoTapsRef = useRef({ start: 0, count: 0 });
  const callbackRequestStateRef = useRef(null);
  const callbackStorageRef = useRef(null);
  useEffect(() => {
    callbackStorageRef.current ??= readCallbackRequestState();
  }, []);

  const heroRef = useRef(null);
  const experienceRef = useRef(null);
  const investmentRef = useRef(null);
  const conciergeRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);

      const sections = [
        { name: "Fleet", ref: heroRef },
        { name: "Experience", ref: experienceRef },
        { name: "Packages", ref: investmentRef },
        { name: "Enquiry", ref: conciergeRef },
      ];

      for (const section of sections) {
        const rect = section.ref.current?.getBoundingClientRect();
        if (!rect) continue;
        if (rect.top <= 150 && rect.bottom > 150) {
          setActiveLink(section.name);
          break;
        }
      }
    };

    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToSection = (sectionName) => {
    const sectionMap = {
      Fleet: heroRef,
      Experience: experienceRef,
      Packages: investmentRef,
      Enquiry: conciergeRef,
    };

    const ref = sectionMap[sectionName];
    ref.current.scrollIntoView({ behavior: "smooth" });
    setActiveLink(sectionName);
  };

  const handleEnquireClick = () => setShowEnquiryPopup(true);
  const handleClosePopup = () => setShowEnquiryPopup(false);

  const handleLogoClick = () => {
    const now = performance.now();
    const taps = logoTapsRef.current;
    if (taps.count === 0 || now - taps.start > 10000) {
      taps.start = now;
      taps.count = 0;
    }

    taps.count += 1;
    if (taps.count === 5) {
      logoTapsRef.current = { start: 0, count: 0 };
      onAdminOpen?.();
    }
  };

  const handleDownloadBrochure = () => {
    const link = document.createElement("a");
    link.href = content.contact.brochureUrl;
    link.download = content.contact.brochureFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleWhatsAppBookingClick = () => {
    window.open(
      `https://wa.me/${content.contact.whatsappCountryCode}${content.contact.phoneNumber}?text=${encodeURIComponent(content.contact.bookingWhatsAppMessage.replaceAll("{vehicleName}", content.hero.vehicleName))}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleCallbackRequest = async ({ travelDate, mobile, name, email }) => {
    const { contact, hero } = content;
    const messageCopy = contact.callbackMessage;
    const message = [
      messageCopy.introduction.replaceAll("{vehicleName}", hero.vehicleName),
      `${messageCopy.travelDatePrefix} ${travelDate}`,
      `${messageCopy.mobilePrefix} ${mobile}`,
      name && `${messageCopy.namePrefix} ${name}`,
      email && `${messageCopy.emailPrefix} ${email}`,
    ]
      .filter(Boolean)
      .join("\n");

    const whatsappUrl = `https://wa.me/${contact.whatsappCountryCode}${contact.phoneNumber}?text=${encodeURIComponent(message)}`;
    let whatsappPopupOpened = false;
    try {
      const whatsappWindow = window.open(whatsappUrl, "_blank");
      if (whatsappWindow) {
        whatsappWindow.opener = null;
        whatsappPopupOpened = true;
      }
    } catch (error) {
      console.error("Could not open WhatsApp:", error);
    }

    const payload = { travelDate, mobile, name, email, source: "callback" };
    const previous =
      callbackRequestStateRef.current ??
      (await (callbackStorageRef.current ??= readCallbackRequestState()));
    const salt =
      previous?.expiresAt > Date.now() ? previous.salt : crypto.randomUUID();
    const fingerprint = await callbackFingerprint(
      salt,
      JSON.stringify(payload),
    );
    const state =
      previous?.expiresAt > Date.now() && previous.fingerprint === fingerprint
        ? previous
        : {
            requestId: crypto.randomUUID(),
            salt,
            fingerprint,
            expiresAt: Date.now() + CALLBACK_REQUEST_TTL_MS,
          };
    const { requestId } = state;
    callbackRequestStateRef.current = state;
    try {
      window.sessionStorage.setItem(
        CALLBACK_REQUEST_KEY,
        JSON.stringify(state),
      );
    } catch {
      // Keep the in-memory request ID if browser storage is unavailable.
    }
    const response = await apiRequest(
      `${PAGES_FUNCTION_ENDPOINTS.inquiries}/callback`,
      {
        method: "POST",
        credentials: "omit",
        expectedStatus: 201,
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ ...payload, requestId }),
      },
    );
    if (
      response?.data?.status !== "RECEIVED" ||
      typeof response.data.emailSent !== "boolean"
    )
      throw new Error("The callback response could not be confirmed.");
    const emailSent = response.data.emailSent;
    if (emailSent) {
      callbackRequestStateRef.current = null;
      callbackStorageRef.current = Promise.resolve(null);
      try {
        window.sessionStorage.removeItem(CALLBACK_REQUEST_KEY);
      } catch {
        // The in-memory request ID is already cleared.
      }
    }
    return {
      emailSent,
      whatsappPopupOpened,
      whatsappUrl,
    };
  };

  const handleInstagramClick = () => {
    window.open(
      "https://www.instagram.com/ren.rental",
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleMailClick = () => {
    window.location.href = "mailto:ren.rental.2026@gmail.com";
  };

  if (error) {
    return (
      <ApiErrorScreen customerFacing error={error} onRetry={retry} blocking />
    );
  }
  if (!content) return <LoadingScreen />;

  return (
    <div className="ed-root">
      <HomeNavbar
        activeLink={activeLink}
        navLinks={HOME_SECTIONS}
        onEnquireClick={handleEnquireClick}
        onLogoClick={handleLogoClick}
        onSectionSelect={scrollToSection}
        scrolled={scrolled}
      />
      <HeroSection
        content={content.hero}
        onBookClick={handleWhatsAppBookingClick}
        onExperienceClick={() => scrollToSection("Experience")}
        sectionRef={heroRef}
      />
      <ExperienceSection content={content} sectionRef={experienceRef} />
      <PricingSection
        content={content}
        onBookClick={handleWhatsAppBookingClick}
        sectionRef={investmentRef}
      />
      <ConciergeSection
        content={content}
        onDownloadBrochure={handleDownloadBrochure}
        onEnquireClick={handleEnquireClick}
        sectionRef={conciergeRef}
      />
      <FoundersSection content={content.founders} />
      <HomeFooter
        onInstagramClick={handleInstagramClick}
        onMailClick={handleMailClick}
        onWhatsAppClick={handleWhatsAppBookingClick}
      />
      <EnquiryPopup
        content={content}
        onClose={handleClosePopup}
        onWhatsAppClick={handleWhatsAppBookingClick}
        open={showEnquiryPopup}
      />
      {content.callbackWidget && (
        <ConciergeWidget
          carName={content.hero.vehicleName}
          copy={content.callbackWidget}
          countryCallingCode={content.contact.countryCallingCode}
          onSubmit={handleCallbackRequest}
        />
      )}
    </div>
  );
}
