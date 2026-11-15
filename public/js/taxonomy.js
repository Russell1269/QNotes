document.addEventListener("DOMContentLoaded", function () {
  const departmentInput = document.getElementById("department");
  const subjectOptions = document.getElementById("subjectOptions");
  if (!departmentInput || !subjectOptions) return;

  async function loadSubjects() {
    subjectOptions.replaceChildren();
    const departmentName = departmentInput.value.trim();
    if (!departmentName) return;

    try {
      const response = await fetch(
        `/api/subjects?department=${encodeURIComponent(departmentName)}`,
      );
      if (!response.ok) throw new Error("Unable to load subjects.");
      const data = await response.json();
      data.subjects.forEach(function (subject) {
        const option = document.createElement("option");
        option.value = subject.name;
        subjectOptions.appendChild(option);
      });
    } catch (error) {
      console.error(error);
    }
  }

  departmentInput.addEventListener("change", loadSubjects);
  loadSubjects();
});
