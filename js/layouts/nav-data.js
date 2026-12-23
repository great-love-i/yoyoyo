import { config, sitePath } from "../config.js";

export const navLinks = [
  {
    label: "About",
    pathname: sitePath("#about"),
  },
  {
    label: "Tech stack",
    pathname: sitePath("#stack"),
  },
  {
    label: "Education",
    pathname: sitePath("#education"),
  },
  {
    label: "Experience",
    pathname: sitePath("#experience"),
  },
  {
    label: "FAQ",
    pathname: sitePath("#faq"),
  },
  {
    label: "Contact",
    pathname: sitePath("#home-contact"),
  },
];

export const socialLinks = [
  {
    label: "GitHub",
    url: `https://github.com/${config.github}`,
    icon: "github",
  },
  {
    label: "LinkedIn",
    url: `https://www.linkedin.com/in/${config.linkedin}`,
    icon: "linkedin",
  },
  {
    label: "Instagram",
    url: `https://www.instagram.com/${config.instagram}`,
    icon: "instagram",
  },
];
