import "./style.css";

const sectionLabel = document.querySelector<HTMLElement>("#section-label");
const sectionText = document.querySelector<HTMLElement>("#section-text");
const navItems = document.querySelectorAll<HTMLButtonElement>(".nav-item");

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    navItems.forEach((other) => other.classList.remove("is-active"));
    item.classList.add("is-active");

    const section = item.dataset.section ?? "Check";
    if (sectionLabel) {
      sectionLabel.textContent = section;
    }
    if (sectionText) {
      sectionText.textContent = `The ${section} workspace will appear here.`;
    }
  });
});
