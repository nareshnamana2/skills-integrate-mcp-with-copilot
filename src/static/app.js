document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const signupContainer = document.getElementById("signup-container");
  const messageDiv = document.getElementById("message");
  const adminUserButton = document.getElementById("admin-user-button");
  const adminLogoutButton = document.getElementById("admin-logout-button");
  const loginModal = document.getElementById("login-modal");
  const loginForm = document.getElementById("login-form");
  const loginCancelButton = document.getElementById("login-cancel-button");
  const loginMessage = document.getElementById("login-message");

  let isTeacher = false;
  let teacherToken = localStorage.getItem("teacherToken");

  function showMessage(message, className) {
    messageDiv.textContent = message;
    messageDiv.className = className;
    messageDiv.classList.remove("hidden");
    setTimeout(() => messageDiv.classList.add("hidden"), 5000);
  }

  function updateAdminControls() {
    signupContainer.classList.toggle("hidden", !isTeacher);
    adminLogoutButton.classList.toggle("hidden", !isTeacher);
    adminUserButton.classList.toggle("hidden", isTeacher);
    adminUserButton.title = isTeacher ? "Teacher logged in" : "Teacher login";
  }

  async function verifyTeacher() {
    if (!teacherToken) {
      isTeacher = false;
      updateAdminControls();
      fetchActivities();
      return;
    }

    try {
      const response = await fetch("/auth/verify", {
        headers: { "X-Teacher-Token": teacherToken },
      });
      isTeacher = response.ok;
    } catch (error) {
      isTeacher = false;
    }

    if (!isTeacher) {
      localStorage.removeItem("teacherToken");
      teacherToken = null;
    }
    updateAdminControls();
    fetchActivities();
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();
      activitiesList.innerHTML = "";
      activitySelect.innerHTML =
        '<option value="">-- Select an activity --</option>';

      Object.entries(activities).forEach(([name, details]) => {
        const spotsLeft =
          details.max_participants - details.participants.length;
        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
                <h5>Participants:</h5>
                <ul class="participants-list">
                  ${details.participants
                    .map(
                      (email) =>
                        `<li><span class="participant-email">${email}</span>${
                          isTeacher
                            ? `<button class="delete-btn" type="button" data-activity="${name}" data-email="${email}" aria-label="Unregister ${email}">X</button>`
                            : ""
                        }</li>`
                    )
                    .join("")}
                </ul>
              </div>`
            : "<p><em>No participants yet</em></p>";

        const registerButton = isTeacher
          ? `<button class="register-student-btn" type="button" data-activity="${name}">Register student</button>`
          : "";

        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";
        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          ${registerButton}
          <div class="participants-container">${participantsHTML}</div>
        `;
        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
      document.querySelectorAll(".register-student-btn").forEach((button) => {
        button.addEventListener("click", () => {
          activitySelect.value = button.dataset.activity;
          signupContainer.classList.remove("hidden");
          signupContainer.scrollIntoView({ behavior: "smooth" });
          document.getElementById("email").focus();
        });
      });
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function handleUnregister(event) {
    if (!isTeacher || !teacherToken) return;

    const button = event.currentTarget;
    const activity = button.dataset.activity;
    const email = button.dataset.email;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: { "X-Teacher-Token": teacherToken },
        }
      );
      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to unregister. Please try again.", "error");
      console.error("Error unregistering:", error);
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!isTeacher || !teacherToken) {
      showMessage("Teacher authentication required", "error");
      return;
    }

    const email = document.getElementById("email").value;
    const activity = activitySelect.value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          headers: { "X-Teacher-Token": teacherToken },
        }
      );
      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");
        signupForm.reset();
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to register student. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  adminUserButton.addEventListener("click", () => {
    loginModal.classList.remove("hidden");
    document.getElementById("teacher-username").focus();
  });

  loginCancelButton.addEventListener("click", () => {
    loginModal.classList.add("hidden");
    loginMessage.classList.add("hidden");
    loginForm.reset();
  });

  loginModal.addEventListener("click", (event) => {
    if (event.target === loginModal) {
      loginModal.classList.add("hidden");
    }
  });

  loginForm.onsubmit = async (event) => {
    event.preventDefault();
    const username = document.getElementById("teacher-username").value;
    const password = document.getElementById("teacher-password").value;

    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();

      if (!response.ok) {
        loginMessage.textContent = result.detail || "Login failed";
        loginMessage.classList.remove("hidden");
        return;
      }

      teacherToken = result.token;
      localStorage.setItem("teacherToken", teacherToken);
      isTeacher = true;
      updateAdminControls();
      loginModal.classList.add("hidden");
      loginMessage.classList.add("hidden");
      loginForm.reset();
      fetchActivities();
    } catch (error) {
      loginMessage.textContent = "Unable to log in. Please try again.";
      loginMessage.classList.remove("hidden");
    }
  };

  adminLogoutButton.addEventListener("click", async () => {
    try {
      await fetch("/auth/logout", {
        method: "POST",
        headers: teacherToken ? { "X-Teacher-Token": teacherToken } : {},
      });
    } finally {
      localStorage.removeItem("teacherToken");
      teacherToken = null;
      isTeacher = false;
      signupContainer.classList.add("hidden");
      updateAdminControls();
      fetchActivities();
    }
  });

  verifyTeacher();
});
