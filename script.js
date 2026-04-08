// In-memory stores backed by localStorage (ready for future DB migration)
const journals = [];
const templates = [];

let journalIdCounter = 1;
let templateIdCounter = 1;

const STORAGE_KEYS = {
  journals: "rceu13_journals",
  templates: "rceu13_templates",
  journalIdCounter: "rceu13_journalIdCounter",
  templateIdCounter: "rceu13_templateIdCounter",
  sectionNotifications: "rceu13_sectionNotifications",
  userPassword: "rceu13_userPassword",
  userSettings: "rceu13_userSettings",
};

function getStoredPassword() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.userPassword);
    if (!raw) return "123";
    return raw;
  } catch (e) {
    return "123";
  }
}

function setStoredPassword(newPassword) {
  try {
    localStorage.setItem(STORAGE_KEYS.userPassword, newPassword || "123");
  } catch (e) {}
}

function getUserSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.userSettings);
    return raw ? JSON.parse(raw) : { darkMode: true, profiles: {} };
  } catch (e) {
    return { darkMode: true, profiles: {} };
  }
}

function saveUserSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEYS.userSettings, JSON.stringify(settings));
  } catch (e) {}
}

function getSectionNotifications() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sectionNotifications);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveSectionNotifications(counts) {
  try {
    localStorage.setItem(STORAGE_KEYS.sectionNotifications, JSON.stringify(counts));
  } catch (e) {}
}

function incrementSectionNotification(sectionFor) {
  if (!sectionFor) return;
  const key = sectionFor.toUpperCase();
  const counts = getSectionNotifications();
  counts[key] = (counts[key] || 0) + 1;
  saveSectionNotifications(counts);
  updateNavBadges();
}

function clearSectionNotification(sectionId) {
  const key = sectionId.replace("-section", "").toUpperCase();
  const counts = getSectionNotifications();
  if (counts[key]) {
    counts[key] = 0;
    saveSectionNotifications(counts);
    updateNavBadges();
  }
}

function getSectionNotificationCount(sectionId) {
  if (!sectionId || sectionId === "admin-section") return 0;
  const key = sectionId.replace("-section", "").toUpperCase();
  const counts = getSectionNotifications();
  return counts[key] || 0;
}

function showNewMemoBanner(count) {
  const banner = document.getElementById("new-memo-banner");
  const textEl = banner?.querySelector(".new-memo-banner-text");
  const closeBtn = banner?.querySelector(".new-memo-banner-close");
  if (!banner || !textEl) return;
  const msg = count === 1
    ? "You have 1 new memo to review."
    : `You have ${count} new memos to review.`;
  textEl.textContent = msg;
  banner.classList.remove("hidden");

  const hide = () => {
    banner.classList.add("hidden");
  };
  closeBtn?.replaceWith(closeBtn.cloneNode(true));
  banner.querySelector(".new-memo-banner-close")?.addEventListener("click", hide);
  clearTimeout(showNewMemoBanner._timer);
  showNewMemoBanner._timer = setTimeout(hide, 8000);
}

function updateNavBadges() {
  const counts = getSectionNotifications();
  const sections = ["logistics", "radio", "training", "rfocs", "operation", "finance", "rims"];
  sections.forEach((id) => {
    const el = document.getElementById(`nav-badge-${id}`);
    if (!el) return;
    const count = counts[id.toUpperCase()] || 0;
    if (count > 0) {
      el.textContent = count > 99 ? "99+" : count;
      el.classList.add("visible");
    } else {
      el.textContent = "";
      el.classList.remove("visible");
    }
  });
}

function loadFromStorage() {
  try {
    const j = localStorage.getItem(STORAGE_KEYS.journals);
    if (j) {
      const parsed = JSON.parse(j);
      journals.length = 0;
      journals.push(...parsed);
    }
    const t = localStorage.getItem(STORAGE_KEYS.templates);
    if (t) {
      const parsed = JSON.parse(t);
      templates.length = 0;
      templates.push(...parsed);
    }
    const jc = localStorage.getItem(STORAGE_KEYS.journalIdCounter);
    if (jc) journalIdCounter = Math.max(1, parseInt(jc, 10));
    const tc = localStorage.getItem(STORAGE_KEYS.templateIdCounter);
    if (tc) templateIdCounter = Math.max(1, parseInt(tc, 10));
  } catch (e) {
    console.warn("Failed to load from localStorage:", e);
  }
}

function saveJournalsToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.journals, JSON.stringify(journals));
    localStorage.setItem(STORAGE_KEYS.journalIdCounter, String(journalIdCounter));
  } catch (e) {
    console.warn("Failed to save journals to localStorage:", e);
  }
}

function saveTemplatesToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.templates, JSON.stringify(templates));
    localStorage.setItem(STORAGE_KEYS.templateIdCounter, String(templateIdCounter));
  } catch (e) {
    console.warn("Failed to save templates to localStorage:", e);
  }
}

function openFileDoc(attachment) {
  if (!attachment || !attachment.fileData) return;
  window.open(attachment.fileData, "_blank");
}

function getJournalAttachments(journal) {
  if (!journal) return [];
  if (Array.isArray(journal.attachments) && journal.attachments.length > 0) {
    return journal.attachments;
  }
  if (journal.name || journal.fileData || journal.preview) {
    return [{
      name: journal.name || "",
      fileData: journal.fileData || null,
      preview: journal.preview || null,
      isImage: !!journal.isImage,
      mimeType: journal.mimeType || "",
    }];
  }
  return [];
}

function getJournalDisplayName(journal) {
  const atts = getJournalAttachments(journal);
  if (atts.length === 0) return "—";
  if (atts.length === 1) return atts[0].name || "—";
  return atts.length + " files";
}

function showEditJournalModal(journal) {
  let modal = document.getElementById("edit-journal-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "edit-journal-modal";
    modal.className = "edit-journal-overlay hidden";
    modal.innerHTML = `
      <div class="edit-journal-card">
        <h3>Edit Memorandum</h3>
        <form id="edit-journal-form">
          <div class="field-group">
            <label for="edit-from">From</label>
            <input id="edit-from" class="input" type="text" />
          </div>
          <div class="field-group">
            <label for="edit-for">To</label>
            <select id="edit-for" class="input">
              <option value="ADMIN">ADMIN</option>
              <option value="LOGISTICS">LOGISTICS</option>
              <option value="RADIO">RADIO</option>
              <option value="TRAINING">TRAINING</option>
              <option value="RFOCS">RFOCS</option>
              <option value="OPERATION">OPERATION</option>
              <option value="FINANCE">FINANCE</option>
              <option value="RIMS">RIMS</option>
            </select>
          </div>
          <div class="field-group">
            <label for="edit-subject">Subject</label>
            <input id="edit-subject" class="input" type="text" />
          </div>
          <div class="field-group">
            <label for="edit-memo-type">Memo Type</label>
            <select id="edit-memo-type" class="input">
              <option value="">Select memo type</option>
              <option value="For dissemination">For dissemination</option>
              <option value="For information">For information</option>
              <option value="Conference">Conference</option>
              <option value="Request">Request</option>
              <option value="Other matters">Other matters</option>
            </select>
          </div>
          <div class="field-group">
            <label for="edit-unit-type">Source</label>
            <select id="edit-unit-type" class="input">
              <option value="">Select source</option>
              <option value="NHQ">NHQ</option>
              <option value="PRO">PRO</option>
            </select>
          </div>
          <div class="field-group">
            <label for="edit-date">Date</label>
            <input id="edit-date" class="input" type="date" />
          </div>
          <div class="field-group">
            <label>Attached files</label>
            <div id="edit-attachments-list" class="edit-attachments-list"></div>
            <button type="button" class="btn edit-add-file-btn" id="edit-add-file-btn">+ Add file</button>
          </div>
          <div class="edit-journal-actions">
            <button type="button" class="btn edit-cancel-btn">Cancel</button>
            <button type="submit" class="btn primary">Save</button>
          </div>
        </form>
      </div>
    `;
    const close = () => modal.classList.add("hidden");
    modal.querySelector(".edit-cancel-btn").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    modal.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const target = modal._journal;
      if (target) {
        target.from = document.getElementById("edit-from").value.trim();
        target.for = document.getElementById("edit-for").value.trim();
        target.subject = document.getElementById("edit-subject").value.trim();
        target.memoType = document.getElementById("edit-memo-type").value || "";
        target.unitType = document.getElementById("edit-unit-type").value || "";
        target.date = document.getElementById("edit-date").value.trim();
        saveJournalsToStorage();
        renderJournalStatus();
      }
      close();
    });
    const addBtn = modal.querySelector("#edit-add-file-btn");
    if (addBtn) addBtn.addEventListener("click", () => {
      const j = modal._journal;
      if (!j) return;
      if (!_editModalFileInput) {
        _editModalFileInput = document.createElement("input");
        _editModalFileInput.type = "file";
        _editModalFileInput.multiple = true;
        _editModalFileInput.style.display = "none";
        _editModalFileInput.addEventListener("change", () => {
          const files = _editModalFileInput.files;
          const target = _editModalFileInput._journal;
          if (!target || !files || files.length === 0) return;
          if (!Array.isArray(target.attachments)) {
            target.attachments = getJournalAttachments(target);
          }
          let done = 0;
          Array.from(files).forEach((file) => {
            const reader = new FileReader();
            reader.onload = () => {
              const isImage = file.type.startsWith("image/");
              target.attachments.push({
                name: file.name,
                fileData: isImage ? null : reader.result,
                preview: isImage ? reader.result : null,
                isImage,
                mimeType: file.type,
              });
              target.uploadedAt = new Date().toISOString();
              if (target.attachments.length === 1) target.name = file.name;
              done++;
              if (done === files.length) {
                saveJournalsToStorage();
                renderJournalStatus();
                fillEditAttachmentsList(modal, target);
              }
            };
            reader.readAsDataURL(file);
          });
          _editModalFileInput.value = "";
        });
        document.body.appendChild(_editModalFileInput);
      }
      _editModalFileInput._journal = j;
      _editModalFileInput.click();
    });
    document.body.appendChild(modal);
  }
  if (!Array.isArray(journal.attachments)) {
    journal.attachments = getJournalAttachments(journal);
  }
  modal._journal = journal;
  document.getElementById("edit-from").value = journal.from || "";
  document.getElementById("edit-for").value = journal.for || "";
  document.getElementById("edit-subject").value = journal.subject || "";
  const memoTypeEl = document.getElementById("edit-memo-type");
  if (memoTypeEl) memoTypeEl.value = journal.memoType || "";
  document.getElementById("edit-date").value = journal.date || "";
  const unitTypeEl = document.getElementById("edit-unit-type");
  if (unitTypeEl) unitTypeEl.value = journal.unitType || "";
  fillEditAttachmentsList(modal, journal);
  modal.classList.remove("hidden");
}

let _editModalFileInput = null;

function fillEditAttachmentsList(modal, journal) {
  const listEl = modal.querySelector("#edit-attachments-list");
  if (!listEl) return;
  const atts = Array.isArray(journal.attachments) ? journal.attachments : getJournalAttachments(journal);
  if (!Array.isArray(journal.attachments)) journal.attachments = atts;
  listEl.innerHTML = "";
  if (atts.length === 0) {
    const empty = document.createElement("div");
    empty.className = "edit-attachments-empty";
    empty.textContent = "No files attached.";
    listEl.appendChild(empty);
    return;
  }
  atts.forEach((att, index) => {
    const row = document.createElement("div");
    row.className = "edit-attachment-item";
    const thumbWrap = document.createElement("div");
    thumbWrap.className = "edit-attachment-thumb";
    if (att.preview && att.isImage) {
      const img = document.createElement("img");
      img.src = att.preview;
      img.alt = att.name || "";
      img.className = "edit-attachment-thumb-img";
      thumbWrap.appendChild(img);
    } else {
      thumbWrap.textContent = "📄";
    }
    row.appendChild(thumbWrap);
    const nameSpan = document.createElement("span");
    nameSpan.className = "edit-attachment-name";
    nameSpan.textContent = att.name || "—";
    nameSpan.title = att.name || "—";
    row.appendChild(nameSpan);
    const actions = document.createElement("div");
    actions.className = "edit-attachment-actions";
    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "edit-attachment-open";
    openBtn.textContent = "Open";
    openBtn.addEventListener("click", () => {
      if (att.preview && att.isImage) {
        showImageView(att.preview, att.name);
      } else if (att.fileData) {
        window.open(att.fileData, "_blank");
      }
    });
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "edit-attachment-remove";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", () => {
      if (!window.confirm("Are you sure you want to remove this file from the memorandum?")) {
        return;
      }
      if (!Array.isArray(journal.attachments)) {
        journal.attachments = getJournalAttachments(journal);
      }
      journal.attachments.splice(index, 1);
      saveJournalsToStorage();
      renderJournalStatus();
      fillEditAttachmentsList(modal, journal);
    });
    actions.appendChild(openBtn);
    actions.appendChild(removeBtn);
    row.appendChild(actions);
    // Make the whole row clickable to view
    row.addEventListener("click", (e) => {
      // Avoid double-handling when clicking buttons
      if ((e.target instanceof HTMLElement) && e.target.tagName === "BUTTON") return;
      if (att.preview && att.isImage) {
        showImageView(att.preview, att.name);
      } else if (att.fileData) {
        window.open(att.fileData, "_blank");
      }
    });
    listEl.appendChild(row);
  });
}

function showViewJournalModal(journal, options = {}) {
  let modal = document.getElementById("view-journal-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "view-journal-modal";
    modal.className = "edit-journal-overlay view-journal-overlay hidden";
    modal.innerHTML = `
      <div class="view-journal-card">
        <h3>Memorandum Details</h3>
        <div class="view-journal-body">
          <div class="view-detail-row"><span class="view-label">From:</span> <span id="view-from"></span></div>
          <div class="view-detail-row"><span class="view-label">To:</span> <span id="view-for"></span></div>
          <div class="view-detail-row"><span class="view-label">Subject:</span> <span id="view-subject"></span></div>
          <div class="view-detail-row"><span class="view-label">Memo Type:</span> <span id="view-memo-type"></span></div>
          <div class="view-detail-row"><span class="view-label">Source:</span> <span id="view-unit-type"></span></div>
          <div class="view-detail-row"><span class="view-label">Date:</span> <span id="view-date"></span></div>
          <div class="view-detail-row view-detail-row-full"><span class="view-label">File:</span> <span id="view-filename"></span></div>
          <div class="view-journal-preview view-preview-tiles" id="view-preview"></div>
        </div>
        <div class="edit-journal-actions">
          <button type="button" class="btn edit-cancel-btn">Close</button>
          <button type="button" class="btn primary" id="view-mark-complete-btn" style="display:none">Mark Complied</button>
        </div>
      </div>
    `;
    const close = () => modal.classList.add("hidden");
    modal.querySelector(".edit-cancel-btn").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.body.appendChild(modal);
  }
  modal._journal = journal;
  document.getElementById("view-from").textContent = journal.from || "—";
  document.getElementById("view-for").textContent = journal.for || "—";
  document.getElementById("view-subject").textContent = journal.subject || "—";
  document.getElementById("view-memo-type").textContent = journal.memoType || "—";
  document.getElementById("view-unit-type").textContent = journal.unitType || "—";
  document.getElementById("view-date").textContent = journal.date || "—";
  const atts = getJournalAttachments(journal);
  document.getElementById("view-filename").textContent = atts.length === 1 ? (atts[0].name || "—") : atts.length + " files";
  const markCompleteBtn = document.getElementById("view-mark-complete-btn");
  if (markCompleteBtn) {
    if (options.hideActions || options.readOnly) {
      markCompleteBtn.style.display = "none";
    } else if (journal.status === "pending") {
      markCompleteBtn.style.display = "";
      markCompleteBtn.onclick = () => {
        journal.status = "completed";
        saveJournalsToStorage();
        renderJournalStatus();
        modal.classList.add("hidden");
      };
    } else {
      markCompleteBtn.style.display = "none";
    }
  }
  fillViewModalAttachedAndPreview(modal, journal);
  modal.classList.remove("hidden");
}

function refreshViewModalContent(journal) {
  const modal = document.getElementById("view-journal-modal");
  if (!modal || !modal._journal || modal._journal !== journal) return;
  modal._journal = journal;
  const atts = getJournalAttachments(journal);
  document.getElementById("view-filename").textContent = atts.length === 1 ? (atts[0].name || "—") : atts.length + " files";
  fillViewModalAttachedAndPreview(modal, journal);
}

function fillViewModalAttachedAndPreview(modal, journal) {
  const atts = getJournalAttachments(journal);
  const previewEl = document.getElementById("view-preview");
  if (!previewEl) return;
  previewEl.innerHTML = "";
  if (atts.length === 0) {
    previewEl.classList.add("hidden");
  } else {
    previewEl.classList.remove("hidden");
    atts.forEach((att, index) => {
      const block = document.createElement("div");
      block.className = "view-preview-tile";
      const label = document.createElement("div");
      label.className = "view-preview-file-label";
      label.textContent = att.name || "—";
      label.title = att.name || "—";
      block.appendChild(label);
      if (att.preview && att.isImage) {
        const imgWrap = document.createElement("div");
        imgWrap.className = "view-preview-tile-thumb";
        const img = document.createElement("img");
        img.src = att.preview;
        img.alt = att.name || "";
        img.className = "view-preview-img";
        imgWrap.appendChild(img);
        block.appendChild(imgWrap);
      } else if (att.fileData) {
        const iconWrap = document.createElement("div");
        iconWrap.className = "view-preview-tile-thumb";
        iconWrap.textContent = "📄";
        block.appendChild(iconWrap);
      }
      block.addEventListener("click", () => {
        if (att.preview && att.isImage) {
          showImageView(att.preview, att.name);
        } else if (att.fileData) {
          window.open(att.fileData, "_blank");
        }
      });
      previewEl.appendChild(block);
    });
  }
}

let _updateFileInput = null;
function triggerUpdateFile(journal) {
  if (!_updateFileInput) {
    _updateFileInput = document.createElement("input");
    _updateFileInput.type = "file";
    _updateFileInput.multiple = true;
    _updateFileInput.style.display = "none";
    _updateFileInput.addEventListener("change", () => {
      const files = _updateFileInput.files;
      const target = _updateFileInput._journal;
      if (!target || !files || files.length === 0) return;
      if (!Array.isArray(target.attachments)) {
        target.attachments = getJournalAttachments(target);
      }
      let done = 0;
      Array.from(files).forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          const isImage = file.type.startsWith("image/");
          target.attachments.push({
            name: file.name,
            fileData: isImage ? null : reader.result,
            preview: isImage ? reader.result : null,
            isImage,
            mimeType: file.type,
          });
          target.uploadedAt = new Date().toISOString();
          if (target.attachments.length === 1) target.name = file.name;
          done++;
          if (done === files.length) {
            saveJournalsToStorage();
            renderJournalStatus();
          }
        };
        reader.readAsDataURL(file);
      });
      _updateFileInput.value = "";
    });
    document.body.appendChild(_updateFileInput);
  }
  _updateFileInput._journal = journal;
  _updateFileInput.accept = "*/*";
  _updateFileInput.click();
}

function showImageView(src, alt) {
  let overlay = document.getElementById("image-view-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "image-view-overlay";
    overlay.className = "image-view-overlay hidden";
    overlay.innerHTML = `
      <button type="button" class="image-view-close" aria-label="Close">×</button>
      <div class="image-view-content"><img src="" alt="" /></div>
    `;
    const close = () => overlay.classList.add("hidden");
    overlay.querySelector(".image-view-close").addEventListener("click", close);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });
    document.addEventListener("keydown", function escHandler(e) {
      if (e.key === "Escape" && !overlay.classList.contains("hidden")) {
        close();
      }
    });
    document.body.appendChild(overlay);
  }
  const img = overlay.querySelector("img");
  img.src = src;
  img.alt = alt || "";
  overlay.classList.remove("hidden");
}

function setupLogin() {
  const loginScreen = document.getElementById("login-screen");
  const appShell = document.querySelector(".app-shell");
  const form = document.getElementById("login-form");
  const sectionSelect = document.getElementById("login-section");
  const passwordInput = document.getElementById("login-password");
  const errorBox = document.getElementById("login-error");

  if (!loginScreen || !appShell || !form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const password = passwordInput.value.trim();
    if (password !== getStoredPassword()) {
      if (errorBox) {
        errorBox.textContent = "Incorrect password. Please try again.";
        errorBox.style.display = "block";
      } else {
        alert("Incorrect password. Please try again.");
      }
      return;
    }

    // Hide login screen and show main app
    loginScreen.classList.add("hidden");
    appShell.classList.remove("hidden");

    const selectedSection = sectionSelect.value;
    const targetSectionId = `${selectedSection.toLowerCase()}-section`;

    const navItems = document.querySelectorAll(".nav-item");
    const sections = document.querySelectorAll(".content-section");

    const isAdmin = selectedSection.toUpperCase() === "ADMIN";

    // Show Homepage + (ADMIN or user's section)
    navItems.forEach((item) => {
      const itemTarget = item.getAttribute("data-target");
      const isHomepage = itemTarget === "homepage-section";
      const isTarget = itemTarget === targetSectionId;
      if (isHomepage || isAdmin || isTarget) {
        item.style.display = "";
      } else {
        item.style.display = "none";
      }
    });

    // Always land on Homepage after login
    navItems.forEach((item) => item.classList.remove("active"));
    sections.forEach((section) => section.classList.remove("active"));

    const homepageNavItem = Array.from(navItems).find(
      (item) => item.getAttribute("data-target") === "homepage-section"
    );
    const homepageSection = document.getElementById("homepage-section");

    if (homepageNavItem) homepageNavItem.classList.add("active");
    if (homepageSection) homepageSection.classList.add("active");

    renderHomepageForUser(selectedSection);
    updateProfileUI();

    if (!isAdmin) {
      const newCount = getSectionNotificationCount(targetSectionId);
      if (newCount > 0) showNewMemoBanner(newCount);
    }
  });
}

function performLogout() {
  const loginScreen = document.getElementById("login-screen");
  const appShell = document.querySelector(".app-shell");
  const passwordInput = document.getElementById("login-password");
  const errorBox = document.getElementById("login-error");
  const loginSection = document.getElementById("login-section");

  if (!loginScreen || !appShell) return;

  const confirmed = window.confirm("Are you sure you want to log out?");
  if (!confirmed) {
    return;
  }

  // Show login, hide app shell
  appShell.classList.add("hidden");
  loginScreen.classList.remove("hidden");

  // Reset login form (but keep demo data in memory)
  if (passwordInput) {
    passwordInput.value = "";
  }
  if (loginSection) {
    loginSection.value = "ADMIN";
  }
  if (errorBox) {
    errorBox.textContent = "";
    errorBox.style.display = "none";
  }

  // Reset nav visibility and active states to default (ADMIN visible)
  const navItems = document.querySelectorAll(".nav-item");
  const sections = document.querySelectorAll(".content-section");

  navItems.forEach((item) => {
    item.style.display = "";
    item.classList.remove("active");
  });

  sections.forEach((section) => {
    section.classList.remove("active");
  });

  const homepageNavItem = Array.from(navItems).find(
    (item) => item.getAttribute("data-target") === "homepage-section"
  );
  const homepageSection = document.getElementById("homepage-section");

  if (homepageNavItem) homepageNavItem.classList.add("active");
  if (homepageSection) homepageSection.classList.add("active");

  // Hide any open profile/settings modals
  const profileModal = document.getElementById("profile-modal");
  if (profileModal) profileModal.classList.add("hidden");
  const settingsModal = document.getElementById("settings-modal");
  if (settingsModal) settingsModal.classList.add("hidden");
}

function setupLogout() {
  const logoutBtn = document.getElementById("logout-btn");
  if (!logoutBtn) return;
  logoutBtn.addEventListener("click", performLogout);
}

function setupNavigation() {
  const navItems = document.querySelectorAll(".nav-item");
  const sections = document.querySelectorAll(".content-section");

  navItems.forEach((item) => {
    item.addEventListener("click", () => {
      const targetId = item.getAttribute("data-target");

      navItems.forEach((n) => n.classList.remove("active"));
      item.classList.add("active");

      sections.forEach((section) => {
        if (section.id === targetId) {
          section.classList.add("active");
        } else {
          section.classList.remove("active");
        }
      });

      updateSectionDashboardVisibility(targetId);

      if (targetId && targetId !== "homepage-section" && targetId !== "admin-section") {
        const newCount = getSectionNotificationCount(targetId);
        if (newCount > 0) {
          showNewMemoBanner(newCount);
        }
        clearSectionNotification(targetId);
      }
    });
  });
}

function showSettingsModal() {
  let modal = document.getElementById("settings-modal");
  const settings = getUserSettings();
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "settings-modal";
    modal.className = "edit-journal-overlay hidden";
    modal.innerHTML = `
      <div class="edit-journal-card settings-card">
        <h3>Settings</h3>
        <form id="settings-form">
          <div class="field-group">
            <label>Dark mode</label>
            <label class="settings-switch">
              <input type="checkbox" id="settings-dark-mode" />
              <span class="settings-switch-slider"></span>
              <span class="settings-switch-label">Enable dark mode</span>
            </label>
          </div>
          <div class="field-group">
            <label for="settings-password">Change password</label>
            <input id="settings-password" class="input" type="password" placeholder="New password" />
          </div>
          <div class="field-group">
            <label for="settings-password-confirm">Confirm password</label>
            <input id="settings-password-confirm" class="input" type="password" placeholder="Confirm new password" />
          </div>
          <div class="field-group">
            <label for="settings-profile-pic">Change profile picture</label>
            <input id="settings-profile-pic" class="input" type="file" accept="image/*" />
          </div>
          <div class="edit-journal-actions">
            <button type="button" class="btn settings-cancel-btn">Cancel</button>
            <button type="submit" class="btn primary">Save</button>
          </div>
        </form>
      </div>
    `;
    const close = () => modal.classList.add("hidden");
    modal.querySelector(".settings-cancel-btn").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    modal.querySelector("#settings-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const darkModeEl = document.getElementById("settings-dark-mode");
      const passEl = document.getElementById("settings-password");
      const passConfirmEl = document.getElementById("settings-password-confirm");
      const nextSettings = getUserSettings();
      const darkEnabled = !!darkModeEl?.checked;
      nextSettings.darkMode = darkEnabled;
      applyDarkMode(darkEnabled);
      const newPass = passEl?.value.trim() || "";
      const confirm = passConfirmEl?.value.trim() || "";
      if (newPass || confirm) {
        if (newPass && newPass === confirm) {
          setStoredPassword(newPass);
        } else {
          alert("Passwords do not match.");
          return;
        }
      }
      saveUserSettings(nextSettings);
      modal.classList.add("hidden");
    });
    document.body.appendChild(modal);
  }
  const darkModeEl = document.getElementById("settings-dark-mode");
  if (darkModeEl) {
    darkModeEl.checked = settings.darkMode !== false;
  }
  const passEl = document.getElementById("settings-password");
  const passConfirmEl = document.getElementById("settings-password-confirm");
  if (passEl) passEl.value = "";
  if (passConfirmEl) passConfirmEl.value = "";
  // Handle profile picture change
  const fileInput = document.getElementById("settings-profile-pic");
  if (fileInput) {
    fileInput.value = "";
    fileInput.onchange = () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const nextSettings = getUserSettings();
        if (!nextSettings.profiles) nextSettings.profiles = {};
        nextSettings.profiles[currentUserSection] = nextSettings.profiles[currentUserSection] || {};
        nextSettings.profiles[currentUserSection].image = reader.result;
        saveUserSettings(nextSettings);
        updateProfileUI();
        // Also update view modal if open
      };
      reader.readAsDataURL(file);
    };
  }
  modal.classList.remove("hidden");
}

function showProfileModal() {
  let modal = document.getElementById("profile-modal");
  const settings = getUserSettings();
  const profileConfig = settings.profiles?.[currentUserSection] || {};
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "profile-modal";
    modal.className = "edit-journal-overlay hidden";
    modal.innerHTML = `
      <div class="profile-modal-card">
        <div class="profile-modal-header">
          <div class="profile-modal-avatar" id="profile-modal-avatar"></div>
          <div class="profile-modal-info">
            <div class="profile-modal-name" id="profile-modal-name"></div>
            <div class="profile-modal-section" id="profile-modal-section"></div>
          </div>
        </div>
        <div class="profile-modal-menu">
          <button type="button" class="profile-menu-item" id="profile-menu-settings">Settings</button>
          <button type="button" class="profile-menu-item profile-menu-item-danger" id="profile-menu-logout">Log out</button>
        </div>
        <div class="edit-journal-actions">
          <button type="button" class="btn profile-close-btn">Close</button>
        </div>
      </div>
    `;
    const close = () => modal.classList.add("hidden");
    modal.querySelector(".profile-close-btn").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    modal.querySelector("#profile-menu-settings").addEventListener("click", () => {
      showSettingsModal();
    });
    modal.querySelector("#profile-menu-logout").addEventListener("click", () => {
      performLogout();
    });
    document.body.appendChild(modal);
  }
  const avatarEl = document.getElementById("profile-modal-avatar");
  const nameEl = document.getElementById("profile-modal-name");
  const sectionEl = document.getElementById("profile-modal-section");
  if (nameEl) nameEl.textContent = currentUserSection || "ADMIN";
  if (sectionEl) sectionEl.textContent = "Current section";
  if (avatarEl) {
    avatarEl.classList.remove("has-image");
    avatarEl.innerHTML = "";
    if (profileConfig.image) {
      avatarEl.classList.add("has-image");
      const img = document.createElement("img");
      img.src = profileConfig.image;
      img.alt = (currentUserSection || "User") + " profile";
      avatarEl.appendChild(img);
    } else {
      const initials = (currentUserSection || "A").slice(0, 2).toUpperCase();
      avatarEl.textContent = initials;
    }
    avatarEl.onclick = () => {
      if (profileConfig.image) {
        showImageView(profileConfig.image, (currentUserSection || "User") + " profile");
      }
    };
  }
  modal.classList.remove("hidden");
}

function addJournalEntry({ from, for: journalFor, subject, date, memoType, unitType, attachments: attachmentsParam, file, preview, fileData }) {
  const id = journalIdCounter++;
  let attachments = attachmentsParam;
  if (!Array.isArray(attachments) || attachments.length === 0) {
    const single = {
      name: file?.name || "",
      fileData: fileData || null,
      preview: preview || null,
      isImage: file ? file.type.startsWith("image/") : false,
      mimeType: file?.type || "",
    };
    attachments = [single];
  }
  const first = attachments[0];
  journals.push({
    id,
    name: first?.name || "",
    from: from || "",
    for: journalFor || "",
    subject: subject || "",
    memoType: memoType || "",
    unitType: unitType || "",
    date: date || "",
    uploadedAt: new Date().toISOString(),
    status: "pending",
    attachments,
  });
  saveJournalsToStorage();
  incrementSectionNotification(journalFor);
  renderJournalStatus();
}

function getJournalFilters() {
  const searchEl = document.getElementById("journal-search");
  const fromEl = document.getElementById("filter-from");
  const forEl = document.getElementById("filter-for");
  const subjectEl = document.getElementById("filter-subject");
  const memoTypeEl = document.getElementById("filter-memo-type");
  const unitTypeEl = document.getElementById("filter-unit-type");
  const dateEl = document.getElementById("filter-date");

  return {
    search: searchEl ? searchEl.value.trim().toLowerCase() : "",
    from: fromEl ? fromEl.value : "",
    for: forEl ? forEl.value : "",
    subject: subjectEl ? subjectEl.value : "",
    memoType: memoTypeEl ? memoTypeEl.value : "",
    unitType: unitTypeEl ? unitTypeEl.value : "",
    date: dateEl ? dateEl.value : "",
  };
}

function applyJournalFilters(list) {
  const { search, from, for: journalFor, subject, memoType, unitType, date } = getJournalFilters();

  return list.filter((journal) => {
    if (search) {
      const names = getJournalAttachments(journal).map((a) => a.name).join(" ");
      const text = [names, journal.name, journal.from, journal.for, journal.subject, journal.memoType || "", journal.unitType || "", journal.date].join(" ").toLowerCase();
      if (!text.includes(search)) return false;
    }
    if (from && journal.from !== from) return false;
    if (journalFor && journal.for !== journalFor) return false;
    if (subject && journal.subject !== subject) return false;
    if (memoType && (journal.memoType || "") !== memoType) return false;
    if (unitType && (journal.unitType || "") !== unitType) return false;
    if (date && journal.date !== date) return false;
    return true;
  });
}

function populateFilterOptions() {
  const fromSelect = document.getElementById("filter-from");
  const forSelect = document.getElementById("filter-for");
  const subjectSelect = document.getElementById("filter-subject");
  const memoTypeSelect = document.getElementById("filter-memo-type");
  const unitTypeSelect = document.getElementById("filter-unit-type");

  if (!fromSelect || !forSelect || !subjectSelect) return;

  const fromValues = [...new Set(journals.map((j) => j.from).filter(Boolean))].sort();
  const forValues = [...new Set(journals.map((j) => j.for).filter(Boolean))].sort();
  const subjectValues = [...new Set(journals.map((j) => j.subject).filter(Boolean))].sort();
  const memoTypeValues = [...new Set(journals.map((j) => j.memoType).filter(Boolean))].sort();

  const setOptions = (el, values, label) => {
    const current = el.value;
    el.innerHTML = `<option value="">${label}: All</option>` + values.map((v) => `<option value="${v}">${v}</option>`).join("");
    if (values.includes(current)) el.value = current;
  };

  setOptions(fromSelect, fromValues, "From");
  setOptions(forSelect, forValues, "To");
  setOptions(subjectSelect, subjectValues, "Subject");
  if (memoTypeSelect) setOptions(memoTypeSelect, memoTypeValues, "Memo Type");
  if (unitTypeSelect) setOptions(unitTypeSelect, ["NHQ", "PRO"], "Source");
}

function renderHomepageForUser(section) {
  currentUserSection = (section || "ADMIN").toUpperCase();
  const isAdmin = currentUserSection === "ADMIN";

  const titleEl = document.getElementById("homepage-welcome-title");
  const descEl = document.getElementById("homepage-welcome-desc");
  const pendingLabelEl = document.getElementById("homepage-pending-label");
  const completedLabelEl = document.getElementById("homepage-completed-label");
  const pendingCard = document.getElementById("homepage-pending-card");
  const completedCard = document.getElementById("homepage-completed-card");

  if (isAdmin) {
    if (titleEl) titleEl.textContent = "Welcome to RCEU 13 Monitoring";
    if (descEl) descEl.textContent = "Central dashboard for memorandums and unit monitoring. Use the navigation to manage or view memorandums by section.";
    if (pendingLabelEl) pendingLabelEl.textContent = "Pending (All Sections)";
    if (completedLabelEl) completedLabelEl.textContent = "Complied (All Sections)";
    const totalCard = document.getElementById("homepage-total-count")?.closest(".stat-card");
    if (totalCard) {
      totalCard.classList.add("stat-card-clickable");
      totalCard.setAttribute("data-section", "admin");
      totalCard.setAttribute("data-type", "all");
      totalCard.setAttribute("role", "button");
      totalCard.setAttribute("tabindex", "0");
      totalCard.setAttribute("title", "Click to view and save list");
    }
    if (pendingCard) {
      pendingCard.classList.add("stat-card-clickable");
      pendingCard.setAttribute("data-section", "admin");
      pendingCard.setAttribute("data-type", "pending");
      pendingCard.setAttribute("role", "button");
      pendingCard.setAttribute("tabindex", "0");
      pendingCard.setAttribute("title", "Click to view and save list");
    }
    if (completedCard) {
      completedCard.classList.add("stat-card-clickable");
      completedCard.setAttribute("data-section", "admin");
      completedCard.setAttribute("data-type", "completed");
      completedCard.setAttribute("role", "button");
      completedCard.setAttribute("tabindex", "0");
      completedCard.setAttribute("title", "Click to view and save list");
    }
  } else {
    const config = SECTION_DASHBOARD_CONFIG[currentUserSection];
    const sectionId = currentUserSection.toLowerCase();
    if (titleEl && config) titleEl.textContent = config.title;
    if (descEl && config) descEl.textContent = config.desc;
    if (pendingLabelEl) pendingLabelEl.textContent = "Pending Memorandums";
    if (completedLabelEl) completedLabelEl.textContent = "Complied";
    if (pendingCard) {
      pendingCard.classList.add("stat-card-clickable");
      pendingCard.setAttribute("data-section", sectionId);
      pendingCard.setAttribute("data-type", "pending");
      pendingCard.setAttribute("role", "button");
      pendingCard.setAttribute("tabindex", "0");
      pendingCard.setAttribute("title", "Click to view and save list");
    }
    if (completedCard) {
      completedCard.classList.add("stat-card-clickable");
      completedCard.setAttribute("data-section", sectionId);
      completedCard.setAttribute("data-type", "completed");
      completedCard.setAttribute("role", "button");
      completedCard.setAttribute("tabindex", "0");
      completedCard.setAttribute("title", "Click to view and save list");
    }
  }
  updateHomepageStats();
}

function updateHomepageStats() {
  const isAdmin = currentUserSection === "ADMIN";
  let total, pending, completed;
  if (isAdmin) {
    total = journals.length;
    pending = journals.filter((j) => j.status === "pending").length;
    completed = journals.filter((j) => j.status === "completed").length;
  } else {
    const sectionFor = currentUserSection;
    const sectionJournals = journals.filter((j) => (j.for || "").toUpperCase() === sectionFor);
    total = sectionJournals.length;
    pending = sectionJournals.filter((j) => j.status === "pending").length;
    completed = sectionJournals.filter((j) => j.status === "completed").length;
  }
  const totalEl = document.getElementById("homepage-total-count");
  const pendingEl = document.getElementById("homepage-pending-count");
  const completedEl = document.getElementById("homepage-completed-count");
  if (totalEl) totalEl.textContent = total;
  if (pendingEl) pendingEl.textContent = pending;
  if (completedEl) completedEl.textContent = completed;

  updateHomepageCharts(total, pending, completed, isAdmin);
}

function updateHomepageCharts(total, pending, completed, isAdmin) {
  const CIRCUMFERENCE = 2 * Math.PI * 52;
  const pendingSeg = document.getElementById("donut-pending");
  const completedSeg = document.getElementById("donut-completed");
  const centerVal = document.getElementById("donut-center-value");
  if (centerVal) centerVal.textContent = total;

  if (pendingSeg && completedSeg) {
    if (total === 0) {
      pendingSeg.setAttribute("stroke-dasharray", "0 " + CIRCUMFERENCE);
      completedSeg.setAttribute("stroke-dasharray", "0 " + CIRCUMFERENCE);
    } else {
      const pendingLen = (pending / total) * CIRCUMFERENCE;
      const completedLen = (completed / total) * CIRCUMFERENCE;
      pendingSeg.setAttribute("stroke-dasharray", pendingLen + " " + CIRCUMFERENCE);
      completedSeg.setAttribute("stroke-dasharray", completedLen + " " + CIRCUMFERENCE);
      completedSeg.setAttribute("stroke-dashoffset", "-" + pendingLen);
    }
  }

  const sectionChartWrap = document.getElementById("homepage-section-chart-wrap");
  const barChartEl = document.getElementById("homepage-bar-chart");
  if (sectionChartWrap) sectionChartWrap.style.display = isAdmin ? "" : "none";
  if (barChartEl && isAdmin) {
    const sectionCounts = {};
    SECTIONS.forEach((s) => { sectionCounts[s] = journals.filter((j) => (j.for || "").toUpperCase() === s.toUpperCase()).length; });
    const maxCount = Math.max(1, ...Object.values(sectionCounts));
    const colors = ["#38bdf8", "#22c55e", "#f59e0b", "#a78bfa", "#ec4899", "#14b8a6", "#f97316"];
    barChartEl.innerHTML = SECTIONS.map((s, i) => {
      const c = sectionCounts[s];
      const pct = (c / maxCount) * 100;
      return `<div class="bar-chart-row"><span class="bar-chart-label">${s.charAt(0).toUpperCase() + s.slice(1)}</span><div class="bar-chart-track"><div class="bar-chart-fill" style="width:${pct}%;background:${colors[i % colors.length]}"></div></div><span class="bar-chart-value">${c}</span></div>`;
    }).join("");
  }

  const sectionCardsWrap = document.getElementById("homepage-section-cards-wrap");
  if (sectionCardsWrap) sectionCardsWrap.style.display = isAdmin ? "" : "none";

  if (isAdmin) {
    const sectionCardsEl = document.getElementById("homepage-section-cards");
    if (sectionCardsEl) {
      sectionCardsEl.innerHTML = SECTIONS.map((s) => {
        const sectionJournals = journals.filter((j) => (j.for || "").toUpperCase() === s.toUpperCase());
        const p = sectionJournals.filter((j) => j.status === "pending").length;
        const c = sectionJournals.filter((j) => j.status === "completed").length;
        return `<div class="section-mini-card"><div class="section-mini-card-name">${s.charAt(0).toUpperCase() + s.slice(1)}</div><div class="section-mini-card-stats"><span class="pending">${p} pending</span><span class="completed">${c} complied</span></div></div>`;
      }).join("");
    }
  }

  const recentList = document.getElementById("homepage-recent-list");
  if (recentList) {
    let list = journals;
    if (!isAdmin) {
      const sectionFor = currentUserSection.toUpperCase();
      list = journals.filter((j) => (j.for || "").toUpperCase() === sectionFor);
    }
    const recent = [...list].sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0)).slice(0, 5);
    if (recent.length === 0) {
      recentList.innerHTML = '<div class="recent-empty">No memorandums yet</div>';
    } else {
      recentList.innerHTML = recent.map((j) => {
        const dateStr = j.date || (j.uploadedAt ? new Date(j.uploadedAt).toLocaleDateString() : "—");
        return `<div class="recent-item recent-item-clickable" data-journal-id="${j.id}" role="button" tabindex="0" title="View details"><span class="recent-item-file">${(getJournalDisplayName(j) || j.subject || "—").replace(/</g, "&lt;")}</span><span class="recent-item-meta">${(j.for || "—")} · ${dateStr}</span></div>`;
      }).join("");
      recentList.querySelectorAll(".recent-item-clickable").forEach((el) => {
        el.addEventListener("click", () => {
          const journal = journals.find((j) => j.id === parseInt(el.getAttribute("data-journal-id"), 10));
          if (journal) showViewJournalModal(journal, { readOnly: true });
        });
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            el.click();
          }
        });
      });
    }
  }
}

function renderJournalStatus() {
  const pendingList = document.getElementById("pending-list");
  const completedList = document.getElementById("completed-list");

  if (!pendingList || !completedList) return;

  updateHomepageStats();
  populateFilterOptions();

  const pendingFiltered = applyJournalFilters(journals.filter((j) => j.status === "pending"));
  const completedFiltered = applyJournalFilters(journals.filter((j) => j.status === "completed"));

  pendingList.innerHTML = "";
  completedList.innerHTML = "";

  const makeItem = (journal, displayId) => {
    const tr = document.createElement("tr");
    tr.className = "journal-table-row";

    const idCell = document.createElement("td");
    idCell.className = "journal-cell journal-cell-id";
    idCell.textContent = displayId ?? journal.id ?? "—";

    const fileCell = document.createElement("td");
    fileCell.className = "journal-cell journal-cell-file";
    const fileInner = document.createElement("div");
    fileInner.className = "file-cell-inner";
    const atts = getJournalAttachments(journal);
    const displayName = getJournalDisplayName(journal);
    if (atts.length > 1) {
      const wrap = document.createElement("button");
      wrap.type = "button";
      wrap.className = "status-file-icon-wrap";
      wrap.setAttribute("aria-label", "View files");
      wrap.textContent = "📁";
      wrap.title = displayName;
      wrap.addEventListener("click", () => showViewJournalModal(journal));
      fileInner.appendChild(wrap);
    } else if (atts.length === 1) {
      const att = atts[0];
      if (att.preview && att.isImage) {
        const wrap = document.createElement("button");
        wrap.type = "button";
        wrap.className = "status-thumbnail-wrap";
        wrap.setAttribute("aria-label", "View image");
        const thumb = document.createElement("img");
        thumb.className = "status-thumbnail";
        thumb.src = att.preview;
        thumb.alt = att.name;
        wrap.appendChild(thumb);
        wrap.addEventListener("click", () => showImageView(att.preview, att.name));
        fileInner.appendChild(wrap);
      } else {
        const wrap = document.createElement("button");
        wrap.type = "button";
        wrap.className = "status-file-icon-wrap";
        wrap.setAttribute("aria-label", "View or open file");
        wrap.textContent = "📄";
        wrap.title = att.name || "";
        wrap.addEventListener("click", () => openFileDoc(att));
        fileInner.appendChild(wrap);
      }
    }
    const fileName = document.createElement("span");
    fileName.className = "journal-filename";
    fileName.textContent = displayName;
    fileInner.appendChild(fileName);
    fileCell.appendChild(fileInner);

    const fromCell = document.createElement("td");
    fromCell.className = "journal-cell";
    fromCell.textContent = journal.from || "—";

    const forCell = document.createElement("td");
    forCell.className = "journal-cell";
    forCell.textContent = journal.for || "—";

    const subjectCell = document.createElement("td");
    subjectCell.className = "journal-cell";
    subjectCell.textContent = journal.subject || "—";

    const memoTypeCell = document.createElement("td");
    memoTypeCell.className = "journal-cell";
    memoTypeCell.textContent = journal.memoType || "—";

    const unitTypeCell = document.createElement("td");
    unitTypeCell.className = "journal-cell";
    unitTypeCell.textContent = journal.unitType || "—";

    const dateCell = document.createElement("td");
    dateCell.className = "journal-cell";
    dateCell.textContent = journal.date || "—";

    const actionsCell = document.createElement("td");
    actionsCell.className = "journal-cell journal-cell-actions";
    const actionsInner = document.createElement("div");
    actionsInner.className = "journal-cell-actions-inner";

    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.className = "status-btn status-btn-view";
    viewBtn.textContent = "View";
    viewBtn.addEventListener("click", () => showViewJournalModal(journal));

    let toggleBtn = null;
    if (journal.status === "completed") {
      toggleBtn = document.createElement("button");
      toggleBtn.className = "status-toggle secondary";
      toggleBtn.textContent = "Move to Pending";
      toggleBtn.addEventListener("click", () => {
        journal.status = "pending";
        saveJournalsToStorage();
        renderJournalStatus();
      });
    }

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "status-btn status-btn-edit";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => showEditJournalModal(journal));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "status-btn status-btn-delete";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => {
      if (window.confirm("Delete this journal entry?")) {
        const idx = journals.findIndex((j) => j.id === journal.id);
        if (idx !== -1) {
          journals.splice(idx, 1);
          saveJournalsToStorage();
          renderJournalStatus();
        }
      }
    });

    actionsInner.appendChild(editBtn);
    actionsInner.appendChild(deleteBtn);
    actionsInner.appendChild(viewBtn);
    if (toggleBtn) actionsInner.appendChild(toggleBtn);
    actionsCell.appendChild(actionsInner);

    tr.appendChild(idCell);
    tr.appendChild(fileCell);
    tr.appendChild(fromCell);
    tr.appendChild(forCell);
    tr.appendChild(subjectCell);
    tr.appendChild(memoTypeCell);
    tr.appendChild(unitTypeCell);
    tr.appendChild(dateCell);
    tr.appendChild(actionsCell);

    return tr;
  };

  pendingFiltered.forEach((journal, index) => pendingList.appendChild(makeItem(journal, index + 1)));
  completedFiltered.forEach((journal, index) => completedList.appendChild(makeItem(journal, index + 1)));

  renderAllSectionMemorandums();
}

const SECTIONS = ["logistics", "radio", "training", "rfocs", "operation", "finance", "rims"];

const SECTION_DASHBOARD_CONFIG = {
  LOGISTICS: { title: "Logistics Dashboard", desc: "Welcome to your Logistics homepage. Track movement of supplies, equipment, and support." },
  RADIO: { title: "Radio Dashboard", desc: "Welcome to your Radio homepage. Monitor radio operations and communications logs." },
  TRAINING: { title: "Training Dashboard", desc: "Welcome to your Training homepage. Track training schedules, attendance, and records." },
  RFOCS: { title: "RFOCS Dashboard", desc: "Welcome to your RFOCS homepage. RFOCS monitoring overview." },
  OPERATION: { title: "Operation Dashboard", desc: "Welcome to your Operation homepage. Operational status, tasking, and mission tracking." },
  FINANCE: { title: "Finance Dashboard", desc: "Welcome to your Finance homepage. Financial monitoring and documentation." },
  RIMS: { title: "RIMS Dashboard", desc: "Welcome to your RIMS homepage. Records and Information Management System." },
};

let currentUserSection = "ADMIN";

function updateSectionDashboardVisibility(activeSectionId) {
  document.querySelectorAll(".section-dashboard[data-section]").forEach((dashboard) => {
    const sectionId = dashboard.getAttribute("data-section");
    const sectionSectionId = `${sectionId}-section`;
    const isViewingThisSection = activeSectionId === sectionSectionId;
    const isOwnSection = currentUserSection.toLowerCase() === sectionId;
    const shouldHide = isViewingThisSection && isOwnSection;
    dashboard.classList.toggle("hidden", !!shouldHide);
  });
}

function updateProfileUI() {
  const settings = getUserSettings();
  const profileConfig = settings.profiles?.[currentUserSection] || {};
  const avatarEl = document.getElementById("profile-avatar");
  const labelEl = document.getElementById("profile-label");
  if (labelEl) {
    labelEl.textContent = currentUserSection || "ADMIN";
  }
  if (!avatarEl) return;
  avatarEl.classList.remove("has-image");
  avatarEl.innerHTML = "";
  if (profileConfig.image) {
    avatarEl.classList.add("has-image");
    const img = document.createElement("img");
    img.src = profileConfig.image;
    img.alt = currentUserSection + " profile";
    avatarEl.appendChild(img);
  } else {
    const initials = (currentUserSection || "A").slice(0, 2).toUpperCase();
    avatarEl.textContent = initials;
  }
  applyDarkMode(settings.darkMode !== false);
}

function applyDarkMode(enabled) {
  const body = document.body;
  if (!body) return;
  body.classList.toggle("dark-theme", enabled);
  body.classList.toggle("light-theme", !enabled);
}

function getSectionFilters(sectionId) {
  const searchEl = document.getElementById(`journal-search-${sectionId}`);
  const fromEl = document.getElementById(`filter-from-${sectionId}`);
  const subjectEl = document.getElementById(`filter-subject-${sectionId}`);
  const memoTypeEl = document.getElementById(`filter-memo-type-${sectionId}`);
  const unitTypeEl = document.getElementById(`filter-unit-type-${sectionId}`);
  const dateEl = document.getElementById(`filter-date-${sectionId}`);

  return {
    search: searchEl ? searchEl.value.trim().toLowerCase() : "",
    from: fromEl ? fromEl.value : "",
    subject: subjectEl ? subjectEl.value : "",
    memoType: memoTypeEl ? memoTypeEl.value : "",
    unitType: unitTypeEl ? unitTypeEl.value : "",
    date: dateEl ? dateEl.value : "",
  };
}

function applySectionFilters(list, filters) {
  const { search, from, subject, memoType, unitType, date } = filters;
  return list.filter((journal) => {
    if (search) {
      const names = getJournalAttachments(journal).map((a) => a.name).join(" ");
      const text = [names, journal.name, journal.from, journal.subject, journal.memoType || "", journal.unitType || "", journal.date].join(" ").toLowerCase();
      if (!text.includes(search)) return false;
    }
    if (from && journal.from !== from) return false;
    if (subject && journal.subject !== subject) return false;
    if (memoType && (journal.memoType || "") !== memoType) return false;
    if (unitType && (journal.unitType || "") !== unitType) return false;
    if (date && journal.date !== date) return false;
    return true;
  });
}

function makeItemSection(journal, displayId) {
  const tr = document.createElement("tr");
  tr.className = "journal-table-row";

  const idCell = document.createElement("td");
  idCell.className = "journal-cell journal-cell-id";
  idCell.textContent = displayId ?? journal.id ?? "—";

  const fileCell = document.createElement("td");
  fileCell.className = "journal-cell journal-cell-file";
  const fileInner = document.createElement("div");
  fileInner.className = "file-cell-inner";
  const attsSec = getJournalAttachments(journal);
  const displayNameSec = getJournalDisplayName(journal);
  if (attsSec.length > 1) {
    const wrap = document.createElement("button");
    wrap.type = "button";
    wrap.className = "status-file-icon-wrap";
    wrap.setAttribute("aria-label", "View files");
    wrap.textContent = "📁";
    wrap.title = displayNameSec;
    wrap.addEventListener("click", () => showViewJournalModal(journal));
    fileInner.appendChild(wrap);
  } else if (attsSec.length === 1) {
    const att = attsSec[0];
    if (att.preview && att.isImage) {
      const wrap = document.createElement("button");
      wrap.type = "button";
      wrap.className = "status-thumbnail-wrap";
      wrap.setAttribute("aria-label", "View image");
      const thumb = document.createElement("img");
      thumb.className = "status-thumbnail";
      thumb.src = att.preview;
      thumb.alt = att.name;
      wrap.appendChild(thumb);
      wrap.addEventListener("click", () => showImageView(att.preview, att.name));
      fileInner.appendChild(wrap);
    } else {
      const wrap = document.createElement("button");
      wrap.type = "button";
      wrap.className = "status-file-icon-wrap";
      wrap.setAttribute("aria-label", "View or open file");
      wrap.textContent = "📄";
      wrap.title = att.name || "";
      wrap.addEventListener("click", () => openFileDoc(att));
      fileInner.appendChild(wrap);
    }
  }
  const fileName = document.createElement("span");
  fileName.className = "journal-filename";
  fileName.textContent = displayNameSec;
  fileInner.appendChild(fileName);
  fileCell.appendChild(fileInner);

  const fromCell = document.createElement("td");
  fromCell.className = "journal-cell";
  fromCell.textContent = journal.from || "—";

  const subjectCell = document.createElement("td");
  subjectCell.className = "journal-cell";
  subjectCell.textContent = journal.subject || "—";

  const memoTypeCell = document.createElement("td");
  memoTypeCell.className = "journal-cell";
  memoTypeCell.textContent = journal.memoType || "—";

  const unitTypeCell = document.createElement("td");
  unitTypeCell.className = "journal-cell";
  unitTypeCell.textContent = journal.unitType || "—";

  const dateCell = document.createElement("td");
  dateCell.className = "journal-cell";
  dateCell.textContent = journal.date || "—";

  const actionsCell = document.createElement("td");
  actionsCell.className = "journal-cell journal-cell-actions";
  const actionsInner = document.createElement("div");
  actionsInner.className = "journal-cell-actions-inner";

  const viewBtn = document.createElement("button");
  viewBtn.type = "button";
  viewBtn.className = "status-btn status-btn-view";
  viewBtn.textContent = "View";
  viewBtn.addEventListener("click", () => showViewJournalModal(journal));

  let completeBtn = null;
  let toggleBtn = null;
  if (journal.status === "pending") {
    completeBtn = document.createElement("button");
    completeBtn.type = "button";
    completeBtn.className = "status-btn status-btn-complete";
    completeBtn.textContent = "Comply";
    completeBtn.addEventListener("click", () => {
      if (window.confirm("Are you sure you want to mark this memorandum as complied?")) {
        journal.status = "completed";
        saveJournalsToStorage();
        renderJournalStatus();
        renderAllSectionMemorandums();
      }
    });
  } else {
    toggleBtn = document.createElement("button");
    toggleBtn.className = "status-toggle secondary";
    toggleBtn.textContent = "Move to Pending";
    toggleBtn.addEventListener("click", () => {
      journal.status = "pending";
      saveJournalsToStorage();
      renderJournalStatus();
      renderAllSectionMemorandums();
    });
  }

  actionsInner.appendChild(viewBtn);
  if (completeBtn) actionsInner.appendChild(completeBtn);
  if (toggleBtn) actionsInner.appendChild(toggleBtn);
  actionsCell.appendChild(actionsInner);

  tr.appendChild(idCell);
  tr.appendChild(fileCell);
  tr.appendChild(fromCell);
  tr.appendChild(subjectCell);
  tr.appendChild(memoTypeCell);
  tr.appendChild(unitTypeCell);
  tr.appendChild(dateCell);
  tr.appendChild(actionsCell);

  return tr;
}

function makeItemSectionRowListModal(journal, displayId) {
  const tr = document.createElement("tr");
  tr.className = "journal-table-row";

  const idCell = document.createElement("td");
  idCell.className = "journal-cell journal-cell-id";
  idCell.textContent = displayId ?? journal.id ?? "—";

  const fileCell = document.createElement("td");
  fileCell.className = "journal-cell journal-cell-file";
  const fileInner = document.createElement("div");
  fileInner.className = "file-cell-inner";
  const fileName = document.createElement("span");
  fileName.className = "journal-filename";
  fileName.textContent = getJournalDisplayName(journal);
  fileInner.appendChild(fileName);
  fileCell.appendChild(fileInner);

  const fromCell = document.createElement("td");
  fromCell.className = "journal-cell";
  fromCell.textContent = journal.from || "—";

  const subjectCell = document.createElement("td");
  subjectCell.className = "journal-cell";
  subjectCell.textContent = journal.subject || "—";

  const memoTypeCell = document.createElement("td");
  memoTypeCell.className = "journal-cell";
  memoTypeCell.textContent = journal.memoType || "—";

  const unitTypeCell = document.createElement("td");
  unitTypeCell.className = "journal-cell";
  unitTypeCell.textContent = journal.unitType || "—";

  const dateCell = document.createElement("td");
  dateCell.className = "journal-cell";
  dateCell.textContent = journal.date || "—";

  tr.appendChild(idCell);
  tr.appendChild(fileCell);
  tr.appendChild(fromCell);
  tr.appendChild(subjectCell);
  tr.appendChild(memoTypeCell);
  tr.appendChild(unitTypeCell);
  tr.appendChild(dateCell);
  return tr;
}

function populateSectionFilterOptions(sectionId, sectionJournals) {
  const fromSelect = document.getElementById(`filter-from-${sectionId}`);
  const subjectSelect = document.getElementById(`filter-subject-${sectionId}`);
  const memoTypeSelect = document.getElementById(`filter-memo-type-${sectionId}`);
  const unitTypeSelect = document.getElementById(`filter-unit-type-${sectionId}`);

  if (!fromSelect || !subjectSelect) return;

  const setOptions = (el, values, label) => {
    const current = el.value;
    el.innerHTML = `<option value="">${label}: All</option>` + values.map((v) => `<option value="${v}">${v}</option>`).join("");
    if (values.includes(current)) el.value = current;
  };

  const fromValues = [...new Set(sectionJournals.map((j) => j.from).filter(Boolean))].sort();
  const subjectValues = [...new Set(sectionJournals.map((j) => j.subject).filter(Boolean))].sort();
  const memoTypeValues = [...new Set(sectionJournals.map((j) => j.memoType).filter(Boolean))].sort();

  setOptions(fromSelect, fromValues, "From");
  setOptions(subjectSelect, subjectValues, "Subject");
  if (memoTypeSelect) setOptions(memoTypeSelect, memoTypeValues, "Memo Type");
  if (unitTypeSelect) setOptions(unitTypeSelect, ["NHQ", "PRO"], "Source");
}

function renderSectionMemorandums(sectionId) {
  const sectionFor = sectionId.toUpperCase();
  const sectionJournals = journals.filter((j) => (j.for || "").toUpperCase() === sectionFor);

  const pendingList = document.getElementById(`${sectionId}-pending-list`);
  const completedList = document.getElementById(`${sectionId}-completed-list`);
  if (!pendingList || !completedList) return;

  populateSectionFilterOptions(sectionId, sectionJournals);

  const filters = getSectionFilters(sectionId);
  const pendingFiltered = applySectionFilters(sectionJournals.filter((j) => j.status === "pending"), filters);
  const completedFiltered = applySectionFilters(sectionJournals.filter((j) => j.status === "completed"), filters);

  pendingList.innerHTML = "";
  completedList.innerHTML = "";

  pendingFiltered.forEach((journal, index) => pendingList.appendChild(makeItemSection(journal, index + 1)));
  completedFiltered.forEach((journal, index) => completedList.appendChild(makeItemSection(journal, index + 1)));

  const totalCountEl = document.getElementById(`${sectionId}-total-count`);
  const pendingCountEl = document.getElementById(`${sectionId}-pending-count`);
  const completedCountEl = document.getElementById(`${sectionId}-completed-count`);
  const total = sectionJournals.length;
  const pending = sectionJournals.filter((j) => j.status === "pending").length;
  const completed = sectionJournals.filter((j) => j.status === "completed").length;
  if (totalCountEl) totalCountEl.textContent = total;
  if (pendingCountEl) pendingCountEl.textContent = pending;
  if (completedCountEl) completedCountEl.textContent = completed;
}

function renderAllSectionMemorandums() {
  SECTIONS.forEach((id) => renderSectionMemorandums(id));
}

function getSectionListItems(sectionId, type) {
  if (sectionId === "admin") {
    if (type === "all") return [...journals];
    const status = type === "completed" ? "completed" : "pending";
    return journals.filter((j) => j.status === status);
  }
  const sectionFor = sectionId.toUpperCase();
  const status = type === "completed" ? "completed" : "pending";
  return journals.filter((j) => (j.for || "").toUpperCase() === sectionFor && j.status === status);
}

function openListModal(sectionId, type) {
  const items = getSectionListItems(sectionId, type);
  const sectionLabel = sectionId === "admin" ? "Admin" : sectionId.charAt(0).toUpperCase() + sectionId.slice(1);
  const listLabel = type === "all" ? "Total Memorandums" : type === "completed" ? "Complied" : "Pending Memorandums";

  let modal = document.getElementById("list-view-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "list-view-modal";
    modal.className = "list-view-modal-overlay hidden";
    modal.innerHTML = `
      <div class="list-view-modal-card">
        <h3 id="list-view-modal-title"></h3>
        <div class="list-view-modal-body">
          <div class="table-wrapper">
            <table class="journal-table journal-table-section list-view-modal-table">
              <thead><tr><th>ID</th><th>File</th><th>From</th><th>Subject</th><th>Memo Type</th><th>Source</th><th>Date</th></tr></thead>
              <tbody id="list-view-modal-tbody"></tbody>
            </table>
          </div>
          <p id="list-view-empty" class="text-muted" style="display:none">No items in this list.</p>
        </div>
        <div class="list-view-modal-actions">
          <button type="button" class="btn primary" id="list-view-save-btn">Save List (CSV)</button>
          <button type="button" class="btn list-view-close-btn">Close</button>
        </div>
      </div>
    `;
    const close = () => modal.classList.add("hidden");
    modal.querySelector(".list-view-close-btn").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.body.appendChild(modal);
  }

  document.getElementById("list-view-modal-title").textContent = `${sectionLabel} — ${listLabel}`;
  const tbody = document.getElementById("list-view-modal-tbody");
  const emptyEl = document.getElementById("list-view-empty");
  tbody.innerHTML = "";
  if (items.length === 0) {
    emptyEl.style.display = "";
  } else {
    emptyEl.style.display = "none";
    items.forEach((journal, index) => tbody.appendChild(makeItemSectionRowListModal(journal, index + 1)));
  }

  const saveBtn = document.getElementById("list-view-save-btn");
  saveBtn.replaceWith(saveBtn.cloneNode(true));
  document.getElementById("list-view-save-btn").addEventListener("click", () => {
    saveListAsCSV(items, sectionId, type);
  });

  modal.classList.remove("hidden");
}

function saveListAsCSV(items, sectionId, type) {
  const sectionLabel = sectionId === "admin" ? "Admin" : sectionId.charAt(0).toUpperCase() + sectionId.slice(1);
  const listLabel = type === "all" ? "Total Memorandums" : type === "completed" ? "Complied" : "Pending Memorandums";
  const headers = ["ID", "File", "From", "To", "Subject", "Memo Type", "Source", "Date"];
  const rows = items.map((j) => [
    String(j.id ?? ""),
    getJournalAttachments(j).map((a) => (a.name || "").replace(/"/g, '""')).join("; "),
    (j.from || "").replace(/"/g, '""'),
    (j.for || "").replace(/"/g, '""'),
    (j.subject || "").replace(/"/g, '""'),
    (j.memoType || "").replace(/"/g, '""'),
    (j.unitType || "").replace(/"/g, '""'),
    (j.date || "").replace(/"/g, '""'),
  ].map((c) => `"${c}"`).join(","));
  const csv = [headers.join(","), ...rows].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `RCEU13_${sectionLabel}_${listLabel.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function setupStatCardClicks() {
  document.addEventListener("click", (e) => {
    const card = e.target.closest(".stat-card-clickable");
    if (!card) return;
    const section = card.getAttribute("data-section");
    const type = card.getAttribute("data-type");
    if (section && type) openListModal(section, type);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = document.activeElement?.closest(".stat-card-clickable");
    if (!card) return;
    e.preventDefault();
    const section = card.getAttribute("data-section");
    const type = card.getAttribute("data-type");
    if (section && type) openListModal(section, type);
  });
}

function setupSectionMemorandums() {
  SECTIONS.forEach((sectionId) => {
    const searchEl = document.getElementById(`journal-search-${sectionId}`);
    const filters = document.querySelectorAll(`.section-memo-filter[data-section="${sectionId}"]`);
    const onChange = () => renderSectionMemorandums(sectionId);
    if (searchEl) searchEl.addEventListener("input", onChange);
    filters.forEach((el) => el.addEventListener("change", onChange));
  });
}

function setupJournalTabs() {
  document.querySelectorAll(".journal-tabs").forEach((tabsContainer) => {
    const tabs = tabsContainer.querySelectorAll(".journal-tab");
    const card = tabsContainer.closest(".card");
    const panels = card ? card.querySelectorAll(".journal-tab-panel") : document.querySelectorAll(".journal-tab-panel");

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const targetId = tab.getAttribute("data-tab") + "-panel";

        tabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");

        panels.forEach((panel) => {
          panel.classList.toggle("active", panel.id === targetId);
        });
      });
    });
  });
}

function setupJournalFilters() {
  const searchEl = document.getElementById("journal-search");
  const fromEl = document.getElementById("filter-from");
  const forEl = document.getElementById("filter-for");
  const subjectEl = document.getElementById("filter-subject");
  const dateEl = document.getElementById("filter-date");

  const onChange = () => renderJournalStatus();

  if (searchEl) searchEl.addEventListener("input", onChange);
  if (fromEl) fromEl.addEventListener("change", onChange);
  if (forEl) forEl.addEventListener("change", onChange);
  const memoTypeEl = document.getElementById("filter-memo-type");
  const unitTypeEl = document.getElementById("filter-unit-type");
  if (subjectEl) subjectEl.addEventListener("change", onChange);
  if (memoTypeEl) memoTypeEl.addEventListener("change", onChange);
  if (unitTypeEl) unitTypeEl.addEventListener("change", onChange);
  if (dateEl) dateEl.addEventListener("change", onChange);
}

function setupJournalUpload() {
  const uploadBtn = document.getElementById("upload-journal-btn");
  const fromInput = document.getElementById("journal-from");
  const forInput = document.getElementById("journal-for");
  const subjectInput = document.getElementById("journal-subject");
  const memoTypeInput = document.getElementById("journal-memo-type");
  const unitTypeInput = document.getElementById("journal-unit-type");
  const dateInput = document.getElementById("journal-date");
  const fileInput = document.getElementById("journal-files");

  if (!uploadBtn) return;

  uploadBtn.addEventListener("click", () => {
    const from = fromInput ? fromInput.value.trim() : "";
    const journalFor = forInput ? forInput.value : "";
    const subject = subjectInput ? subjectInput.value.trim() : "";
    const memoType = memoTypeInput ? memoTypeInput.value : "";
    const unitType = unitTypeInput ? unitTypeInput.value : "";
    const date = dateInput ? dateInput.value.trim() : "";

    if (!journalFor) {
      alert("Please select a section in the To field.");
      return;
    }
    const files = fileInput.files;
    if (!files || files.length === 0) {
      alert("Please select at least one memorandum file to upload.");
      return;
    }

    const fileList = Array.from(files);
    let readCount = 0;
    const attachments = [];

    const tryFinish = () => {
      readCount++;
      if (readCount === fileList.length) {
        addJournalEntry({ from, for: journalFor, subject, date, memoType, unitType, attachments });
        fileInput.value = "";
      }
    };

    fileList.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const isImage = file.type.startsWith("image/");
        attachments.push({
          name: file.name,
          fileData: isImage ? null : reader.result,
          preview: isImage ? reader.result : null,
          isImage,
          mimeType: file.type,
        });
        tryFinish();
      };
      reader.readAsDataURL(file);
    });
  });
}

function addTemplateEntry({ section, file, preview, fileData }) {
  const id = templateIdCounter++;
  templates.push({
    id,
    section,
    name: file.name,
    preview: preview || null,
    fileData: fileData || null,
    isImage: file.type.startsWith("image/"),
    mimeType: file.type,
    uploadedAt: new Date().toISOString(),
  });
  saveTemplatesToStorage();
  renderTemplates();
}

function renderTemplates() {
  const container = document.getElementById("templates-list");
  if (!container) return;

  container.innerHTML = "";

  templates.forEach((tpl) => {
    const row = document.createElement("div");
    row.className = "template-item";

    const left = document.createElement("div");
    left.className = "template-item-left";

    if (tpl.preview && tpl.isImage) {
      const wrap = document.createElement("button");
      wrap.type = "button";
      wrap.className = "template-thumbnail-wrap";
      wrap.setAttribute("aria-label", "View image");
      const thumb = document.createElement("img");
      thumb.className = "template-thumbnail";
      thumb.src = tpl.preview;
      thumb.alt = tpl.name;
      wrap.appendChild(thumb);
      wrap.addEventListener("click", () => showImageView(tpl.preview, tpl.name));
      left.appendChild(wrap);
    } else {
      const wrap = document.createElement("button");
      wrap.type = "button";
      wrap.className = "template-file-icon-wrap";
      wrap.setAttribute("aria-label", "View or download file");
      wrap.textContent = "📄";
      wrap.addEventListener("click", () => openFileDoc(tpl));
      left.appendChild(wrap);
    }

    const title = document.createElement("span");
    title.className = "template-title";
    title.textContent = tpl.name;

    const meta = document.createElement("span");
    meta.className = "template-meta";
    meta.textContent = tpl.section;

    left.appendChild(title);
    row.appendChild(left);
    row.appendChild(meta);

    container.appendChild(row);
  });
}

function setupTemplateUpload() {
  const sectionSelect = document.getElementById("template-section");
  const fileInput = document.getElementById("template-file");
  const uploadBtn = document.getElementById("upload-template-btn");

  if (!uploadBtn) return;

  uploadBtn.addEventListener("click", () => {
    const section = sectionSelect.value;
    const file = fileInput.files && fileInput.files[0];

    if (!file) {
      alert("Please choose a template file to upload.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (file.type.startsWith("image/")) {
        addTemplateEntry({ section, file, preview: reader.result });
      } else {
        addTemplateEntry({ section, file, fileData: reader.result });
      }
      fileInput.value = "";
    };
    reader.readAsDataURL(file);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  loadFromStorage();
  setupLogin();
  setupLogout();
  setupNavigation();
  setupJournalUpload();
  setupJournalTabs();
  setupJournalFilters();
  setupSectionMemorandums();
  setupStatCardClicks();
  setupTemplateUpload();
  updateNavBadges();
  renderJournalStatus();
  renderTemplates();
  const profileBtn = document.getElementById("profile-btn");
  if (profileBtn) {
    profileBtn.addEventListener("click", () => {
      showProfileModal();
    });
  }
  updateProfileUI();
});

