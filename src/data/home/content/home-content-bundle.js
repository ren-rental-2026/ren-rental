/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import featureCards from "./feature-cards.json";
import policyNotes from "./policy-notes.json";
import plans from "./plans.json";
import founders from "./founders.json";
import hero from "./hero.json";
import experienceSection from "./experience-section.json";
import plansSection from "./plans-section.json";
import conciergeSection from "./concierge-section.json";
import contact from "./contact.json";
import enquiryPopup from "./enquiry-popup.json";
import callbackWidget from "./callback-widget.json";

export const homeContent = {
  schemaVersion: 1,
  content: {
    ...featureCards,
    ...policyNotes,
    ...plans,
    ...founders,
    ...hero,
    ...experienceSection,
    ...plansSection,
    ...conciergeSection,
    ...contact,
    ...enquiryPopup,
    ...callbackWidget,
  },
};

export default homeContent;
