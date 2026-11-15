(() => {
  "use strict";

  const forms = document.querySelectorAll("form");

  forms.forEach((form) => {
    form.addEventListener("submit", (event) => {
      if (event.defaultPrevented) return;

      if (
        form.classList.contains("needs-validation") &&
        !form.checkValidity()
      ) {
        event.preventDefault();
        event.stopPropagation();
        form.classList.add("was-validated");
        return;
      }

      if (form.classList.contains("needs-validation")) {
        form.classList.add("was-validated");
      }

      if (form.method.toUpperCase() !== "POST") return;

      const submitter =
        event.submitter ||
        form.querySelector(
          'button[type="submit"], button:not([type]), input[type="submit"]',
        );
      if (!submitter || submitter.disabled) return;

      form.setAttribute("aria-busy", "true");
      submitter.disabled = true;

      if (submitter instanceof HTMLButtonElement) {
        const spinner = document.createElement("span");
        spinner.className = "spinner-border spinner-border-sm me-2";
        spinner.setAttribute("aria-hidden", "true");
        submitter.replaceChildren(
          spinner,
          document.createTextNode("Submitting..."),
        );
      } else {
        submitter.value = "Submitting...";
      }

      const status = document.createElement("span");
      status.className = "visually-hidden";
      status.setAttribute("role", "status");
      status.textContent = "Submitting form.";
      form.append(status);
    });
  });
})();