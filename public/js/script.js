function toggleEditMode(answerId) {
  const viewMode = document.getElementById(`view-mode-${answerId}`);
  const editMode = document.getElementById(`edit-mode-${answerId}`);

  if (viewMode && editMode) {
    // Bootstrap এর d-none ক্লাস টগল করে হাইড এবং শো করানো হচ্ছে
    viewMode.classList.toggle("d-none");
    editMode.classList.toggle("d-none");
  }
}

// function openReportModal(targetId, reportOnType) {
//   document.getElementById("reportTargetId").value = targetId;
//   document.getElementById("reportOnType").value = reportOnType;

//   const reportModal = new bootstrap.Modal(
//     document.getElementById("reportItemModal"),
//   );
//   reportModal.show();
// }

// document.querySelectorAll(".js-open-report-modal").forEach((button) => {
//   button.addEventListener("click", () => {
//     openReportModal(button.dataset.targetId, button.dataset.reportOn);
//   });
// });

const reportModalE1 = document.getElementById("reportItemModal");

if (reportModalE1) {
  reportModalE1.addEventListener("show.bs.modal", (event) => {
    const button = event.relatedTarget;
    const targetId = button.getAttribute("data-target-id");
    const reportOnType = button.getAttribute("data-report-type");

    document.getElementById("reportTargetId").value = targetId;
    document.getElementById("reportOnType").value = reportOnType;
  });
}

//vote
async function submitVote(questionId, answerId, voteType) {
  try {
    const csrfToken = document
      .querySelector('meta[name="csrf-token"]')
      ?.getAttribute("content");
    // 1. Send the POST request to your backend route
    const response = await fetch(
      `/question/${questionId}/answer/${answerId}/vote`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken || "",
        },
        body: JSON.stringify({ voteType: voteType }), // Matches 'voteType' extracted in your backend
      },
    );

    // 2. Handle Authentication errors (if your isLoggedIn middleware intercepts)
    if (response.status === 401) {
      alert("Please log in to cast your vote!");
      return;
    }

    if (!response.ok) {
      throw new Error("Network response was not ok");
    }

    const data = await response.json();

    if (data.success) {
      // 3. Dynamically update text contents with response data
      document.getElementById(`vote-pct-${answerId}`).innerText =
        `${data.percentage}%`;
      document.getElementById(`vote-total-${answerId}`).innerText =
        data.totalVotes;

      // 4. Update button states/styles depending on what userVote is active
      const yesBtn = document.getElementById(`btn-yes-${answerId}`);
      const noBtn = document.getElementById(`btn-no-${answerId}`);

      if (data.userVote === "yes") {
        // Toggle Yes Active, Clear No
        yesBtn.classList.replace("btn-outline-success", "btn-success");
        noBtn.classList.replace("btn-danger", "btn-outline-danger");
      } else if (data.userVote === "no") {
        // Toggle No Active, Clear Yes
        noBtn.classList.replace("btn-outline-danger", "btn-danger");
        yesBtn.classList.replace("btn-success", "btn-outline-success");
      } else {
        // userVote is empty string '' (User un-toggled their vote entirely)
        yesBtn.classList.replace("btn-success", "btn-outline-success");
        noBtn.classList.replace("btn-danger", "btn-outline-danger");
      }
    } else {
      alert(data.message || "Could not save your vote.");
    }
  } catch (error) {
    console.error("Voting Error:", error);
    alert("Something went wrong while submitting your vote.");
  }
}

function changeMainImage(thumbnail) {
  const mainImg = document.getElementById("mainQuestionImage");
  const mainLink = document.getElementById("mainImageLink");
  const activeWrapper = thumbnail && thumbnail.closest(".thumbnail-wrapper");

  if (!thumbnail || !mainImg || !activeWrapper) {
    console.error("Question image gallery is missing a required element.");
    return;
  }

  mainImg.src = thumbnail.src;
  if (mainLink) mainLink.href = thumbnail.src;

  document.querySelectorAll(".thumbnail-wrapper").forEach((wrapper) => {
    const isActive = wrapper === activeWrapper;
    wrapper.classList.toggle("border-primary", isActive);
    wrapper.classList.toggle("border-2", isActive);
    wrapper.setAttribute("aria-pressed", String(isActive));
  });
}

function changeAnsPreview(thumbElement, answerId) {
  const thumbnail = thumbElement && thumbElement.querySelector("img");
  const mainImage = document.getElementById(`mainAnsImg-${answerId}`);
  const fullImageLink = document.getElementById(`viewFullBtn-${answerId}`);

  if (!thumbnail || !mainImage || !fullImageLink) {
    console.error("Answer image gallery is missing a required element.");
    return;
  }

  mainImage.src = thumbnail.src;
  fullImageLink.href = thumbnail.src;

  const parentContainer = thumbElement.parentElement;
  parentContainer.querySelectorAll(".answer-thumbnail").forEach((wrapper) => {
    const isActive = wrapper === thumbElement;
    wrapper.classList.toggle("border-primary", isActive);
    wrapper.classList.toggle("border-2", isActive);
    wrapper.setAttribute("aria-pressed", String(isActive));
  });
}

const documentFileInput = document.getElementById("fileUrl");
if (documentFileInput) {
  documentFileInput.addEventListener("change", (event) =>
    validateSize(event, 5),
  );
}

const imageFileInput = document.getElementById("imageUrl");
if (imageFileInput) {
  imageFileInput.addEventListener("change", (event) => validateSize(event, 15));
}

function validateSize(event, maxMB) {
  const maxBytes = maxMB * 1024 * 1024;
  const files = event.target.files;

  for (let file of files) {
    if (file.size > maxBytes) {
      alert(`"${file.name}" is too large! Maximum limit is ${maxMB} MB.`);
      event.target.value = "";
      break;
    }
  }
}
