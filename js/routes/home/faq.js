import { h } from "../../dom.js";
import { config, siteUrl } from "../../config.js";
import { createText } from "../../components/text.js";
import { socialLinks } from "../../layouts/nav-data.js";
import { createRevealSection, createSectionHeader } from "./section-shell.js";

const styles = {
  faq: "faq-faq",
  list: "faq-list",
  item: "faq-item",
  question: "faq-question",
  answer: "faq-answer",
};

const contactAnswer = [
  "Email ",
  h("a", { href: `mailto:${config.email}` }, config.email),
  ", use the ",
  h("a", { href: siteUrl("contact/") }, "contact page"),
  ", or connect on ",
  socialLinks.map((link, index) => [
    index === socialLinks.length - 1 ? " or " : index === 0 ? "" : ", ",
    h("a", { href: link.url }, link.label),
  ]),
  ".",
];

const entries = [
  {
    question: "Who is Sumit Sharma?",
    answer:
      "Sumit Sharma is a cybersecurity and networking student at Lincoln International College in Kathmandu, Nepal. He is studying for a Bachelor of Computer Science Cyber Security and Network Technology (Hons) degree and is building practical skills in network defense, Linux, and identity and access management.",
  },
  {
    question: "What does Sumit Sharma study?",
    answer:
      "Sumit is an undergraduate at Lincoln International College in Kathmandu, enrolled in the Bachelor of Computer Science Cyber Security and Network Technology (Hons) program since November 2025. His coursework covers networks and systems, Linux and Windows Server administration, programming, databases, security, maths, and statistics.",
  },
  {
    question: "What are Sumit Sharma's technical skills?",
    answer:
      "Sumit programs in Python, C++, and C, and uses Kali Linux, Parrot Security OS, Wireshark, Nmap, and Cisco Packet Tracer for networking and security labs. His identity and access management skills include RBAC, ABAC, SSO, MFA, OAuth 2.0, OpenID Connect, Active Directory, LDAP, Microsoft Entra ID, Microsoft Azure, Okta, CyberArk, Auth0, and JumpCloud.",
  },
  {
    question: "What is Sumit Sharma's career goal?",
    answer:
      "Sumit aims to become an Identity and Access Management (IAM) professional. In that role he wants to control who can access what, review sign-ins, and keep systems secure.",
  },
  {
    question: "How can I contact Sumit Sharma?",
    answer: contactAnswer,
  },
];

function createFaqContent(api) {
  const header = createSectionHeader({
    titleId: api.titleId,
    title: "FAQ",
    description: "Quick answers about my background, skills, and goals.",
    api,
  });

  const answers = [];
  const listEl = h(
    "dl",
    { class: styles.list },
    entries.map((entry, index) => {
      const answer = createText({
        as: "dd",
        className: styles.answer,
        children: entry.answer,
      });
      answers.push(answer);
      return h(
        "div",
        {
          class: styles.item,
          "data-visible": "false",
          style: { transitionDelay: `${index * 60}ms` },
        },
        h("dt", { class: styles.question }, entry.question),
        answer.el,
      );
    }),
  );

  const fragment = document.createDocumentFragment();
  fragment.append(header.el, listEl);

  return {
    el: fragment,
    className: styles.faq,
    destroy() {
      header.destroy();
      answers.forEach((answer) => answer.destroy());
    },
  };
}

// RevealSection wrapper (className known before children build).
export function createFaqSection({ id }) {
  let built = null;
  const reveal = createRevealSection({
    id,
    className: styles.faq,
    children(api) {
      built = createFaqContent(api);
      return built;
    },
  });
  return {
    el: reveal.el,
    setVisible: (v) => reveal.setVisible(v),
    destroy: () => reveal.destroy(),
  };
}
