/* =========================================================================
   SUPABASE CLOUD SYNC BRIDGE (OFFLINE-FIRST WITH LOCALSTORAGE)
   ========================================================================= */
const TAS_SUPABASE_URL = "https://bfjaytjjhudiozrgouzq.supabase.co";
const TAS_SUPABASE_KEY = "sb_publishable_JARz3WIkg21lwnvpgyOzlw_J0SxLhHd";
const TAS_CLOUD_ROW_ID = "tambarare_main_state";

const tasSupabaseClient =
  typeof window !== "undefined" &&
  window.supabase &&
  typeof window.supabase.createClient === "function"
    ? window.supabase.createClient(TAS_SUPABASE_URL, TAS_SUPABASE_KEY)
    : null;

let tasCloudSyncTimer = null;
let tasIsApplyingCloudData = false;

function buildTasCloudSnapshot() {
  return {
    students: Array.isArray(studentsData) ? studentsData : [],
    workflow: workflowState && typeof workflowState === "object" ? workflowState : {},
    users: Array.isArray(staffUsers) ? staffUsers : [],
    newsPosts: Array.isArray(newsPosts) ? newsPosts : [],
    newsReadMap: newsReadMap && typeof newsReadMap === "object" ? newsReadMap : {},
    meetingNotice: meetingNoticeData && typeof meetingNoticeData === "object" ? meetingNoticeData : {},
    smsTracking: Array.isArray(smsTrackingLogs) ? smsTrackingLogs : [],
    invigilators: Array.isArray(registeredInvigilators) ? registeredInvigilators : [],
    timetableStore: timetableStore && typeof timetableStore === "object" ? timetableStore : { byContext: {} },
    reportFormula: reportFormula && typeof reportFormula === "object" ? reportFormula : {},
    schoolSettings: schoolSettings && typeof schoolSettings === "object" ? schoolSettings : {}
  };
}

async function pushTasStateToSupabaseNow() {
  if (!tasSupabaseClient || tasIsApplyingCloudData) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;

  try {
    const payload = {
      id: TAS_CLOUD_ROW_ID,
      data: buildTasCloudSnapshot(),
      updated_at: new Date().toISOString()
    };
    const { error } = await tasSupabaseClient
      .from("tas_state")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      console.warn("TAS Supabase sync warning:", error.message);
    }
  } catch (err) {
    console.warn("TAS Supabase sync error:", err?.message || err);
  }
}

function scheduleTasCloudSync() {
  if (tasIsApplyingCloudData) return;
  if (tasCloudSyncTimer) {
    clearTimeout(tasCloudSyncTimer);
  }
  tasCloudSyncTimer = setTimeout(() => {
    pushTasStateToSupabaseNow();
  }, 350);
}

function applyCloudSnapshotToLocalStorage(cloudData) {
  if (!cloudData || typeof cloudData !== "object") return false;

  const hasAnyArrayOrObj =
    (Array.isArray(cloudData.students) && cloudData.students.length > 0) ||
    (Array.isArray(cloudData.users) && cloudData.users.length > 0) ||
    (Array.isArray(cloudData.newsPosts) && cloudData.newsPosts.length > 0) ||
    (cloudData.workflow && Object.keys(cloudData.workflow).length > 0) ||
    (cloudData.schoolSettings && Object.keys(cloudData.schoolSettings).length > 0);

  const localHasStudents = Array.isArray(studentsData) && studentsData.length > 0;
  const localHasUsers = Array.isArray(staffUsers) && staffUsers.length > 0;

  if (!hasAnyArrayOrObj && (localHasStudents || localHasUsers)) {
    return false;
  }

  tasIsApplyingCloudData = true;
  try {
    if (Array.isArray(cloudData.students)) {
      studentsData = cloudData.students;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(studentsData));
    }
    if (cloudData.workflow && typeof cloudData.workflow === "object") {
      workflowState = cloudData.workflow;
      localStorage.setItem(WORKFLOW_KEY, JSON.stringify(workflowState));
    }
    if (Array.isArray(cloudData.users)) {
      staffUsers = cloudData.users;
      localStorage.setItem(USERS_KEY, JSON.stringify(staffUsers));
    }
    if (Array.isArray(cloudData.newsPosts)) {
      newsPosts = cloudData.newsPosts;
      localStorage.setItem(NEWS_KEY, JSON.stringify(newsPosts));
    }
    if (cloudData.newsReadMap && typeof cloudData.newsReadMap === "object") {
      newsReadMap = cloudData.newsReadMap;
      localStorage.setItem(NEWS_READ_KEY, JSON.stringify(newsReadMap));
    }
    if (cloudData.meetingNotice && typeof cloudData.meetingNotice === "object") {
      meetingNoticeData = { ...meetingNoticeData, ...cloudData.meetingNotice };
      localStorage.setItem(MEETING_KEY, JSON.stringify(meetingNoticeData));
    }
    if (Array.isArray(cloudData.smsTracking)) {
      smsTrackingLogs = cloudData.smsTracking;
      localStorage.setItem(SMS_TRACK_KEY, JSON.stringify(smsTrackingLogs));
    }
    if (Array.isArray(cloudData.invigilators)) {
      registeredInvigilators = cloudData.invigilators;
      localStorage.setItem(INVIGILATORS_KEY, JSON.stringify(registeredInvigilators));
    }
    if (cloudData.timetableStore && typeof cloudData.timetableStore === "object") {
      timetableStore = {
        byContext: cloudData.timetableStore.byContext || {}
      };
      localStorage.setItem(TIMETABLE_KEY, JSON.stringify(timetableStore));
    }
    if (cloudData.reportFormula && typeof cloudData.reportFormula === "object") {
      reportFormula = {
        mazoeziExams: Array.isArray(cloudData.reportFormula.mazoeziExams)
          ? cloudData.reportFormula.mazoeziExams
          : ["WEEKLY TEST", "MONTHLY TEST", "MID-TERM TEST"],
        termExam: cloudData.reportFormula.termExam || "ANNUAL EXAM"
      };
      localStorage.setItem(FORMULA_KEY, JSON.stringify(reportFormula));
    }
    if (cloudData.schoolSettings && typeof cloudData.schoolSettings === "object") {
      schoolSettings = {
        ...schoolSettings,
        ...cloudData.schoolSettings,
        classTeachers: {
          I: "", II: "", III: "", IV: "",
          ...(cloudData.schoolSettings.classTeachers || {})
        },
        classSigs: {
          I: "", II: "", III: "", IV: "",
          ...(cloudData.schoolSettings.classSigs || {})
        }
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
    }
    return true;
  } finally {
    tasIsApplyingCloudData = false;
  }
}

async function hydrateTasStateFromSupabase() {
  if (!tasSupabaseClient) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;

  try {
    const { data, error } = await tasSupabaseClient
      .from("tas_state")
      .select("data, updated_at")
      .eq("id", TAS_CLOUD_ROW_ID)
      .maybeSingle();

    if (error) {
      console.warn("TAS Supabase load warning:", error.message);
      return;
    }

    if (data && data.data) {
      const applied = applyCloudSnapshotToLocalStorage(data.data);
      if (applied) {
        applyLogoAndSettings();
        if (currentUser) {
          refreshState();
        }
      }
    } else {
      const localHasAny =
        (Array.isArray(studentsData) && studentsData.length > 0) ||
        (Array.isArray(staffUsers) && staffUsers.length > 0);
      if (localHasAny) {
        await pushTasStateToSupabaseNow();
      }
    }
  } catch (err) {
    console.warn("TAS Supabase load error:", err?.message || err);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    hydrateTasStateFromSupabase().then(() => {
      pushTasStateToSupabaseNow();
    });
  });
}

const START_YEAR = 2022;
const YEARS_AHEAD = 30;
const DEFAULT_YEAR = 2026;
const STORAGE_KEY = "tambarare_students_v3";
const SETTINGS_KEY = "tambarare_settings_v3";
const WORKFLOW_KEY = "tambarare_workflow_v2";
const FORMULA_KEY = "tambarare_report_formula_v1";
const USERS_KEY = "tambarare_staff_users_v1";
const SESSION_KEY = "tambarare_active_session_v1";
const NEWS_KEY = "tambarare_news_posts_v1";
const NEWS_READ_KEY = "tambarare_news_read_by_user_v1";
const MEETING_KEY = "tambarare_meeting_notice_v1";
const SMS_TRACK_KEY = "tambarare_sms_tracking_v1";
const TIMETABLE_KEY = "tambarare_timetable_v1";
const INVIGILATORS_KEY = "tambarare_invigilators_v1";
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const SUBJECTS = [
  "HTM", "CIVICS", "HISTORY", "GEOGRAPHY", "KISWAHILI", "ENGLISH",
  "CHEMISTRY", "PHYSICS", "BIOLOGY", "MATHEMATICS", "B-STUDIES"
];
const FORM_I_EXTRA_SUBJECTS = ["EDK", "SPORTS AND GAMES", "COMPUTER SCIENCE"];
const FORM_IV_2027_SUBJECTS = [
  "HISTORY", "GEOGRAPHY", "KISWAHILI", "ENGLISH",
  "CHEMISTRY", "PHYSICS", "BIOLOGY", "MATHEMATICS"
];
const SUBJECT_CODES = {
  "CIVICS": "011",
  "HISTORY": "012",
  "GEOGRAPHY": "013",
  "KISWAHILI": "021",
  "ENGLISH": "022",
  "PHYSICS": "031",
  "CHEMISTRY": "032",
  "BIOLOGY": "033",
  "MATHEMATICS": "041",
  "HTM": "060",
  "B-STUDIES": "065",
  "EDK": "071",
  "SPORTS AND GAMES": "072",
  "COMPUTER SCIENCE": "073"
};
const BEHAVIOR_ITEMS = [
  "Utii bila Shuruti",
  "Mahudhurio Darasani",
  "Usafi Binafsi",
  "Utii kazini/darasani",
  "Ushirikiano na Wenzie",
  "Heshima kwa wote",
  "Kushiriki Michezo"
];
const FEE_ITEMS = ["ADA", "REAM", "MAHAFALI", "REMIDUAL", "CHAKULA"];
const ROLE_TITLES = {
  academic: "Academic Master",
  headmaster: "Head of School",
  class_teacher: "Class Teacher",
  subject_teacher: "Subject Teacher",
  accountant: "Accountant"
};
const ROLE_LABELS = {
  academic: "Academic Master — Registers students & subjects, manages master sheet & timetables, approves/returns subject marks, configures report formula, publishes academic announcements to NEWS, sends to H.O.S, sends SMS, and prints reports.",
  headmaster: "Head of School — Reviews results sent by Academic Master, approves them, publishes school news/photos or noticeboard results PDF documents to NEWS, and manages/deletes staff accounts.",
  class_teacher: "Class Teacher — Oversees assigned class performance & result analysis, class conduct/comments, student reports, and reads school NEWS.",
  subject_teacher: "Subject Teacher — Enters marks for own subject, sends to Academic Office for approval, prints subject results, and reads school NEWS.",
  accountant: "Accountant — Views student reports, fills contributions/debts (Michango na Madeni) by class or student, and reads school NEWS."
};
const ROLE_ALLOWED_TABS = {
  academic: ["reportSection", "marksSection", "analysisSection", "timetableSection", "newsSection", "smsSection", "settingsSection"],
  headmaster: ["reportSection", "marksSection", "analysisSection", "newsSection"],
  class_teacher: ["reportSection", "analysisSection", "newsSection"],
  subject_teacher: ["marksSection", "newsSection"],
  accountant: ["reportSection", "newsSection"]
};
let studentsData = [];
let workflowState = {};
let staffUsers = [];
let currentUser = null;
let newsPosts = [];
let newsReadMap = {};
let draftNewsImageDataUrl = "";
let smsTrackingLogs = [];
let registeredInvigilators = [];
let activeTimetableMode = "exam";
let editingExamSlotIndex = -1;
let isInvigEditingActive = false;
let idleLogoutTimer = null;
let idleMonitorBound = false;
let pendingDuplicateStudent = null;
let timetableStore = {
  byContext: {}
};
let meetingNoticeData = {
  date: "",
  time: "",
  venue: "",
  agenda: "",
  message: ""
};
let reportFormula = {
  mazoeziExams: ["WEEKLY TEST", "MONTHLY TEST", "MID-TERM TEST"],
  termExam: "ANNUAL EXAM"
};
let schoolSettings = {
  logoDataUrl: "",
  headName: "",
  headSig: "",
  reportDate: "",
  officePhones: "",
  closingNotice: "",
  classTeachers: { I: "", II: "", III: "", IV: "" },
  classSigs: { I: "", II: "", III: "", IV: "" }
};
function canAccessBackupControls() {
  const role = getEffectiveRole();
  return role === "academic" || role === "headmaster";
}
function showSystemModal(options) {
  const {
    title = "Confirmation",
    message = "",
    confirmText = "Confirm",
    cancelText = "Cancel",
    showCancel = true,
    onConfirm = null,
    onCancel = null
  } = options || {};
  let backdrop = document.getElementById("tambarareSystemModalBackdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "tambarareSystemModalBackdrop";
    backdrop.style.cssText = [
      "position:fixed",
      "inset:0",
      "background:rgba(15, 23, 42, 0.58)",
      "display:flex",
      "align-items:center",
      "justify-content:center",
      "z-index:99999",
      "padding:16px"
    ].join(";");
    document.body.appendChild(backdrop);
  }
  backdrop.innerHTML = `
    <div style="background:#ffffff; border-radius:10px; max-width:440px; width:100%; box-shadow:0 20px 45px rgba(15,23,42,0.28); overflow:hidden; border:1px solid #cbd5e1; font-family:inherit;">
      <div style="background:#065f46; color:#ffffff; padding:12px 16px; font-weight:700; font-size:15px; display:flex; align-items:center; justify-content:space-between;">
        <span>${escapeHtml(title)}</span>
        <button type="button" id="sysModalCloseX" style="background:transparent; border:none; color:#ffffff; font-size:18px; line-height:1; cursor:pointer; padding:0 4px;">&times;</button>
      </div>
      <div style="padding:16px; color:#1e293b; font-size:13.5px; line-height:1.5; white-space:pre-line;">${escapeHtml(message)}</div>
      <div style="padding:12px 16px; background:#f8fafc; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end; gap:8px;">
        ${showCancel ? `<button type="button" id="sysModalCancelBtn" style="padding:7px 14px; border-radius:6px; border:1px solid #94a3b8; background:#ffffff; color:#334155; font-weight:600; cursor:pointer;">${escapeHtml(cancelText)}</button>` : ""}
        <button type="button" id="sysModalConfirmBtn" style="padding:7px 16px; border-radius:6px; border:none; background:#047857; color:#ffffff; font-weight:600; cursor:pointer;">${escapeHtml(confirmText)}</button>
      </div>
    </div>
  `;
  backdrop.classList.remove("hidden");
  backdrop.style.display = "flex";
  const closeModal = () => {
    backdrop.style.display = "none";
    backdrop.classList.add("hidden");
  };
  const confirmBtn = document.getElementById("sysModalConfirmBtn");
  const cancelBtn = document.getElementById("sysModalCancelBtn");
  const closeX = document.getElementById("sysModalCloseX");
  if (confirmBtn) {
    confirmBtn.onclick = () => {
      closeModal();
      if (typeof onConfirm === "function") onConfirm();
    };
  }
  if (cancelBtn) {
    cancelBtn.onclick = () => {
      closeModal();
      if (typeof onCancel === "function") onCancel();
    };
  }
  if (closeX) {
    closeX.onclick = () => {
      closeModal();
      if (typeof onCancel === "function") onCancel();
    };
  }
}
function showSystemAlert(message, title = "System Notice") {
  showSystemModal({
    title,
    message,
    confirmText: "OK",
    showCancel: false
  });
}
function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function escapeJsSingleQuote(str) {
  return String(str ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, " ");
}
async function hashPassword(plainPassword) {
  const salted = `TAMBARARE_SALT_V1::${plainPassword}`;
  try {
    if (typeof window !== "undefined" && window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(salted);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return "sha256$" + hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch (e) {}
  return "plain_fallback$" + btoa(unescape(encodeURIComponent(salted)));
}
function validatePasswordStrength(password, fullName = "") {
  if (!password || password.length < 6) {
    return {
      valid: false,
      message: "Nenosiri lazima liwe na angalau herufi au tarakimu 6 (minimum 6 characters)."
    };
  }
  const cleanPass = password.trim().toLowerCase();
  const cleanName = fullName.trim().toLowerCase();
  if (cleanName && (cleanPass === cleanName || cleanPass.replace(/\s+/g, "") === cleanName.replace(/\s+/g, ""))) {
    return {
      valid: false,
      message: "Nenosiri haliruhusiwi kufanana na jina lako la mtumiaji."
    };
  }
  const nameParts = cleanName.split(/\s+/).filter((p) => p.length >= 3);
  if (nameParts.some((part) => cleanPass === part)) {
    return {
      valid: false,
      message: "Nenosiri haliruhusiwi kuwa jina lako pekee. Ongeza namba au herufi nyingine."
    };
  }
  return { valid: true, message: "" };
}
function resetIdleTimer() {
  if (!currentUser) return;
  if (idleLogoutTimer) clearTimeout(idleLogoutTimer);
  try {
    const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (sess) {
      sess.lastActivityAt = Date.now();
      localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    }
  } catch (e) {}
  idleLogoutTimer = setTimeout(() => {
    if (currentUser) {
      logoutUser();
      setAuthMessage("Kikao kimefungwa kiotomatiki kwa sababu hakikutumika kwa dakika 15 (Usalama wa kifaa cha pamoja).", true);
    }
  }, IDLE_TIMEOUT_MS);
}
function startIdleSessionMonitor() {
  if (!idleMonitorBound) {
    ["click", "keydown", "mousemove", "touchstart", "scroll"].forEach((evt) => {
      window.addEventListener(evt, resetIdleTimer, { passive: true });
    });
    idleMonitorBound = true;
  }
  resetIdleTimer();
}
function stopIdleSessionMonitor() {
  if (idleLogoutTimer) {
    clearTimeout(idleLogoutTimer);
    idleLogoutTimer = null;
  }
}
function getAllKnownSubjects() {
  const merged = [...SUBJECTS];
  FORM_I_EXTRA_SUBJECTS.forEach((s) => {
    if (!merged.includes(s)) merged.push(s);
  });
  return merged;
}
function getAvailableSubjectsForForm(form = null, year = null) {
  const activeForm = form || document.getElementById("marksFormSelect")?.value || "I";
  const activeYear = String(year || document.getElementById("yearSelect")?.value || DEFAULT_YEAR);
  if (activeForm === "IV" && activeYear === "2027") {
    return [...FORM_IV_2027_SUBJECTS];
  }
  if (activeForm === "I") {
    const baseI = SUBJECTS.filter((s) => s !== "CIVICS");
    return [...baseI, ...FORM_I_EXTRA_SUBJECTS];
  }
  return SUBJECTS.filter((s) => s !== "CIVICS" || activeForm === "III");
}
function getStudentSubjects(student, form = null, year = null) {
  const targetForm = form || student.form;
  const available = getAvailableSubjectsForForm(targetForm, year);
  if (Array.isArray(student.subjects) && student.subjects.length > 0) {
    const valid = student.subjects.filter((s) => available.includes(s));
    if (valid.length > 0) return valid;
  }
  return available;
}
function getSubjectCode(subName, idx = 0) {
  if (SUBJECT_CODES[subName]) return SUBJECT_CODES[subName];
  return String(idx + 1).padStart(3, "0");
}
function getInitials(fullName) {
  if (!fullName) return "";
  return fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase())
    .join(".");
}
function sortStudentsFemaleThenMaleAZ(list) {
  return [...list].sort((a, b) => {
    const gA = (a.gender || "M").toUpperCase() === "F" ? 0 : 1;
    const gB = (b.gender || "M").toUpperCase() === "F" ? 0 : 1;
    if (gA !== gB) return gA - gB;
    return String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" });
  });
}
function loadAllData() {
  try {
    const savedStudents = localStorage.getItem(STORAGE_KEY);
    studentsData = savedStudents ? JSON.parse(savedStudents) : [];
  } catch (e) {
    studentsData = [];
  }
  try {
    const savedWorkflow = localStorage.getItem(WORKFLOW_KEY);
    workflowState = savedWorkflow ? JSON.parse(savedWorkflow) : {};
  } catch (e) {
    workflowState = {};
  }
  try {
    const savedUsers = localStorage.getItem(USERS_KEY);
    staffUsers = savedUsers ? JSON.parse(savedUsers) : [];
  } catch (e) {
    staffUsers = [];
  }
  try {
    const savedSession = localStorage.getItem(SESSION_KEY);
    const parsedSession = savedSession ? JSON.parse(savedSession) : null;
    if (parsedSession && parsedSession.lastActivityAt && (Date.now() - parsedSession.lastActivityAt > IDLE_TIMEOUT_MS)) {
      localStorage.removeItem(SESSION_KEY);
      currentUser = null;
    } else {
      currentUser = parsedSession;
    }
  } catch (e) {
    currentUser = null;
  }
  try {
    const savedNews = localStorage.getItem(NEWS_KEY);
    newsPosts = savedNews ? JSON.parse(savedNews) : [];
  } catch (e) {
    newsPosts = [];
  }
  try {
    const savedRead = localStorage.getItem(NEWS_READ_KEY);
    newsReadMap = savedRead ? JSON.parse(savedRead) : {};
  } catch (e) {
    newsReadMap = {};
  }
  try {
    const savedSmsLogs = localStorage.getItem(SMS_TRACK_KEY);
    smsTrackingLogs = savedSmsLogs ? JSON.parse(savedSmsLogs) : [];
  } catch (e) {
    smsTrackingLogs = [];
  }
  try {
    const savedInvig = localStorage.getItem(INVIGILATORS_KEY);
    registeredInvigilators = savedInvig ? JSON.parse(savedInvig) : [];
  } catch (e) {
    registeredInvigilators = [];
  }
  try {
    const savedTimetable = localStorage.getItem(TIMETABLE_KEY);
    if (savedTimetable) {
      const parsedTt = JSON.parse(savedTimetable);
      timetableStore = {
        byContext: parsedTt?.byContext || {}
      };
    }
  } catch (e) {
    timetableStore = { byContext: {} };
  }
  try {
    const savedMeeting = localStorage.getItem(MEETING_KEY);
    if (savedMeeting) {
      meetingNoticeData = { ...meetingNoticeData, ...JSON.parse(savedMeeting) };
    }
  } catch (e) {}
  try {
    const savedFormula = localStorage.getItem(FORMULA_KEY);
    if (savedFormula) {
      const pf = JSON.parse(savedFormula);
      reportFormula = {
        mazoeziExams: Array.isArray(pf.mazoeziExams) ? pf.mazoeziExams : ["WEEKLY TEST", "MONTHLY TEST", "MID-TERM TEST"],
        termExam: pf.termExam || "ANNUAL EXAM"
      };
    }
  } catch (e) {}
  try {
    const savedSettings = localStorage.getItem(SETTINGS_KEY);
    if (savedSettings) {
      const parsed = JSON.parse(savedSettings);
      schoolSettings = {
        ...schoolSettings,
        ...parsed,
        classTeachers: {
          I: "", II: "", III: "", IV: "",
          ...(parsed.classTeachers || {})
        },
        classSigs: {
          I: "", II: "", III: "", IV: "",
          ...(parsed.classSigs || {})
        }
      };
    }
  } catch (e) {}
}
function saveStudents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(studentsData));
  scheduleTasCloudSync();
}
function saveWorkflow() {
  localStorage.setItem(WORKFLOW_KEY, JSON.stringify(workflowState));
  scheduleTasCloudSync();
}
function saveUsers() {
  localStorage.setItem(USERS_KEY, JSON.stringify(staffUsers));
  scheduleTasCloudSync();
}
function saveNewsPosts() {
  localStorage.setItem(NEWS_KEY, JSON.stringify(newsPosts));
  scheduleTasCloudSync();
}
function saveNewsReadMap() {
  localStorage.setItem(NEWS_READ_KEY, JSON.stringify(newsReadMap));
  scheduleTasCloudSync();
}
function saveMeetingStorage() {
  localStorage.setItem(MEETING_KEY, JSON.stringify(meetingNoticeData));
  scheduleTasCloudSync();
}
function saveSmsTracking() {
  localStorage.setItem(SMS_TRACK_KEY, JSON.stringify(smsTrackingLogs));
  scheduleTasCloudSync();
}
function saveRegisteredInvigilators() {
  localStorage.setItem(INVIGILATORS_KEY, JSON.stringify(registeredInvigilators));
  scheduleTasCloudSync();
}
function saveTimetableStore() {
  localStorage.setItem(TIMETABLE_KEY, JSON.stringify(timetableStore));
  scheduleTasCloudSync();
}
function togglePasswordVisibility(inputId, btnEl) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isHidden = inp.type === "password";
  inp.type = isHidden ? "text" : "password";
  if (btnEl) {
    btnEl.textContent = isHidden ? "Hide" : "Show";
  }
}
function clearAuthInputsForSecurity() {
  const fields = [
    "loginIdentifier", "loginPassword",
    "regFirstName", "regMiddleName", "regSurName", "regPassword",
    "forgotIdentifier", "newResetPassword"
  ];
  fields.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.value = "";
      if (el.type === "text" && id.toLowerCase().includes("password")) {
        el.type = "password";
      }
    }
  });
  const regClassSel = document.getElementById("regClassSelect");
  if (regClassSel) regClassSel.value = "";
  const regSubSel = document.getElementById("regSubjectSelect");
  if (regSubSel) regSubSel.value = "";
  document.querySelectorAll(".btn-eye").forEach((btn) => {
    btn.textContent = "Show";
  });
}
function setAuthMessage(text, isError = false) {
  const el = document.getElementById("authMessage");
  if (!el) return;
  el.textContent = text;
  el.classList.remove("hidden");
  el.style.backgroundColor = isError ? "#fef2f2" : "#ecfdf5";
  el.style.color = isError ? "#991b1b" : "#065f46";
  el.style.borderColor = isError ? "#fca5a5" : "#6ee7b7";
}
function toggleRegisterRoleFields() {
  const roleVal = document.getElementById("regRoleSelect")?.value;
  const subWrap = document.getElementById("regSubjectWrap");
  const subSel = document.getElementById("regSubjectSelect");
  const classWrap = document.getElementById("regClassWrap");
  const classSel = document.getElementById("regClassSelect");
  if (subWrap && subSel) {
    const allSubs = getAllKnownSubjects();
    if (subSel.options.length === 0) {
      subSel.innerHTML = `<option value="">-- Optional (Select in Marks Sheet) --</option>` +
        allSubs.map((s) => `<option value="${s}">${s}</option>`).join("");
    }
    subWrap.classList.toggle("hidden", roleVal !== "subject_teacher");
    if (roleVal !== "subject_teacher") {
      subSel.value = "";
    }
  }
  if (classWrap && classSel) {
    const isClassTeacher = roleVal === "class_teacher";
    classWrap.classList.toggle("hidden", !isClassTeacher);
    classSel.required = isClassTeacher;
    if (!isClassTeacher) {
      classSel.value = "";
    }
  }
}
function switchAuthMode(mode) {
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const forgotForm = document.getElementById("forgotForm");
  const tabLogin = document.getElementById("tabBtnLogin");
  const tabRegister = document.getElementById("tabBtnRegister");
  const msgEl = document.getElementById("authMessage");
  if (msgEl) msgEl.classList.add("hidden");
  if (loginForm) loginForm.classList.toggle("hidden", mode !== "login");
  if (registerForm) registerForm.classList.toggle("hidden", mode !== "register");
  if (forgotForm) forgotForm.classList.toggle("hidden", mode !== "forgot");
  if (tabLogin) tabLogin.classList.toggle("active", mode === "login");
  if (tabRegister) tabRegister.classList.toggle("active", mode === "register");
  if (mode === "register") {
    toggleRegisterRoleFields();
  }
}
async function handleRegister(event) {
  if (event) event.preventDefault();
  const firstName = document.getElementById("regFirstName").value.trim().toUpperCase();
  const middleName = document.getElementById("regMiddleName").value.trim().toUpperCase();
  const surName = document.getElementById("regSurName").value.trim().toUpperCase();
  const role = document.getElementById("regRoleSelect").value;
  const subject = role === "subject_teacher" ? (document.getElementById("regSubjectSelect")?.value || "") : "";
  const assignedClass = role === "class_teacher" ? (document.getElementById("regClassSelect")?.value || "") : "";
  const password = document.getElementById("regPassword").value;
  if (!firstName || !surName || !password) {
    setAuthMessage("Please enter First Name, Surname, and Password.", true);
    return;
  }
  if (role === "class_teacher" && !assignedClass) {
    setAuthMessage("Lazima uchague darasa (Form I – IV) unapojisajiri kama Class Teacher.", true);
    document.getElementById("regClassSelect")?.focus();
    return;
  }
  const fullName = [firstName, middleName, surName].filter(Boolean).join(" ");
  const strength = validatePasswordStrength(password, fullName);
  if (!strength.valid) {
    setAuthMessage(strength.message, true);
    document.getElementById("regPassword")?.focus();
    return;
  }
  const passwordHash = await hashPassword(password);
  const existingIdx = staffUsers.findIndex(
    (u) => u.fullName.toLowerCase() === fullName.toLowerCase() && u.role === role
  );
  const userObj = {
    id: existingIdx >= 0 ? staffUsers[existingIdx].id : Date.now(),
    firstName,
    middleName,
    surName,
    fullName,
    role,
    subject,
    assignedClass,
    passwordHash
  };
  if (existingIdx >= 0) {
    staffUsers[existingIdx] = userObj;
  } else {
    staffUsers.push(userObj);
  }
  saveUsers();
  document.getElementById("registerForm").reset();
  toggleRegisterRoleFields();
  setAuthMessage(`Registration successful for ${fullName}. Please login with your name and password.`);
  switchAuthMode("login");
  document.getElementById("loginIdentifier").value = fullName;
}
async function handleLogin(event) {
  if (event) event.preventDefault();
  const ident = document.getElementById("loginIdentifier").value.trim().replace(/\s+/g, " ").toUpperCase();
  const password = document.getElementById("loginPassword").value;
  const hashedInput = await hashPassword(password);
  let matchedIdx = -1;
  for (let i = 0; i < staffUsers.length; i++) {
    const u = staffUsers[i];
    if (u.fullName.toUpperCase() !== ident) continue;
    if (u.passwordHash && u.passwordHash === hashedInput) {
      matchedIdx = i;
      break;
    }
    if (!u.passwordHash && u.password && u.password === password) {
      staffUsers[i].passwordHash = hashedInput;
      delete staffUsers[i].password;
      saveUsers();
      matchedIdx = i;
      break;
    }
  }
  if (matchedIdx === -1) {
    setAuthMessage("Wrong password or username", true);
    return;
  }
  activateSession(staffUsers[matchedIdx]);
}
async function handleResetPassword(event) {
  if (event) event.preventDefault();
  const ident = document.getElementById("forgotIdentifier").value.trim().replace(/\s+/g, " ").toUpperCase();
  const role = document.getElementById("forgotRoleSelect").value;
  const newPass = document.getElementById("newResetPassword").value;
  const userIdx = staffUsers.findIndex(
    (u) => u.fullName.toUpperCase() === ident && u.role === role
  );
  if (userIdx === -1) {
    setAuthMessage("Wrong password or username", true);
    return;
  }
  const strength = validatePasswordStrength(newPass, ident);
  if (!strength.valid) {
    setAuthMessage(strength.message, true);
    document.getElementById("newResetPassword")?.focus();
    return;
  }
  staffUsers[userIdx].passwordHash = await hashPassword(newPass);
  delete staffUsers[userIdx].password;
  saveUsers();
  document.getElementById("forgotForm").reset();
  setAuthMessage("New password saved. Please login now.");
  switchAuthMode("login");
  document.getElementById("loginIdentifier").value = ident;
}
function enforceClassTeacherClassScope() {
  const role = getEffectiveRole();
  if (role !== "class_teacher" || !currentUser?.assignedClass) return;
  const cls = currentUser.assignedClass;
  const repFormSel = document.getElementById("reportFormSelect");
  if (repFormSel) {
    repFormSel.value = cls;
    repFormSel.disabled = true;
  }
  const ctFormSel = document.getElementById("classMetaFormSelect");
  if (ctFormSel) {
    ctFormSel.value = cls;
    ctFormSel.disabled = true;
  }
  const anaFormSel = document.getElementById("analysisFormSelect");
  if (anaFormSel) {
    anaFormSel.value = cls;
    anaFormSel.disabled = true;
  }
}
function activateSession(user) {
  const safeUser = { ...user, lastActivityAt: Date.now() };
  delete safeUser.password;
  delete safeUser.passwordHash;
  currentUser = safeUser;
  localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
  startIdleSessionMonitor();
  document.getElementById("authGate").classList.add("hidden");
  document.getElementById("appShell").classList.remove("hidden");
  const roleSelect = document.getElementById("roleSelect");
  if (roleSelect) {
    roleSelect.value = user.role;
    roleSelect.disabled = true;
  }
  const subSel = document.getElementById("teacherSubjectSelect");
  if (user.role === "subject_teacher") {
    const allSubs = getAllKnownSubjects();
    if (subSel && (!Array.from(subSel.options).some((o) => o.value === user.subject) || subSel.options.length === 0)) {
      subSel.innerHTML = allSubs.map((s) => `<option value="${s}">${s}</option>`).join("");
    }
    if (user.subject && subSel) {
      subSel.value = user.subject;
    }
    if (subSel) {
      subSel.disabled = false;
    }
  } else if (subSel) {
    subSel.disabled = false;
  }
  applyRolePermissions();
  enforceClassTeacherClassScope();
  refreshState();
}
function logoutUser() {
  stopIdleSessionMonitor();
  currentUser = null;
  localStorage.removeItem(SESSION_KEY);
  clearAuthInputsForSecurity();
  closeNewsPdfViewer();
  document.getElementById("appShell").classList.add("hidden");
  document.getElementById("authGate").classList.remove("hidden");
  switchAuthMode("login");
}
function bindAuthEvents() {
  const tabLogin = document.getElementById("tabBtnLogin");
  const tabRegister = document.getElementById("tabBtnRegister");
  const btnForgot = document.getElementById("btnForgotPassword");
  const btnBack = document.getElementById("btnBackToLogin");
  const regRole = document.getElementById("regRoleSelect");
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const forgotForm = document.getElementById("forgotForm");
  if (tabLogin) tabLogin.addEventListener("click", () => switchAuthMode("login"));
  if (tabRegister) tabRegister.addEventListener("click", () => switchAuthMode("register"));
  if (btnForgot) btnForgot.addEventListener("click", () => switchAuthMode("forgot"));
  if (btnBack) btnBack.addEventListener("click", () => switchAuthMode("login"));
  if (regRole) regRole.addEventListener("change", toggleRegisterRoleFields);
  if (loginForm) loginForm.addEventListener("submit", handleLogin);
  if (registerForm) registerForm.addEventListener("submit", handleRegister);
  if (forgotForm) forgotForm.addEventListener("submit", handleResetPassword);
}
function getEffectiveRole() {
  return currentUser?.role || document.getElementById("roleSelect")?.value || "academic";
}
function getUserReadSet() {
  const key = currentUser ? `${currentUser.fullName}__${currentUser.role}` : "guest";
  if (!Array.isArray(newsReadMap[key])) {
    newsReadMap[key] = [];
  }
  return newsReadMap[key];
}
function isNewsPostUnread(postId) {
  return !getUserReadSet().includes(String(postId));
}
function markNewsPostAsRead(postId) {
  const key = currentUser ? `${currentUser.fullName}__${currentUser.role}` : "guest";
  const set = getUserReadSet();
  if (!set.includes(String(postId))) {
    set.push(String(postId));
    newsReadMap[key] = set;
    saveNewsReadMap();
    updateNewsBadgeCount();
  }
}
function markAllNewsAsRead() {
  const key = currentUser ? `${currentUser.fullName}__${currentUser.role}` : "guest";
  newsReadMap[key] = newsPosts.map((p) => String(p.id));
  saveNewsReadMap();
  renderNewsSection();
}
function updateNewsBadgeCount() {
  const badge = document.getElementById("newsBadgeCount");
  if (!badge) return;
  const unreadCount = newsPosts.filter((p) => isNewsPostUnread(p.id)).length;
  if (unreadCount > 0) {
    badge.textContent = String(unreadCount);
    badge.classList.remove("hidden");
  } else {
    badge.classList.add("hidden");
  }
}
function toggleNewsPublishMode() {
  const mode = document.getElementById("newsPostTypeSelect")?.value || "announcement";
  const classWrap = document.getElementById("newsClassWrap");
  const imgWrap = document.getElementById("newsImageWrap");
  if (classWrap) classWrap.classList.toggle("hidden", mode !== "results_pdf");
  if (imgWrap) imgWrap.classList.toggle("hidden", mode === "results_pdf");
}
function handleNewsImageUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    draftNewsImageDataUrl = e.target.result;
    const prevWrap = document.getElementById("newsImagePreviewWrap");
    const prevImg = document.getElementById("newsImagePreview");
    if (prevWrap && prevImg) {
      prevImg.src = draftNewsImageDataUrl;
      prevWrap.classList.remove("hidden");
    }
  };
  reader.readAsDataURL(file);
}
function clearNewsImageDraft() {
  draftNewsImageDataUrl = "";
  const fileInp = document.getElementById("newsImageInput");
  const prevWrap = document.getElementById("newsImagePreviewWrap");
  const prevImg = document.getElementById("newsImagePreview");
  if (fileInp) fileInp.value = "";
  if (prevImg) prevImg.src = "";
  if (prevWrap) prevWrap.classList.add("hidden");
}
function buildNoticeboardSnapshotHtml(formVal, yearVal, termVal, examVal) {
  const key = `${yearVal}|${termVal}|${examVal}`;
  const baseList = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formVal));
  const ranked = baseList
    .map((stu) => ({ student: stu, summary: computeStudentSummary(stu, key) }))
    .sort((a, b) => b.summary.avg - a.summary.avg);
  const fList = baseList.filter((s) => s.gender === "F");
  const mList = baseList.filter((s) => (s.gender || "M") === "M");
  const countDivs = (arr) => {
    const c = { I: 0, II: 0, III: 0, IV: 0, "0": 0 };
    arr.forEach((stu) => {
      const d = computeStudentSummary(stu, key).division;
      if (c[d] !== undefined) c[d] += 1;
    });
    return c;
  };
  const fDiv = countDivs(fList);
  const mDiv = countDivs(mList);
  const tDiv = {
    I: fDiv.I + mDiv.I,
    II: fDiv.II + mDiv.II,
    III: fDiv.III + mDiv.III,
    IV: fDiv.IV + mDiv.IV,
    "0": fDiv["0"] + mDiv["0"]
  };
  const stuRows = baseList.length === 0
    ? `<tr><td colspan="6" style="text-align:center;">No student results available for Form ${formVal} in ${examVal} (${termVal}, ${yearVal}).</td></tr>`
    : baseList.map((student) => {
      const summary = computeStudentSummary(student, key);
      const pos = ranked.findIndex((x) => x.student.id === student.id) + 1;
      const marks = getStudentMarks(student, key);
      const stuSubs = getStudentSubjects(student, student.form, yearVal);
      const detailStr = stuSubs.map((sub) => {
        const val = marks[sub];
        if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) {
          return `${sub} - '-'`;
        }
        const g = getGradeInfo(Number(val)).grade;
        return `${sub} - '${g}'`;
      }).join(" ");
      return `
        <tr>
          <td class="nb-name-cell">${escapeHtml(student.name)}</td>
          <td style="text-align:center;"><strong>${escapeHtml(student.gender || "M")}</strong></td>
          <td style="text-align:center;"><strong>${summary.count > 0 ? summary.pointsSum : "-"}</strong></td>
          <td style="text-align:center;"><strong>${summary.count > 0 ? summary.division : "-"}</strong></td>
          <td style="text-align:center;"><strong>${summary.count > 0 ? `${pos}/${baseList.length}` : "-"}</strong></td>
          <td class="nb-detail-cell">${escapeHtml(detailStr)}</td>
        </tr>
      `;
    }).join("");
  const logoSrc = schoolSettings.logoDataUrl || "logo.png";
  return `
    <div class="noticeboard-sheet">
      <div class="nb-header">
        <img src="${escapeHtml(logoSrc)}" alt="School Logo" class="nb-logo" />
        <div class="nb-title-wrap">
          <div class="nb-top-line">PRIME MINISTER OFFICE TAMISEMI</div>
          <div class="nb-sub-line">KILIMANJARO REGION, HAI DISTRICT COUNCIL</div>
          <div class="nb-school-line">TAMBARARE SECONDARY SCHOOL</div>
          <div class="nb-form-line">FORM ${escapeHtml(formVal)}</div>
          <div class="nb-exam-line">${escapeHtml(examVal)} — ${escapeHtml(termVal)} (${escapeHtml(yearVal)})</div>
        </div>
        <div class="nb-logo-spacer"></div>
      </div>
      <div class="nb-section-title">DIVISION PERFORMANCE SUMMARY</div>
      <div class="table-wrap">
        <table class="nb-table center-table">
          <thead>
            <tr><th>SEX</th><th>I</th><th>II</th><th>III</th><th>IV</th><th>0</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>F</strong></td><td>${fDiv.I}</td><td>${fDiv.II}</td><td>${fDiv.III}</td><td>${fDiv.IV}</td><td>${fDiv["0"]}</td></tr>
            <tr><td><strong>M</strong></td><td>${mDiv.I}</td><td>${mDiv.II}</td><td>${mDiv.III}</td><td>${mDiv.IV}</td><td>${mDiv["0"]}</td></tr>
            <tr class="nb-total-row"><td><strong>T</strong></td><td><strong>${tDiv.I}</strong></td><td><strong>${tDiv.II}</strong></td><td><strong>${tDiv.III}</strong></td><td><strong>${tDiv.IV}</strong></td><td><strong>${tDiv["0"]}</strong></td></tr>
          </tbody>
        </table>
      </div>
      <div class="nb-section-title" style="margin-top: 12px;">STUDENT EXAMINATION RESULTS</div>
      <div class="table-wrap">
        <table class="nb-table">
          <thead>
            <tr>
              <th style="text-align:left;">NAME OF STUDENT</th>
              <th>SEX</th>
              <th>PTS</th>
              <th>DIV</th>
              <th>POSITION</th>
              <th style="text-align:left;">DETAILED SUBJECTS</th>
            </tr>
          </thead>
          <tbody>${stuRows}</tbody>
        </table>
      </div>
    </div>
  `;
}
function publishNewsPost() {
  const role = getEffectiveRole();
  if (role !== "headmaster" && role !== "academic") {
    showSystemAlert("Only Head of School or Academic Master can publish to NEWS.", "Permission Denied");
    return;
  }
  const titleInp = document.getElementById("newsTitleInput");
  const bodyInp = document.getElementById("newsBodyInput");
  const typeSel = document.getElementById("newsPostTypeSelect");
  const classSel = document.getElementById("newsClassSelect");
  let postType = typeSel ? typeSel.value : "announcement";
  if (role === "academic") {
    postType = "announcement";
  }
  const title = titleInp.value.trim();
  const body = bodyInp.value.trim();
  const targetForm = classSel ? classSel.value : "I";
  if (!title && postType === "announcement") {
    showSystemAlert("Please enter a news title/headline.", "Missing Title");
    return;
  }
  const yearVal = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const termVal = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const examVal = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  const finalTitle = postType === "results_pdf"
    ? (title || `Form ${targetForm} Noticeboard Results (${examVal} - ${yearVal})`)
    : title;
  const pdfSnapshotHtml = postType === "results_pdf"
    ? buildNoticeboardSnapshotHtml(targetForm, yearVal, termVal, examVal)
    : "";
  const newPost = {
    id: Date.now(),
    title: finalTitle,
    body: body || (postType === "results_pdf" ? `Official noticeboard examination results for Form ${targetForm} (${examVal}, ${termVal}, ${yearVal}).` : ""),
    postType,
    targetForm: postType === "results_pdf" ? targetForm : "",
    authorName: currentUser?.fullName || (role === "headmaster" ? "Head of School" : "Academic Master"),
    authorRole: role,
    authorRoleLabel: role === "headmaster" ? "Head of School" : "Academic Master",
    createdAt: new Date().toLocaleString(),
    imageDataUrl: postType === "announcement" ? draftNewsImageDataUrl : "",
    pdfSnapshotHtml
  };
  newsPosts.unshift(newPost);
  saveNewsPosts();
  titleInp.value = "";
  bodyInp.value = "";
  clearNewsImageDraft();
  renderNewsSection();
  showSystemAlert("Published to NEWS successfully!", "Published");
}
function openNewsPdfDocument(postId) {
  const post = newsPosts.find((p) => String(p.id) === String(postId));
  if (!post || !post.pdfSnapshotHtml) return;
  markNewsPostAsRead(post.id);
  const viewer = document.getElementById("newsPdfViewerModal");
  const metaLabel = document.getElementById("newsPdfMetaLabel");
  const docBody = document.getElementById("newsPdfDocumentBody");
  if (metaLabel) {
    metaLabel.textContent = `Form ${post.targetForm} • Published by ${post.authorName} (${post.createdAt})`;
  }
  if (docBody) {
    docBody.innerHTML = post.pdfSnapshotHtml;
  }
  if (viewer) {
    viewer.classList.remove("hidden");
    viewer.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  renderNewsSection();
}
function closeNewsPdfViewer() {
  const viewer = document.getElementById("newsPdfViewerModal");
  if (viewer) viewer.classList.add("hidden");
}
function printPublishedNewsPdf() {
  const viewer = document.getElementById("newsPdfViewerModal");
  if (!viewer || viewer.classList.contains("hidden")) return;
  document.body.classList.add("print-news-pdf");
  window.print();
  setTimeout(() => {
    document.body.classList.remove("print-news-pdf");
  }, 300);
}
function canCurrentUserDeletePost(post) {
  const role = getEffectiveRole();
  if (!post) return false;
  if (post.authorRole === "headmaster" && role !== "headmaster") return false;
  if (post.authorRole === "academic" && role !== "academic") return false;
  if (role === "headmaster") {
    return post.authorRole === "headmaster";
  }
  if (role === "academic") {
    return post.authorRole === "academic" && post.postType === "announcement";
  }
  return false;
}
function deleteNewsPost(postId) {
  const post = newsPosts.find((p) => String(p.id) === String(postId));
  if (!post) return;
  if (!canCurrentUserDeletePost(post)) {
    showSystemAlert("You do not have permission to delete another user's post.", "Permission Denied");
    return;
  }
  showSystemModal({
    title: "Delete News Post",
    message: `Delete "${post.title}" from NEWS?`,
    confirmText: "Delete",
    cancelText: "Cancel",
    onConfirm: () => {
      newsPosts = newsPosts.filter((p) => String(p.id) !== String(postId));
      saveNewsPosts();
      closeNewsPdfViewer();
      renderNewsSection();
    }
  });
}
function deleteStaffAccountByHos(userId) {
  const role = getEffectiveRole();
  if (role !== "headmaster") {
    showSystemAlert("Only Head of School can delete staff user accounts.", "Permission Denied");
    return;
  }
  const target = staffUsers.find((u) => String(u.id) === String(userId));
  if (!target) return;
  if (currentUser && String(currentUser.id) === String(target.id)) {
    showSystemAlert("You cannot delete your own active Head of School account while logged in.", "Action Not Allowed");
    return;
  }
  showSystemModal({
    title: "Revoke Staff Account",
    message: `Revoke access and permanently delete account for ${target.fullName} (${ROLE_TITLES[target.role] || target.role})?`,
    confirmText: "Delete Account",
    cancelText: "Cancel",
    onConfirm: () => {
      staffUsers = staffUsers.filter((u) => String(u.id) !== String(userId));
      saveUsers();
      renderHosStaffAccountsTable();
      showSystemAlert(`Account for ${target.fullName} has been deleted. They can no longer log in.`, "Account Deleted");
    }
  });
}
function renderHosStaffAccountsTable() {
  const box = document.getElementById("hosUserManagementBox");
  const table = document.getElementById("hosStaffAccountsTable");
  const role = getEffectiveRole();
  if (!box || !table) return;
  if (role !== "headmaster") {
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  if (!Array.isArray(staffUsers) || staffUsers.length === 0) {
    table.innerHTML = `
      <thead>
        <tr>
          <th>Full Name</th>
          <th>Role</th>
          <th>Assigned Class / Subject</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        <tr><td colspan="4">No registered staff accounts found.</td></tr>
      </tbody>
    `;
    return;
  }
  const rows = staffUsers.map((u) => {
    const isSelf = currentUser && String(currentUser.id) === String(u.id);
    const roleLabel = ROLE_TITLES[u.role] || u.role;
    const scopeLabel = u.role === "subject_teacher" && u.subject
      ? u.subject
      : (u.role === "class_teacher" && u.assignedClass ? `Form ${u.assignedClass}` : "-");
    const actionBtn = isSelf
      ? `<span class="approved-pill">Current Session</span>`
      : `<button type="button" class="btn-sm btn-delete" onclick="deleteStaffAccountByHos('${u.id}')">Delete Account</button>`;
    return `
      <tr>
        <td class="name-col">${escapeHtml(u.fullName)}</td>
        <td><strong>${escapeHtml(roleLabel)}</strong></td>
        <td>${escapeHtml(scopeLabel)}</td>
        <td>${actionBtn}</td>
      </tr>
    `;
  }).join("");
  table.innerHTML = `
    <thead>
      <tr>
        <th>Full Name</th>
        <th>Role</th>
        <th>Assigned Class / Subject</th>
        <th>Action</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  `;
}
function renderNewsSection() {
  updateNewsBadgeCount();
  renderHosStaffAccountsTable();
  const role = getEffectiveRole();
  const pubBox = document.getElementById("newsPublisherBox");
  const optResPdf = document.getElementById("optPublishResults");
  const typeSel = document.getElementById("newsPostTypeSelect");
  const feedEl = document.getElementById("newsFeedContainer");
  if (pubBox) {
    const canPublish = role === "headmaster" || role === "academic";
    pubBox.classList.toggle("hidden", !canPublish);
    if (canPublish && optResPdf && typeSel) {
      const isHos = role === "headmaster";
      optResPdf.disabled = !isHos;
      if (!isHos && typeSel.value === "results_pdf") {
        typeSel.value = "announcement";
      }
      toggleNewsPublishMode();
    }
  }
  if (!feedEl) return;
  if (newsPosts.length === 0) {
    feedEl.innerHTML = `<div class="highlight-box">No news or published noticeboard results yet.</div>`;
    return;
  }
  feedEl.innerHTML = newsPosts.map((post) => {
    const unread = isNewsPostUnread(post.id);
    const canDelete = canCurrentUserDeletePost(post);
    const isPdfDoc = post.postType === "results_pdf" && post.pdfSnapshotHtml;
    return `
      <article class="news-card ${unread ? "is-unread" : ""}" onclick="markNewsPostAsRead('${post.id}')">
        <div class="news-card-top">
          <h3 class="news-card-title">
            ${unread ? `<span class="new-badge">NEW</span>` : ""}
            <span>${escapeHtml(post.title)}</span>
          </h3>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            ${isPdfDoc
              ? `<button type="button" class="btn-sm btn-sms" onclick="event.stopPropagation(); openNewsPdfDocument('${post.id}')">Open PDF Document (Form ${escapeHtml(post.targetForm)})</button>`
              : ""}
            ${canDelete
              ? `<button type="button" class="btn-sm btn-delete" onclick="event.stopPropagation(); deleteNewsPost('${post.id}')">Delete</button>`
              : ""}
          </div>
        </div>
        <div class="news-meta">
          Posted by <strong>${escapeHtml(post.authorName)}</strong> (${escapeHtml(post.authorRoleLabel)}) • ${escapeHtml(post.createdAt)}
        </div>
        ${post.body ? `<p class="news-body-text">${escapeHtml(post.body)}</p>` : ""}
        ${post.imageDataUrl ? `<img src="${escapeHtml(post.imageDataUrl)}" alt="Announcement Photo" class="news-photo" />` : ""}
      </article>
    `;
  }).join("");
}
function handleRoleChange() {
  if (currentUser) {
    const roleSelect = document.getElementById("roleSelect");
    if (roleSelect) roleSelect.value = currentUser.role;
  }
  applyRolePermissions();
  enforceClassTeacherClassScope();
  refreshState();
}
function applyRolePermissions() {
  const role = getEffectiveRole();
  const allowedTabs = ROLE_ALLOWED_TABS[role] || ["reportSection", "newsSection"];
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const tabId = btn.dataset.tab;
    btn.classList.toggle("hidden", !allowedTabs.includes(tabId));
  });
  const marksTabLabel = document.getElementById("marksTabLabel");
  const marksHeading = document.getElementById("marksSectionHeading");
  if (role === "academic") {
    if (marksTabLabel) marksTabLabel.textContent = "Master Sheet";
    if (marksHeading) marksHeading.textContent = "2. Academic Master Sheet — Student & Subject Marks";
  } else {
    if (marksTabLabel) marksTabLabel.textContent = "Enter Marks";
    if (marksHeading) marksHeading.textContent = "2. Enter & Process Student Marks";
  }
  const activePanel = document.querySelector(".tab-panel:not(.hidden)");
  const currentTabId = activePanel ? activePanel.id : "";
  if (!allowedTabs.includes(currentTabId)) {
    switchTab(allowedTabs[0]);
  }
  const accBox = document.getElementById("accountantFeesBox");
  const ctBox = document.getElementById("classTeacherClassBox");
  const btnPrintWhole = document.getElementById("btnPrintWholeClass");
  const staffMetaEditor = document.getElementById("staffMetaEditor");
  const behaviorGroup = document.getElementById("behaviorEditorGroup");
  const feesGroup = document.getElementById("feesEditorGroup");
  const commentsGroup = document.getElementById("commentsEditorGroup");
  const inpClassComment = document.getElementById("inpClassComment");
  const inpHeadComment = document.getElementById("inpHeadComment");
  if (accBox) accBox.classList.toggle("hidden", role !== "accountant");
  if (ctBox) ctBox.classList.toggle("hidden", role !== "class_teacher");
  if (btnPrintWhole) btnPrintWhole.classList.toggle("hidden", role !== "academic");
  if (staffMetaEditor) {
    const canEditMeta = role === "academic" || role === "class_teacher";
    staffMetaEditor.classList.toggle("hidden", !canEditMeta);
    if (behaviorGroup) behaviorGroup.classList.toggle("hidden", role !== "academic" && role !== "class_teacher");
    if (feesGroup) feesGroup.classList.toggle("hidden", role !== "academic");
    if (commentsGroup) commentsGroup.classList.toggle("hidden", role !== "academic" && role !== "class_teacher");
    if (inpClassComment) inpClassComment.disabled = false;
    if (inpHeadComment) inpHeadComment.disabled = (role === "class_teacher");
  }
  const repFormSel = document.getElementById("reportFormSelect");
  const ctFormSel = document.getElementById("classMetaFormSelect");
  const anaFormSel = document.getElementById("analysisFormSelect");
  const isLockedClassTeacher = role === "class_teacher" && Boolean(currentUser?.assignedClass);
  if (repFormSel) repFormSel.disabled = isLockedClassTeacher;
  if (ctFormSel) ctFormSel.disabled = isLockedClassTeacher;
  if (anaFormSel) anaFormSel.disabled = isLockedClassTeacher;
  const backupWrap = document.getElementById("backupControlsWrap");
  if (backupWrap) {
    backupWrap.classList.toggle("hidden", !canAccessBackupControls());
  }
}
function getContextKey() {
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const exam = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  return `${year}|${term}|${exam}`;
}
function getWorkflowRecord(form, key = getContextKey()) {
  const recKey = `${key}|${form}`;
  if (!workflowState[recKey]) {
    workflowState[recKey] = {
      sentToHos: false,
      sentToHosAt: "",
      approvedByHos: false,
      approvedAt: "",
      subjectsSent: {},
      subjectsApproved: {},
      subjectsReturned: {},
      approvedSnapshot: {},
      dirtyMarksByStudent: {}
    };
  }
  const r = workflowState[recKey];
  if (!r.subjectsSent) r.subjectsSent = {};
  if (!r.subjectsApproved) r.subjectsApproved = {};
  if (!r.subjectsReturned) r.subjectsReturned = {};
  if (!r.approvedSnapshot) r.approvedSnapshot = {};
  if (!r.dirtyMarksByStudent) r.dirtyMarksByStudent = {};
  return r;
}
function captureApprovedSubjectSnapshot(studentId, subject, score, rec) {
  const sKey = String(studentId);
  if (!rec.approvedSnapshot[sKey]) rec.approvedSnapshot[sKey] = {};
  rec.approvedSnapshot[sKey][subject] = score;
  if (rec.dirtyMarksByStudent[sKey]) {
    delete rec.dirtyMarksByStudent[sKey][subject];
    if (Object.keys(rec.dirtyMarksByStudent[sKey]).length === 0) {
      delete rec.dirtyMarksByStudent[sKey];
    }
  }
}
function isSubjectApprovedAndClean(student, subject, form, key = getContextKey()) {
  const rec = getWorkflowRecord(form, key);
  if (!rec.subjectsApproved || !rec.subjectsApproved[subject]) return false;
  const sKey = String(student.id);
  if (rec.dirtyMarksByStudent?.[sKey]?.[subject]) return false;
  const currentScore = getStudentMarks(student, key)[subject];
  const snap = rec.approvedSnapshot?.[sKey]?.[subject];
  if (snap === undefined) {
    return true;
  }
  return String(snap) === String(currentScore);
}
function getApprovedMarksForStudent(student, key = getContextKey()) {
  const form = student.form || "I";
  const rec = getWorkflowRecord(form, key);
  const rawMarks = getStudentMarks(student, key);
  const approvedMarks = {};
  Object.keys(rawMarks || {}).forEach((sub) => {
    if (isSubjectApprovedAndClean(student, sub, form, key)) {
      approvedMarks[sub] = rawMarks[sub];
    } else {
      approvedMarks[sub] = null;
    }
  });
  return approvedMarks;
}
function sendAnalysisResultsToHos() {
  const role = getEffectiveRole();
  if (role !== "academic") {
    showSystemAlert("Only Academic Master can send analyzed results to Head of School.", "Permission Denied");
    return;
  }
  const anaFormVal = document.getElementById("analysisFormSelect")?.value || "ALL";
  const key = getContextKey();
  const targetForms = anaFormVal === "ALL" ? ["I", "II", "III", "IV"] : [anaFormVal];
  targetForms.forEach((f) => {
    const rec = getWorkflowRecord(f, key);
    rec.sentToHos = true;
    rec.sentToHosAt = new Date().toLocaleString();
    rec.approvedByHos = false;
  });
  saveWorkflow();
  renderAnalysis();
  showSystemAlert(`Analyzed results for ${anaFormVal === "ALL" ? "Forms I–IV" : `Form ${anaFormVal}`} have been sent to Head of School (H.O.S).`, "Sent to H.O.S");
}
function approveResultsByHos(form) {
  const key = getContextKey();
  const rec = getWorkflowRecord(form, key);
  rec.approvedByHos = true;
  rec.approvedAt = new Date().toLocaleString();
  saveWorkflow();
  showSystemAlert(`Form ${form} results have been APPROVED by Head of School.`, "Results Approved");
  renderWorkflowBanner();
  renderAnalysis();
}
function sendSubjectToAcademic() {
  const form = document.getElementById("marksFormSelect").value;
  const sub = document.getElementById("teacherSubjectSelect").value;
  const key = getContextKey();
  const rec = getWorkflowRecord(form, key);
  const hasModifiedStudents = Object.keys(rec.dirtyMarksByStudent || {}).some(
    (stuId) => Boolean(rec.dirtyMarksByStudent[stuId]?.[sub])
  );
  if (!hasModifiedStudents) {
    showSystemAlert(`No modified student marks found for ${sub} (Form ${form}) to send for approval.`, "Nothing Modified");
    return;
  }
  rec.subjectsSent[sub] = new Date().toLocaleString();
  delete rec.subjectsApproved[sub];
  delete rec.subjectsReturned[sub];
  saveWorkflow();
  showSystemAlert(`Modified marks for ${sub} (Form ${form}) have been sent to Academic Master for approval.`, "Sent for Approval");
  renderWorkflowBanner();
  renderMarksTable();
}
function approveSubjectByAcademic(form, sub) {
  const key = getContextKey();
  const rec = getWorkflowRecord(form, key);
  rec.subjectsApproved[sub] = new Date().toLocaleString();
  delete rec.subjectsSent[sub];
  delete rec.subjectsReturned[sub];
  studentsData.filter((s) => s.form === form).forEach((stu) => {
    const val = getStudentMarks(stu, key)[sub];
    captureApprovedSubjectSnapshot(stu.id, sub, val, rec);
  });
  saveWorkflow();
  showSystemAlert(`${sub} (Form ${form}) marks approved and entered into master sheet, reports, analysis & SMS.`, "Subject Approved");
  renderMarksTable();
  renderReport();
  renderAnalysis();
  renderSmsPanel();
}
function returnSubjectToTeacher(form, sub) {
  const key = getContextKey();
  const rec = getWorkflowRecord(form, key);
  rec.subjectsReturned[sub] = {
    reason: "Needs correction",
    at: new Date().toLocaleString()
  };
  delete rec.subjectsApproved[sub];
  delete rec.subjectsSent[sub];
  saveWorkflow();
  showSystemAlert(`${sub} (Form ${form}) has been returned to the subject teacher for correction.`, "Returned");
  renderMarksTable();
  renderReport();
  renderAnalysis();
  renderSmsPanel();
}
function printSubjectResultsOnly() {
  const form = document.getElementById("marksFormSelect").value;
  const sub = document.getElementById("teacherSubjectSelect").value;
  const year = document.getElementById("yearSelect").value;
  const term = document.getElementById("termSelect").value;
  const exam = document.getElementById("examSelect").value;
  const printHeader = document.getElementById("subjectPrintHeading");
  if (printHeader) {
    printHeader.innerHTML = `
      <div class="sub-print-title">TAMBARARE SECONDARY SCHOOL</div>
      <div class="sub-print-meta">SUBJECT: <strong>${escapeHtml(sub)}</strong> &nbsp;|&nbsp; FORM: <strong>${escapeHtml(form)}</strong> &nbsp;|&nbsp; EXAM: <strong>${escapeHtml(exam)}</strong> (${escapeHtml(term)}, ${escapeHtml(year)})</div>
    `;
    printHeader.classList.remove("hidden");
  }
  document.body.classList.add("print-subject-only");
  window.print();
  setTimeout(() => {
    document.body.classList.remove("print-subject-only");
    if (printHeader) printHeader.classList.add("hidden");
  }, 300);
}
function getPendingSubjectItemsForForm(form, key = getContextKey()) {
  const rec = getWorkflowRecord(form, key);
  const dirtyMap = rec.dirtyMarksByStudent || {};
  const dirtyBySubject = {};
  Object.keys(dirtyMap).forEach((stuId) => {
    const subObj = dirtyMap[stuId] || {};
    Object.keys(subObj).forEach((subName) => {
      if (subObj[subName]) {
        if (!dirtyBySubject[subName]) dirtyBySubject[subName] = [];
        dirtyBySubject[subName].push(stuId);
      }
    });
  });
  const candidateSubs = new Set([
    ...Object.keys(rec.subjectsSent || {}).filter((s) => Boolean(rec.subjectsSent[s])),
    ...Object.keys(dirtyBySubject)
  ]);
  const items = [];
  candidateSubs.forEach((subName) => {
    const dirtyCount = (dirtyBySubject[subName] || []).length;
    const wasSent = Boolean(rec.subjectsSent?.[subName]);
    const isApproved = Boolean(rec.subjectsApproved?.[subName]) && dirtyCount === 0;
    if (!isApproved && (wasSent || dirtyCount > 0)) {
      items.push({
        form,
        subject: subName,
        sentAt: rec.subjectsSent?.[subName] || "Modified Marks",
        dirtyCount,
        wasSent
      });
    }
  });
  return items;
}
function renderWorkflowBanner() {
  const role = getEffectiveRole();
  const form = document.getElementById("marksFormSelect")?.value || "I";
  const key = getContextKey();
  const rec = getWorkflowRecord(form, key);
  const hosBanner = document.getElementById("hosApprovalBanner");
  const statusBadge = document.getElementById("workflowStatusBadge");
  const reviewBox = document.getElementById("academicSubjectReviewBox");
  const btnSendSub = document.getElementById("btnSendSubjectToAcademic");
  const btnPrintSub = document.getElementById("btnPrintSubjectOnly");
  const subFilterWrap = document.getElementById("subjectTeacherFilterWrap");
  const subSelect = document.getElementById("teacherSubjectSelect");
  const addBar = document.getElementById("addStudentBar");
  const availableSubs = getAvailableSubjectsForForm(form);
  if (subSelect) {
    const prevVal = subSelect.value || ((currentUser && currentUser.role === "subject_teacher" && currentUser.subject) ? currentUser.subject : "");
    subSelect.innerHTML = availableSubs.map((s) => `<option value="${s}">${s}</option>`).join("");
    if (prevVal && availableSubs.includes(prevVal)) {
      subSelect.value = prevVal;
    }
  }
  if (btnSendSub) btnSendSub.classList.toggle("hidden", role !== "subject_teacher");
  if (btnPrintSub) btnPrintSub.classList.toggle("hidden", role !== "subject_teacher");
  if (subFilterWrap) subFilterWrap.classList.toggle("hidden", role !== "subject_teacher");
  if (addBar) addBar.classList.toggle("hidden", role !== "academic");
  if (hosBanner) {
    if (role === "headmaster") {
      const pendingForms = ["I", "II", "III", "IV"].filter((f) => {
        const r = getWorkflowRecord(f, key);
        return r.sentToHos && !r.approvedByHos;
      });
      const approvedForms = ["I", "II", "III", "IV"].filter((f) => getWorkflowRecord(f, key).approvedByHos);
      hosBanner.innerHTML = `
        <div><strong>Head of School Approval Desk:</strong>
          ${pendingForms.length > 0
            ? `Analyzed results awaiting your approval for <strong>Form ${pendingForms.join(", ")}</strong>.`
            : "No pending analyzed results sent by Academic Master for this exam session."}
          ${approvedForms.length > 0
            ? ` <span class="approved-pill">Approved: Form ${approvedForms.join(", ")}</span>`
            : ""}
        </div>
        <div class="hos-actions">
          ${["I", "II", "III", "IV"].map((f) => {
            const r = getWorkflowRecord(f, key);
            if (!r.sentToHos) return "";
            if (r.approvedByHos) {
              return `<span class="approved-pill">Form ${f} Approved</span>`;
            }
            return `<button type="button" class="btn-primary" onclick="approveResultsByHos('${f}')">Approve Form ${f} Results</button>`;
          }).join("")}
        </div>
      `;
      hosBanner.classList.remove("hidden");
    } else {
      hosBanner.classList.add("hidden");
    }
  }
  if (reviewBox) {
    const allPendingItems = ["I", "II", "III", "IV"].flatMap((f) => getPendingSubjectItemsForForm(f, key));
    if (role === "academic" && allPendingItems.length > 0) {
      reviewBox.innerHTML = `
        <div>
          <span class="new-badge">NOTIFICATION</span>
          <strong>Subject Marks Pending Academic Approval (${allPendingItems.length}):</strong>
          ${allPendingItems.map((item) => `
            <span class="pending-pill" title="Sent/Updated: ${escapeHtml(item.sentAt)}">
              Form ${escapeHtml(item.form)} — <strong>${escapeHtml(item.subject)}</strong>${item.dirtyCount > 0 ? ` (${item.dirtyCount} students)` : ""}
            </span>
          `).join(" ")}
        </div>
        <div class="review-actions" style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">
          ${allPendingItems.map((item) => `
            <button type="button" class="btn-sm btn-sms" onclick="approveSubjectByAcademic('${escapeJsSingleQuote(item.form)}', '${escapeJsSingleQuote(item.subject)}')">Approve ${escapeHtml(item.subject)} (Form ${escapeHtml(item.form)})</button>
            <button type="button" class="btn-sm btn-return" onclick="returnSubjectToTeacher('${escapeJsSingleQuote(item.form)}', '${escapeJsSingleQuote(item.subject)}')">Return ${escapeHtml(item.subject)} (Form ${escapeHtml(item.form)})</button>
          `).join("")}
        </div>
      `;
      reviewBox.classList.remove("hidden");
    } else {
      reviewBox.classList.add("hidden");
    }
  }
  if (statusBadge) {
    const activeSub = subSelect?.value || availableSubs[0];
    const returnedInfo = rec.subjectsReturned?.[activeSub];
    const approvedSubs = Object.keys(rec.subjectsApproved || {});
    const pendingCurrentForm = getPendingSubjectItemsForForm(form, key).map((x) => x.subject);
    let statusText = `Form ${form} H.O.S Status: `;
    if (rec.approvedByHos) {
      statusText += `<strong style="color:#047857;">Approved by Head of School</strong> (${rec.approvedAt})`;
    } else if (rec.sentToHos) {
      statusText += `<strong style="color:#b45309;">Sent to H.O.S — Pending Approval</strong> (${rec.sentToHosAt})`;
    } else {
      statusText += `<span>Not yet sent to H.O.S (Sent from Results Analysis)</span>`;
    }
    if (approvedSubs.length > 0) {
      statusText += ` • <span style="color:#047857;">Approved Subjects: <strong>${approvedSubs.join(", ")}</strong></span>`;
    }
    if (role === "academic" && pendingCurrentForm.length > 0) {
      statusText += ` • <span style="color:#b45309;">Pending Approval (Form ${form}): <strong>${pendingCurrentForm.join(", ")}</strong></span>`;
    }
    if (role === "subject_teacher" && pendingCurrentForm.includes(activeSub)) {
      statusText += ` • <span style="color:#b45309;">Sent for Approval: <strong>${activeSub}</strong></span>`;
    }
    if (role === "subject_teacher" && returnedInfo) {
      statusText += ` • <span style="color:#b91c1c;"><strong>Returned for Correction (${activeSub}):</strong> ${escapeHtml(returnedInfo.reason)}</span>`;
    }
    statusBadge.innerHTML = statusText;
  }
}
function renderRegistrationSubjects() {
  const box = document.getElementById("regSubjectsChecklist");
  const formVal = document.getElementById("newStudentForm")?.value || "I";
  if (!box) return;
  const subs = getAvailableSubjectsForForm(formVal);
  box.innerHTML = subs.map((sub) => `
    <label class="reg-sub-item">
      <input type="checkbox" class="reg-subject-chk" value="${sub}" checked />
      <span>${sub}</span>
    </label>
  `).join("");
  populateRemoveSubjectStudents();
}
function toggleAllRegSubjects(checked) {
  document.querySelectorAll(".reg-subject-chk").forEach((chk) => {
    chk.checked = checked;
  });
}
function populateRemoveSubjectStudents() {
  const formVal = document.getElementById("newStudentForm")?.value || document.getElementById("marksFormSelect")?.value || "I";
  const stuSel = document.getElementById("removeSubjectStudentSelect");
  if (!stuSel) return;
  const list = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formVal));
  if (list.length === 0) {
    stuSel.innerHTML = `<option value="">-- No Student in Form ${formVal} --</option>`;
    populateStudentAssignedSubjects();
    return;
  }
  const prevVal = stuSel.value;
  stuSel.innerHTML = list.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (Form ${escapeHtml(s.form)})</option>`).join("");
  if (prevVal && list.some((s) => String(s.id) === String(prevVal))) {
    stuSel.value = prevVal;
  }
  populateStudentAssignedSubjects();
}
function populateStudentAssignedSubjects() {
  const stuId = Number(document.getElementById("removeSubjectStudentSelect")?.value || 0);
  const subSel = document.getElementById("removeAssignedSubjectSelect");
  if (!subSel) return;
  const student = studentsData.find((s) => s.id === stuId);
  if (!student) {
    subSel.innerHTML = `<option value="">-- Select Student First --</option>`;
    return;
  }
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const subs = getStudentSubjects(student, student.form, year);
  if (subs.length === 0) {
    subSel.innerHTML = `<option value="">-- No Subject Assigned --</option>`;
    return;
  }
  subSel.innerHTML = subs.map((s) => `<option value="${s}">${escapeHtml(s)}</option>`).join("");
}
function removeStudentFromSubject() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can remove a student from a subject.", "Permission Denied");
    return;
  }
  const stuId = Number(document.getElementById("removeSubjectStudentSelect")?.value || 0);
  const subToRemove = document.getElementById("removeAssignedSubjectSelect")?.value || "";
  const student = studentsData.find((s) => s.id === stuId);
  if (!student || !subToRemove) {
    showSystemAlert("Please select a student and an assigned subject to remove.", "Selection Required");
    return;
  }
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const currentSubs = getStudentSubjects(student, student.form, year);
  if (currentSubs.length <= 1) {
    showSystemAlert(`Cannot remove ${subToRemove} because ${student.name} must have at least one subject.`, "Minimum Subject Required");
    return;
  }
  showSystemModal({
    title: "Remove Subject",
    message: `Remove ${subToRemove} from ${student.name} (Form ${student.form})?`,
    confirmText: "Remove",
    cancelText: "Cancel",
    onConfirm: () => {
      student.subjects = currentSubs.filter((s) => s !== subToRemove);
      Object.keys(student.marksByKey || {}).forEach((ctxKey) => {
        if (student.marksByKey[ctxKey] && Object.prototype.hasOwnProperty.call(student.marksByKey[ctxKey], subToRemove)) {
          delete student.marksByKey[ctxKey][subToRemove];
        }
      });
      saveStudents();
      populateStudentAssignedSubjects();
      renderMarksTable();
      renderReport();
      renderAnalysis();
      renderSmsPanel();
      showSystemAlert(`${subToRemove} removed from ${student.name}.`, "Subject Removed");
    }
  });
}
function renderFormulaConfigUI() {
  const box = document.getElementById("academicReportConfigBox");
  const role = getEffectiveRole();
  const statusEl = document.getElementById("formulaStatusText");
  const termExamSel = document.getElementById("termFinalExamSelect");
  if (box) {
    box.classList.toggle("hidden", role !== "academic");
  }
  document.querySelectorAll(".mazoezi-chk").forEach((chk) => {
    chk.checked = reportFormula.mazoeziExams.includes(chk.value);
  });
  if (termExamSel) {
    termExamSel.value = reportFormula.termExam || "ANNUAL EXAM";
  }
  if (statusEl) {
    const mazList = reportFormula.mazoeziExams.length > 0
      ? reportFormula.mazoeziExams.join(" + ")
      : "None selected";
    statusEl.innerHTML = `<strong>Current Formula:</strong> MAZOEZI = <strong>${mazList}</strong> &nbsp;|&nbsp; MTIHANI WA MUHULA = <strong>${reportFormula.termExam}</strong>`;
  }
}
function saveReportFormulaConfig() {
  const checkedExams = Array.from(document.querySelectorAll(".mazoezi-chk:checked")).map((c) => c.value);
  const termExam = document.getElementById("termFinalExamSelect")?.value || "ANNUAL EXAM";
  reportFormula = {
    mazoeziExams: checkedExams,
    termExam
  };
  localStorage.setItem(FORMULA_KEY, JSON.stringify(reportFormula));
  scheduleTasCloudSync();
  renderFormulaConfigUI();
  renderReport();
  showSystemAlert("Term report formula saved and applied to Student Report.", "Formula Saved");
}
function saveSchoolSettings() {
  schoolSettings.headName = document.getElementById("cfgHeadName").value.trim();
  schoolSettings.reportDate = document.getElementById("cfgReportDate").value.trim();
  schoolSettings.officePhones = document.getElementById("cfgOfficePhones").value.trim();
  schoolSettings.closingNotice = document.getElementById("cfgClosingNotice").value.trim();
  schoolSettings.classTeachers = {
    I: document.getElementById("cfgClassTeacherI").value.trim(),
    II: document.getElementById("cfgClassTeacherII").value.trim(),
    III: document.getElementById("cfgClassTeacherIII").value.trim(),
    IV: document.getElementById("cfgClassTeacherIV").value.trim()
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
  scheduleTasCloudSync();
  applyLogoAndSettings();
  renderReport();
  renderTimetables();
}
function handleLogoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    schoolSettings.logoDataUrl = e.target.result;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
    scheduleTasCloudSync();
    applyLogoAndSettings();
    renderTimetables();
  };
  reader.readAsDataURL(file);
}
function handleSigUpload(event, targetKey) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    schoolSettings[targetKey] = e.target.result;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
    scheduleTasCloudSync();
    renderReport();
    showSystemAlert("Head of School signature saved!", "Signature Saved");
  };
  reader.readAsDataURL(file);
}
function handleClassSigUpload(event) {
  const file = event.target.files[0];
  const form = document.getElementById("cfgSigClassSelect").value;
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    if (!schoolSettings.classSigs) schoolSettings.classSigs = {};
    schoolSettings.classSigs[form] = e.target.result;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
    scheduleTasCloudSync();
    renderReport();
    showSystemAlert(`Class Teacher signature (Form ${form}) saved!`, "Signature Saved");
  };
  reader.readAsDataURL(file);
}
function setupSignatureCanvas(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0f172a";
  let drawing = false;
  const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };
  const start = (e) => {
    drawing = true;
    const p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const move = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };
  const stop = () => {
    drawing = false;
  };
  canvas.addEventListener("mousedown", start);
  canvas.addEventListener("mousemove", move);
  window.addEventListener("mouseup", stop);
  canvas.addEventListener("touchstart", start, { passive: false });
  canvas.addEventListener("touchmove", move, { passive: false });
  canvas.addEventListener("touchend", stop);
}
function saveCanvasSig(canvasId, targetKey) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  schoolSettings[targetKey] = canvas.toDataURL("image/png");
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
  scheduleTasCloudSync();
  renderReport();
  showSystemAlert("Signature saved!", "Signature Saved");
}
function clearCanvasSig(canvasId, targetKey) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  schoolSettings[targetKey] = "";
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
  scheduleTasCloudSync();
  renderReport();
}
function saveClassCanvasSig() {
  const canvas = document.getElementById("classSigCanvas");
  const form = document.getElementById("cfgSigClassSelect").value;
  if (!canvas) return;
  if (!schoolSettings.classSigs) schoolSettings.classSigs = {};
  schoolSettings.classSigs[form] = canvas.toDataURL("image/png");
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
  scheduleTasCloudSync();
  renderReport();
  showSystemAlert(`Class Teacher signature (Form ${form}) saved!`, "Signature Saved");
}
function clearClassCanvasSig() {
  const canvas = document.getElementById("classSigCanvas");
  const form = document.getElementById("cfgSigClassSelect").value;
  if (!canvas) return;
  canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  if (!schoolSettings.classSigs) schoolSettings.classSigs = {};
  schoolSettings.classSigs[form] = "";
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings));
  scheduleTasCloudSync();
  renderReport();
}
function previewClassSigStatus() {
  const canvas = document.getElementById("classSigCanvas");
  if (canvas) canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
}
function applyLogoAndSettings() {
  const logoSrc = schoolSettings.logoDataUrl || "logo.png";
  const authLogo = document.getElementById("authLogo");
  const navLogo = document.getElementById("navLogo");
  const repLogo = document.getElementById("repLogoLeft");
  const nbLogo = document.getElementById("nbLogoLeft");
  const ttLogo = document.getElementById("ttLogoLeft");
  const invigLogo = document.getElementById("invigLogoLeft");
  if (authLogo) authLogo.src = logoSrc;
  if (navLogo) navLogo.src = logoSrc;
  if (repLogo) repLogo.src = logoSrc;
  if (nbLogo) nbLogo.src = logoSrc;
  if (ttLogo) ttLogo.src = logoSrc;
  if (invigLogo) invigLogo.src = logoSrc;
  const cfgHead = document.getElementById("cfgHeadName");
  const cfgDate = document.getElementById("cfgReportDate");
  const cfgPhones = document.getElementById("cfgOfficePhones");
  const cfgClosing = document.getElementById("cfgClosingNotice");
  if (cfgHead) cfgHead.value = schoolSettings.headName || "";
  if (cfgDate) cfgDate.value = schoolSettings.reportDate || "";
  if (cfgPhones) cfgPhones.value = schoolSettings.officePhones || "";
  if (cfgClosing) cfgClosing.value = schoolSettings.closingNotice || "";
  const ct = schoolSettings.classTeachers || {};
  const c1 = document.getElementById("cfgClassTeacherI");
  const c2 = document.getElementById("cfgClassTeacherII");
  const c3 = document.getElementById("cfgClassTeacherIII");
  const c4 = document.getElementById("cfgClassTeacherIV");
  if (c1) c1.value = ct.I || "";
  if (c2) c2.value = ct.II || "";
  if (c3) c3.value = ct.III || "";
  if (c4) c4.value = ct.IV || "";
}
function getStudentMarks(student, key = getContextKey()) {
  if (!student.marksByKey) student.marksByKey = {};
  if (!student.marksByKey[key]) {
    student.marksByKey[key] = {};
  }
  return student.marksByKey[key];
}
function getStudentMeta(student, key = getContextKey()) {
  if (!student.metaByKey) student.metaByKey = {};
  if (!student.metaByKey[key]) {
    student.metaByKey[key] = {
      behavior: {},
      overallBehavior: "",
      fees: {},
      classTeacherName: "",
      classComment: "",
      headComment: ""
    };
  }
  return student.metaByKey[key];
}
function getGradeInfo(score, lang = "sw") {
  if (score === null || score === undefined || score === "" || Number.isNaN(Number(score))) {
    return { grade: "", points: null, remark: "--/--" };
  }
  const s = Number(score);
  if (lang === "en") {
    if (s >= 75) return { grade: "A", points: 1, remark: "Excellent" };
    if (s >= 65) return { grade: "B", points: 2, remark: "Very Good" };
    if (s >= 45) return { grade: "C", points: 3, remark: "Good" };
    if (s >= 30) return { grade: "D", points: 4, remark: "Satisfactory" };
    return { grade: "F", points: 5, remark: "Fail" };
  }
  if (s >= 75) return { grade: "A", points: 1, remark: "VIZURI SANA" };
  if (s >= 65) return { grade: "B", points: 2, remark: "VIZURI" };
  if (s >= 45) return { grade: "C", points: 3, remark: "WASTANI" };
  if (s >= 30) return { grade: "D", points: 4, remark: "HAIRIDHISHI" };
  return { grade: "F", points: 5, remark: "FELI" };
}
function computeDivision(pointsList) {
  const valid = pointsList.filter((p) => p !== null).sort((a, b) => a - b);
  if (!valid.length) return { division: "", pointsSum: "" };
  const bestSeven = valid.slice(0, 7);
  const pointsSum = bestSeven.reduce((sum, p) => sum + p, 0);
  if (pointsSum >= 7 && pointsSum <= 17) return { division: "I", pointsSum };
  if (pointsSum >= 18 && pointsSum <= 21) return { division: "II", pointsSum };
  if (pointsSum >= 22 && pointsSum <= 25) return { division: "III", pointsSum };
  if (pointsSum >= 26 && pointsSum <= 33) return { division: "IV", pointsSum };
  return { division: "0", pointsSum };
}
function computeStudentSummary(student, key = getContextKey()) {
  const year = key.split("|")[0];
  const stuSubjects = getStudentSubjects(student, student.form, year);
  const marks = getApprovedMarksForStudent(student, key);
  let total = 0;
  let count = 0;
  const pointsList = [];
  stuSubjects.forEach((sub) => {
    const val = marks[sub];
    if (val !== null && val !== undefined && val !== "" && !Number.isNaN(Number(val))) {
      total += Number(val);
      count += 1;
      pointsList.push(getGradeInfo(val).points);
    }
  });
  const avg = count > 0 ? total / count : 0;
  const { division, pointsSum } = computeDivision(pointsList);
  return { avg, avgRounded: Math.round(avg), division, pointsSum, count };
}
function computeReportSubjectBreakdown(student, subject, year, term) {
  const mazVals = [];
  (reportFormula.mazoeziExams || []).forEach((exName) => {
    const exKey = `${year}|${term}|${exName}`;
    const v = getApprovedMarksForStudent(student, exKey)[subject];
    if (v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v))) {
      mazVals.push(Number(v));
    }
  });
  const mazAvg = mazVals.length > 0
    ? Math.round(mazVals.reduce((a, b) => a + b, 0) / mazVals.length)
    : null;
  const termKey = `${year}|${term}|${reportFormula.termExam}`;
  const rawTermVal = getApprovedMarksForStudent(student, termKey)[subject];
  const termScore = (rawTermVal !== null && rawTermVal !== undefined && rawTermVal !== "" && !Number.isNaN(Number(rawTermVal)))
    ? Number(rawTermVal)
    : null;
  let finalScore = null;
  if (mazAvg !== null && termScore !== null) {
    finalScore = Math.round((mazAvg + termScore) / 2);
  } else if (termScore !== null) {
    finalScore = Math.round(termScore);
  } else if (mazAvg !== null) {
    finalScore = mazAvg;
  }
  return {
    mazScore: mazAvg,
    termScore: termScore !== null ? Math.round(termScore) : null,
    finalScore
  };
}
function populateYears() {
  const yearSelect = document.getElementById("yearSelect");
  if (!yearSelect) return;
  const endYear = new Date().getFullYear() + YEARS_AHEAD;
  const options = [];
  for (let y = START_YEAR; y <= endYear; y++) {
    const selectedAttr = y === DEFAULT_YEAR ? " selected" : "";
    options.push(`<option value="${y}"${selectedAttr}>${y}</option>`);
  }
  yearSelect.innerHTML = options.join("");
}
function switchTab(tabId) {
  const role = getEffectiveRole();
  const allowedTabs = ROLE_ALLOWED_TABS[role] || ["reportSection", "newsSection"];
  const targetTab = allowedTabs.includes(tabId) ? tabId : allowedTabs[0];
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.add("hidden");
  });
  const target = document.getElementById(targetTab);
  if (target) {
    target.classList.remove("hidden");
  }
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === targetTab);
  });
  if (targetTab === "newsSection") renderNewsSection();
  if (targetTab === "reportSection") {
    renderFormulaConfigUI();
    populateReportStudents();
  }
  if (targetTab === "marksSection") renderMarksTable();
  if (targetTab === "analysisSection") renderAnalysis();
  if (targetTab === "timetableSection") renderTimetables();
  if (targetTab === "smsSection") renderSmsPanel();
}
function onMarksFormChange() {
  const form = document.getElementById("marksFormSelect")?.value || "I";
  const newFormSel = document.getElementById("newStudentForm");
  if (newFormSel) {
    newFormSel.value = form;
    renderRegistrationSubjects();
  }
  renderMarksTable();
}
function renderMarksTable() {
  const table = document.getElementById("marksTable");
  const formSelect = document.getElementById("marksFormSelect");
  const role = getEffectiveRole();
  if (!table || !formSelect) return;
  renderWorkflowBanner();
  const selectedForm = formSelect.value;
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const key = getContextKey();
  const rec = getWorkflowRecord(selectedForm, key);
  const availableSubs = getAvailableSubjectsForForm(selectedForm, year);
  const selectedTeacherSub = (document.getElementById("teacherSubjectSelect")?.value) ||
    ((currentUser && currentUser.role === "subject_teacher" && currentUser.subject) ? currentUser.subject : availableSubs[0]);
  const displaySubjects = role === "subject_teacher" ? [selectedTeacherSub] : availableSubs;
  const filtered = sortStudentsFemaleThenMaleAZ(
    studentsData.filter((s) => {
      if (s.form !== selectedForm) return false;
      if (role === "subject_teacher") {
        return getStudentSubjects(s, selectedForm, year).includes(selectedTeacherSub);
      }
      return true;
    })
  );
  const ranked = [...filtered].sort((a, b) => {
    if (role === "subject_teacher") {
      const va = Number(getStudentMarks(a, key)[selectedTeacherSub] ?? -1);
      const vb = Number(getStudentMarks(b, key)[selectedTeacherSub] ?? -1);
      return vb - va;
    }
    const ma = getApprovedMarksForStudent(a, key);
    const mb = getApprovedMarksForStudent(b, key);
    const avgA = (() => {
      const subs = getStudentSubjects(a, a.form, year);
      let t = 0, c = 0;
      subs.forEach((sub) => {
        if (ma[sub] !== null && ma[sub] !== undefined && ma[sub] !== "") {
          t += Number(ma[sub]); c += 1;
        }
      });
      return c > 0 ? t / c : 0;
    })();
    const avgB = (() => {
      const subs = getStudentSubjects(b, b.form, year);
      let t = 0, c = 0;
      subs.forEach((sub) => {
        if (mb[sub] !== null && mb[sub] !== undefined && mb[sub] !== "") {
          t += Number(mb[sub]); c += 1;
        }
      });
      return c > 0 ? t / c : 0;
    })();
    return avgB - avgA;
  });
  let html = `
    <thead>
      <tr>
        <th>Student Name</th>
        <th>Sex</th>
        ${role === "subject_teacher" ? "" : `<th>Parent Phone</th>`}
        ${displaySubjects.map((s) => `<th>${escapeHtml(s)}</th>`).join("")}
        ${role === "subject_teacher"
          ? `<th>Grade</th><th>Remark</th><th>Position</th>`
          : `<th>Average</th><th>Pts</th><th>Div</th><th>Position</th>${role === "academic" ? `<th class="no-print">Action</th>` : ""}`}
      </tr>
    </thead>
    <tbody>
  `;
  if (filtered.length === 0) {
    const colCount = displaySubjects.length + (role === "subject_teacher" ? 5 : (role === "academic" ? 8 : 7));
    html += `
      <tr>
        <td colspan="${colCount}">${role === "subject_teacher"
          ? `No students registered for ${escapeHtml(selectedTeacherSub)} in Form ${escapeHtml(selectedForm)}.`
          : `No students registered in Form ${escapeHtml(selectedForm)} yet.`}</td>
      </tr>
    `;
  } else {
    filtered.forEach((student) => {
      const rawMarks = getStudentMarks(student, key);
      const approvedMarks = getApprovedMarksForStudent(student, key);
      const stuSubs = getStudentSubjects(student, selectedForm, year);
      const rank = ranked.findIndex((item) => item.id === student.id) + 1;
      let tailCells = "";
      if (role === "subject_teacher") {
        const rawVal = rawMarks[selectedTeacherSub];
        const info = getGradeInfo(rawVal, "en");
        tailCells = `
          <td><strong>${info.grade || "-"}</strong></td>
          <td>${rawVal !== null && rawVal !== undefined && rawVal !== "" ? info.remark : "-"}</td>
          <td><strong>${rawVal !== null && rawVal !== undefined && rawVal !== "" ? `${rank}/${filtered.length}` : "-"}</strong></td>
        `;
      } else {
        let total = 0, count = 0;
        const ptsList = [];
        stuSubs.forEach((sub) => {
          const v = approvedMarks[sub];
          if (v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v))) {
            total += Number(v);
            count += 1;
            ptsList.push(getGradeInfo(v).points);
          }
        });
        const avg = count > 0 ? total / count : 0;
        const { division, pointsSum } = computeDivision(ptsList);
        tailCells = `
          <td><strong>${count > 0 ? avg.toFixed(1) : "0.0"}</strong></td>
          <td>${count > 0 ? pointsSum : ""}</td>
          <td class="div-badge">${count > 0 ? division : ""}</td>
          <td><strong>${count > 0 ? `${rank}/${filtered.length}` : "-"}</strong></td>
          ${role === "academic"
            ? `<td class="no-print"><button type="button" class="btn-sm btn-delete" onclick="deleteStudent(${student.id})">Delete</button></td>`
            : ""}
        `;
      }
      html += `
        <tr>
          <td class="name-col">${escapeHtml(student.name)}</td>
          <td><strong>${escapeHtml(student.gender || "M")}</strong></td>
          ${role === "subject_teacher" ? "" : `<td>${escapeHtml(student.phone)}</td>`}
          ${displaySubjects.map((sub) => {
            if (!stuSubs.includes(sub)) {
              return `<td class="not-registered-cell">-</td>`;
            }
            if (role === "subject_teacher") {
              const val = rawMarks[sub] ?? "";
              return `
                <td>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    class="score-input"
                    value="${val}"
                    placeholder="-"
                    onchange="updateStudentMark(${student.id}, '${sub}', this.value)"
                  />
                </td>
              `;
            }
            const isApp = isSubjectApprovedAndClean(student, sub, selectedForm, key);
            const isStudentPending = Boolean(rec.dirtyMarksByStudent?.[String(student.id)]?.[sub]);
            if (!isApp) {
              const label = isStudentPending
                ? `<span class="pending-pill" title="Modified mark awaiting Academic Approval">Pending</span>`
                : `<span style="color:#94a3b8;">-</span>`;
              return `<td>${label}</td>`;
            }
            const appVal = approvedMarks[sub] ?? "-";
            return `<td><strong>${appVal}</strong></td>`;
          }).join("")}
          ${tailCells}
        </tr>
      `;
    });
  }
  html += `</tbody>`;
  table.innerHTML = html;
}
function updateStudentMark(studentId, subject, rawValue) {
  const student = studentsData.find((s) => s.id === studentId);
  if (!student) return;
  const role = getEffectiveRole();
  const key = getContextKey();
  const rec = getWorkflowRecord(student.form, key);
  const marks = getStudentMarks(student, key);
  const prevScore = marks[subject] ?? null;
  let nextScore = null;
  if (rawValue !== "") {
    const num = Math.max(0, Math.min(100, Number(rawValue)));
    nextScore = Number.isNaN(num) ? null : num;
  }
  marks[subject] = nextScore;
  const sKey = String(studentId);
  const actuallyChanged = String(prevScore) !== String(nextScore);
  if (role === "subject_teacher") {
    if (actuallyChanged) {
      if (!rec.dirtyMarksByStudent[sKey]) rec.dirtyMarksByStudent[sKey] = {};
      rec.dirtyMarksByStudent[sKey][subject] = true;
    }
  } else if (role === "academic") {
    rec.subjectsApproved[subject] = new Date().toLocaleString();
    delete rec.subjectsSent[subject];
    captureApprovedSubjectSnapshot(studentId, subject, marks[subject], rec);
  }
  saveStudents();
  saveWorkflow();
  renderMarksTable();
  renderReport();
  renderAnalysis();
  renderSmsPanel();
}
function finalizeStudentRegistration(payload) {
  const { name, gender, form, phone, subjects } = payload;
  studentsData.push({
    id: `${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name,
    gender,
    form,
    phone,
    subjects,
    marksByKey: {},
    metaByKey: {}
  });
  saveStudents();
  const nameInput = document.getElementById("newStudentName");
  const phoneInput = document.getElementById("newStudentPhone");
  if (nameInput) nameInput.value = "";
  if (phoneInput) phoneInput.value = "";
  const marksFormEl = document.getElementById("marksFormSelect");
  const repFormEl = document.getElementById("reportFormSelect");
  if (marksFormEl) marksFormEl.value = form;
  if (repFormEl) repFormEl.value = form;
  pendingDuplicateStudent = null;
  populateRemoveSubjectStudents();
  renderMarksTable();
  populateReportStudents();
  renderAnalysis();
  renderSmsPanel();
}
function addStudent() {
  const nameInput = document.getElementById("newStudentName");
  const genderInput = document.getElementById("newStudentGender");
  const formInput = document.getElementById("newStudentForm");
  const phoneInput = document.getElementById("newStudentPhone");
  const name = nameInput.value.trim().toUpperCase();
  if (!name) {
    showSystemAlert("Please enter student full name.", "Missing Name");
    return;
  }
  const gender = genderInput ? genderInput.value : "M";
  const form = formInput.value;
  const phone = phoneInput.value.trim() || "-";
  const checkedSubs = Array.from(document.querySelectorAll(".reg-subject-chk:checked")).map((c) => c.value);
  const subjects = checkedSubs.length > 0 ? checkedSubs : getAvailableSubjectsForForm(form);
  const duplicateExists = studentsData.some(
    (s) => s.form === form && String(s.name || "").trim().toUpperCase() === name
  );
  if (duplicateExists) {
    pendingDuplicateStudent = { name, gender, form, phone, subjects };
    showSystemModal({
      title: "Duplicate Student Name",
      message: "this name already register ,do you want to change",
      confirmText: "Yes",
      cancelText: "No",
      onConfirm: () => {
        if (nameInput) {
          nameInput.focus();
          nameInput.select();
        }
      },
      onCancel: () => {
        if (pendingDuplicateStudent) {
          finalizeStudentRegistration(pendingDuplicateStudent);
        }
      }
    });
    return;
  }
  finalizeStudentRegistration({ name, gender, form, phone, subjects });
}
function deleteStudent(studentId) {
  const student = studentsData.find((s) => String(s.id) === String(studentId));
  if (!student) return;
  showSystemModal({
    title: "Delete Student",
    message: `Delete ${student.name} (Form ${student.form})?`,
    confirmText: "Delete",
    cancelText: "Cancel",
    onConfirm: () => {
      studentsData = studentsData.filter((s) => String(s.id) !== String(studentId));
      saveStudents();
      populateRemoveSubjectStudents();
      renderMarksTable();
      populateReportStudents();
      renderAnalysis();
      renderSmsPanel();
    }
  });
}
function populateReportStudents() {
  const formSel = document.getElementById("reportFormSelect");
  const stuSel = document.getElementById("reportStudentSelect");
  if (!formSel || !stuSel) return;
  const prevSelected = stuSel.value;
  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formSel.value));
  if (filtered.length === 0) {
    stuSel.innerHTML = `<option value="">-- No student in Form ${formSel.value} --</option>`;
  } else {
    stuSel.innerHTML = filtered.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
    if (prevSelected && filtered.some((s) => String(s.id) === String(prevSelected))) {
      stuSel.value = prevSelected;
    }
  }
  renderAccountantClassTable();
  renderClassTeacherMetaTable();
  renderReport();
}
function renderAccountantClassTable() {
  const role = getEffectiveRole();
  const box = document.getElementById("accountantFeesBox");
  const table = document.getElementById("accountantClassTable");
  if (!box || !table) return;
  if (role !== "accountant") {
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  const formVal = document.getElementById("accountantFormSelect")?.value || document.getElementById("reportFormSelect")?.value || "I";
  const key = getContextKey();
  const list = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formVal));
  if (list.length === 0) {
    table.innerHTML = `<thead><tr><th>Student Name</th>${FEE_ITEMS.map((f) => `<th>${f}</th>`).join("")}</tr></thead><tbody><tr><td colspan="${FEE_ITEMS.length + 1}">No students in Form ${formVal}.</td></tr></tbody>`;
    return;
  }
  table.innerHTML = `
    <thead>
      <tr>
        <th style="text-align:left;">Student Name</th>
        ${FEE_ITEMS.map((f) => `<th>${f}</th>`).join("")}
      </tr>
    </thead>
    <tbody>
      ${list.map((stu) => {
        const meta = getStudentMeta(stu, key);
        return `
          <tr>
            <td class="name-col">${escapeHtml(stu.name)}</td>
            ${FEE_ITEMS.map((item) => `
              <td>
                <input
                  type="text"
                  class="acc-fee-inp"
                  data-stu-id="${stu.id}"
                  data-fee-item="${item}"
                  value="${escapeHtml(meta.fees[item] || "")}"
                  placeholder="-"
                  style="width:75px; padding:4px; font-size:11.5px; text-align:right;"
                />
              </td>
            `).join("")}
          </tr>
        `;
      }).join("")}
    </tbody>
  `;
}
function saveAccountantClassTable() {
  const key = getContextKey();
  const inputs = document.querySelectorAll("#accountantClassTable .acc-fee-inp");
  inputs.forEach((inp) => {
    const stuId = inp.getAttribute("data-stu-id");
    const item = inp.getAttribute("data-fee-item");
    const student = studentsData.find((s) => String(s.id) === String(stuId));
    if (student) {
      const meta = getStudentMeta(student, key);
      meta.fees[item] = inp.value.trim();
    }
  });
  saveStudents();
  renderReport();
  showSystemAlert("Class contributions & debts saved!", "Saved");
}
function renderAccountantFeesPanel(student) {
  const role = getEffectiveRole();
  const accBox = document.getElementById("accountantFeesBox");
  const accInputs = document.getElementById("accountantFeesInputs");
  if (!accBox || !accInputs) return;
  if (role !== "accountant") {
    accBox.classList.add("hidden");
    return;
  }
  accBox.classList.remove("hidden");
  if (!student) {
    accInputs.innerHTML = `<div class="muted">No student selected.</div>`;
    return;
  }
  const meta = getStudentMeta(student);
  accInputs.innerHTML = FEE_ITEMS.map((item) => {
    const val = meta.fees[item] || "";
    return `
      <span><strong>${item}</strong></span>
      <input type="text" data-acc-fee="${item}" value="${escapeHtml(val)}" placeholder="Enter amount/debt" />
    `;
  }).join("");
}
function saveAccountantFees() {
  const stuId = document.getElementById("reportStudentSelect")?.value || "";
  const student = studentsData.find((s) => String(s.id) === String(stuId));
  if (!student) {
    showSystemAlert("Please select a student first.", "No Student Selected");
    return;
  }
  const meta = getStudentMeta(student);
  document.querySelectorAll("#accountantFeesInputs [data-acc-fee]").forEach((inp) => {
    const item = inp.getAttribute("data-acc-fee");
    meta.fees[item] = inp.value.trim();
  });
  saveStudents();
  renderAccountantClassTable();
  renderReport();
  showSystemAlert(`Contributions & debts saved for ${student.name}.`, "Saved");
}
function renderClassTeacherMetaTable() {
  const role = getEffectiveRole();
  const box = document.getElementById("classTeacherClassBox");
  const table = document.getElementById("classTeacherMetaTable");
  if (!box || !table) return;
  if (role !== "class_teacher") {
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  const formVal = (currentUser?.assignedClass) || document.getElementById("classMetaFormSelect")?.value || document.getElementById("reportFormSelect")?.value || "I";
  const key = getContextKey();
  const list = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formVal));
  const defaultCt = (schoolSettings.classTeachers && schoolSettings.classTeachers[formVal]) || "";
  if (list.length === 0) {
    table.innerHTML = `<thead><tr><th>Student Name</th><th>Tabia na Mwenendo (Jumla)</th><th>Maoni ya Mwalimu wa Darasa</th><th>Jina/Sahihi ya Mwl</th></tr></thead><tbody><tr><td colspan="4">No students in Form ${formVal}.</td></tr></tbody>`;
    return;
  }
  table.innerHTML = `
    <thead>
      <tr>
        <th style="text-align:left;">Student Name</th>
        <th>Tabia (Jumla)</th>
        <th>Maoni ya Mwalimu wa Darasa</th>
        <th>Jina/Sahihi</th>
      </tr>
    </thead>
    <tbody>
      ${list.map((stu) => {
        const meta = getStudentMeta(stu, key);
        const behVal = meta.overallBehavior || meta.behavior["KWA UJUMLA TABIA YAKE"] || "";
        return `
          <tr>
            <td class="name-col">${escapeHtml(stu.name)}</td>
            <td><input type="text" class="ct-beh-inp" data-stu-id="${stu.id}" value="${escapeHtml(behVal)}" placeholder="mf. nzuri" style="width:90px; padding:4px; font-size:11.5px;" /></td>
            <td><input type="text" class="ct-com-inp" data-stu-id="${stu.id}" value="${escapeHtml(meta.classComment || "")}" placeholder="Maoni..." style="width:100%; min-width:150px; padding:4px; font-size:11.5px;" /></td>
            <td><input type="text" class="ct-sig-inp" data-stu-id="${stu.id}" value="${escapeHtml(meta.classTeacherName || defaultCt)}" placeholder="Jina/Sahihi" style="width:120px; padding:4px; font-size:11.5px;" /></td>
          </tr>
        `;
      }).join("")}
    </tbody>
  `;
}
function saveClassTeacherMetaTable() {
  const key = getContextKey();
  const rows = document.querySelectorAll("#classTeacherMetaTable tbody tr");
  rows.forEach((tr) => {
    const behInp = tr.querySelector(".ct-beh-inp");
    if (!behInp) return;
    const stuId = behInp.getAttribute("data-stu-id");
    const comInp = tr.querySelector(".ct-com-inp");
    const sigInp = tr.querySelector(".ct-sig-inp");
    const student = studentsData.find((s) => String(s.id) === String(stuId));
    if (student) {
      const meta = getStudentMeta(student, key);
      meta.overallBehavior = behInp.value.trim();
      if (comInp) meta.classComment = comInp.value.trim();
      if (sigInp) meta.classTeacherName = sigInp.value.trim();
    }
  });
  saveStudents();
  renderReport();
  showSystemAlert("Class conduct, comments & teacher name/signature saved!", "Saved");
}
function renderMetaEditor(student) {
  const behaviorBox = document.getElementById("behaviorInputs");
  const feesBox = document.getElementById("feesInputs");
  if (!behaviorBox || !feesBox) return;
  if (!student) {
    behaviorBox.innerHTML = "";
    feesBox.innerHTML = "";
    return;
  }
  const meta = getStudentMeta(student);
  behaviorBox.innerHTML = [
    ...BEHAVIOR_ITEMS.map((item) => {
      const val = meta.behavior[item] || "";
      return `
        <span>${item}</span>
        <input type="text" value="${escapeHtml(val)}" placeholder="-" onchange="updateMetaField('behavior', '${item}', this.value)" />
      `;
    }),
    `
      <span>KWA UJUMLA TABIA YAKE</span>
      <input type="text" value="${escapeHtml(meta.overallBehavior || "")}" placeholder="-" onchange="updateOverallBehavior(this.value)" />
    `
  ].join("");
  feesBox.innerHTML = FEE_ITEMS.map((item) => {
    const val = meta.fees[item] || "";
    return `
      <span>${item}</span>
      <input type="text" value="${escapeHtml(val)}" placeholder="-" onchange="updateMetaField('fees', '${item}', this.value)" />
    `;
  }).join("");
  document.getElementById("inpClassTeacherName").value = meta.classTeacherName || "";
  document.getElementById("inpClassComment").value = meta.classComment || "";
  document.getElementById("inpHeadComment").value = meta.headComment || "";
}
function updateMetaField(group, field, val) {
  const stuId = document.getElementById("reportStudentSelect").value;
  const student = studentsData.find((s) => String(s.id) === String(stuId));
  if (!student) return;
  const meta = getStudentMeta(student);
  meta[group][field] = val.trim();
  saveStudents();
  renderReport();
}
function updateOverallBehavior(val) {
  const stuId = document.getElementById("reportStudentSelect").value;
  const student = studentsData.find((s) => String(s.id) === String(stuId));
  if (!student) return;
  const meta = getStudentMeta(student);
  meta.overallBehavior = val.trim();
  saveStudents();
  renderReport();
}
function saveStudentMeta() {
  const stuId = document.getElementById("reportStudentSelect").value;
  const student = studentsData.find((s) => String(s.id) === String(stuId));
  if (!student) return;
  const meta = getStudentMeta(student);
  meta.classTeacherName = document.getElementById("inpClassTeacherName").value.trim();
  meta.classComment = document.getElementById("inpClassComment").value.trim();
  meta.headComment = document.getElementById("inpHeadComment").value.trim();
  saveStudents();
  renderClassTeacherMetaTable();
  renderReport();
}
function generateSingleReportHtml(student, form, year, term, sameForm, ranked, key, isBulkItem = false) {
  const availableSubs = getAvailableSubjectsForForm(form, year);
  const defaultClassTeacher = (schoolSettings.classTeachers && schoolSettings.classTeachers[form]) || "";
  const classSigData = (schoolSettings.classSigs && schoolSettings.classSigs[form]) || "";
  const headSigData = schoolSettings.headSig || "";
  const logoSrc = schoolSettings.logoDataUrl || "logo.png";
  if (!student) {
    const subjRowsEmpty = availableSubs.map((sub) => `
      <tr>
        <td>${sub}</td>
        <td></td><td></td><td></td><td></td><td></td><td></td>
        <td style="text-align:center;">--/--</td>
        <td></td>
      </tr>
    `).join("");
    const behRowsEmpty = BEHAVIOR_ITEMS.map((b) => `<tr><td>${b}</td><td style="width:34px;"></td></tr>`).join("");
    const feeRowsEmpty = [
      ...FEE_ITEMS.map((f) => `<tr><td>${f}</td><td style="width:65px;"></td></tr>`),
      `<tr><td class="bold">KWA UJUMLA TABIA YAKE:</td><td style="width:65px;"></td></tr>`
    ].join("");
    return `
      <div class="report-sheet ${isBulkItem ? "bulk-report-page" : ""}">
        <div class="rep-header">
          <img src="${escapeHtml(logoSrc)}" alt="School Logo" class="rep-logo" />
          <div class="rep-title-block">
            <div class="rep-gov">PRIME MINISTER OFFICE TAMISEMI</div>
            <div class="rep-council">KILIMANJARO REGION, HAI DISTRICT COUNCIL</div>
            <div class="rep-school">TAMBARARE SECONDARY SCHOOL</div>
            <div class="rep-exam">TAARIFA YA MAENDELEO — ${escapeHtml(term)} (${escapeHtml(year)})</div>
            <div class="rep-sub">TAARIFA YA MAENDELEO YA MWANAFUNZI</div>
          </div>
          <div class="rep-spacer"></div>
        </div>
        <table class="rep-meta-table">
          <tr>
            <td style="width: 58%; font-weight: bold;">${escapeHtml(term)} YA MWAKA ${escapeHtml(year)}</td>
            <td style="width: 15%; font-weight: bold;">TAREHE:</td>
            <td style="width: 27%; text-align: center; font-weight: bold;">${escapeHtml(schoolSettings.reportDate || "")}</td>
          </tr>
          <tr>
            <td colspan="2"><strong>JINA:</strong> &nbsp;&nbsp; </td>
            <td><strong>KIDATO:</strong> &nbsp;&nbsp;&nbsp;&nbsp; ${escapeHtml(form)}</td>
          </tr>
        </table>
        <div class="rep-body-grid">
          <div class="rep-col-left">
            <div class="rep-box-title">A. MATOKEO YA MITIHANI</div>
            <table class="rep-table">
              <thead>
                <tr>
                  <th style="text-align: left; width: 22%;">MASOMO</th>
                  <th colspan="2" style="width: 18%;">MAZOEZI</th>
                  <th colspan="2" style="width: 18%;">MTIHANI WA MUHULA</th>
                  <th colspan="2" style="width: 18%;">WASTANI</th>
                  <th class="v-th" style="width: 7%;"><span>DARAJA</span></th>
                  <th style="width: 17%;">MAONI</th>
                </tr>
              </thead>
              <tbody>${subjRowsEmpty}</tbody>
            </table>
          </div>
          <div class="rep-col-right">
            <div class="rep-box-title">B. TABIA NA MWENENDO</div>
            <table class="rep-table"><tbody>${behRowsEmpty}</tbody></table>
            <div class="rep-box-title" style="margin-top: 4px;">C. MICHANGO MBALIMBALI NA MADENI</div>
            <table class="rep-table"><tbody>${feeRowsEmpty}</tbody></table>
            <div class="rep-box-title" style="margin-top: 4px;">D. TAFSIRI YA VIWANGO VYA UFAULU</div>
            <table class="rep-table" style="text-align: center;">
              <thead><tr><th>ALAMA</th><th>DARAJA</th><th>MAELEZO</th></tr></thead>
              <tbody>
                <tr><td>75 - 100</td><td>A</td><td>VIZURI SANA</td></tr>
                <tr><td>65 - 74</td><td>B</td><td>VIZURI</td></tr>
                <tr><td>45 - 64</td><td>C</td><td>WASTANI</td></tr>
                <tr><td>30 - 44</td><td>D</td><td>DHAIFU</td></tr>
                <tr><td>00 - 29</td><td>F</td><td>MBAYA</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <table class="rep-meta-table" style="margin-top: 6px;">
          <tr>
            <td style="width: 56%; font-weight: bold;">AMEKUWA NAFASI YA: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; KATI YA: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ${sameForm.length || ""}</td>
            <td style="width: 44%; font-weight: bold;">DIVISHENI: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; POINT &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </td>
          </tr>
        </table>
        <div class="rep-signatures">
          <div class="sig-grid"><span class="sig-label">Maoni ya Mwl wa Darasa:</span><span class="sig-value italic"></span><span></span></div>
          <div class="sig-grid"><span class="sig-label">Jina/Sahihi ya Mwl wa Darasa:</span><span class="sig-value bold">${escapeHtml(defaultClassTeacher)}</span><span class="sig-visual-box">${classSigData ? `<img src="${escapeHtml(classSigData)}" alt="Sig" class="sig-img" />` : `<span class="sig-init bold">${getInitials(defaultClassTeacher)}</span>`}</span></div>
          <div class="sig-grid" style="margin-top: 6px;"><span class="sig-label">Maoni ya Mkuu wa Shule:</span><span class="sig-value italic"></span><span></span></div>
          <div class="sig-grid"><span class="sig-label">Jina/Sahihi Mkuu wa Shule:</span><span class="sig-value bold">${escapeHtml(schoolSettings.headName || "")}</span><span class="sig-visual-box">${headSigData ? `<img src="${escapeHtml(headSigData)}" alt="Sig" class="sig-img" />` : `<span class="sig-init bold">${getInitials(schoolSettings.headName)}</span>`}</span></div>
        </div>
        <div class="rep-footer">
          <div>Imetolewa na ofisi ya taaluma simu namba ${escapeHtml(schoolSettings.officePhones || "")}</div>
          <div class="bold">${escapeHtml(schoolSettings.closingNotice || "")}</div>
        </div>
      </div>
    `;
  }
  const meta = getStudentMeta(student, key);
  const summary = computeStudentSummary(student, key);
  const pos = ranked.findIndex((s) => s.id === student.id) + 1;
  const activeClassTeacher = meta.classTeacherName || defaultClassTeacher;
  const stuSubs = getStudentSubjects(student, form, year);
  let totalFinal = 0;
  let countFinal = 0;
  let rowsHtml = availableSubs.map((sub) => {
    if (!stuSubs.includes(sub)) {
      return `
        <tr>
          <td>${sub}</td>
          <td style="text-align:center;">-</td>
          <td style="text-align:center;">-</td>
          <td style="text-align:center;">-</td>
          <td style="text-align:center;">-</td>
          <td style="text-align:center;">-</td>
          <td style="text-align:center;">-</td>
          <td style="text-align:center;">--/--</td>
          <td style="text-align:center;">-</td>
        </tr>
      `;
    }
    const bd = computeReportSubjectBreakdown(student, sub, year, term);
    if (bd.finalScore === null) {
      return `
        <tr>
          <td>${sub}</td>
          <td></td><td></td><td></td><td></td><td></td><td></td>
          <td style="text-align:center;">--/--</td>
          <td></td>
        </tr>
      `;
    }
    totalFinal += bd.finalScore;
    countFinal += 1;
    const mazInfo = bd.mazScore !== null ? getGradeInfo(bd.mazScore, "sw") : { grade: "", remark: "" };
    const termInfo = bd.termScore !== null ? getGradeInfo(bd.termScore, "sw") : { grade: "", remark: "" };
    const finInfo = getGradeInfo(bd.finalScore, "sw");
    const subRankList = sameForm
      .filter((st) => getStudentSubjects(st, form, year).includes(sub))
      .map((st) => ({ id: st.id, val: computeReportSubjectBreakdown(st, sub, year, term).finalScore }))
      .filter((x) => x.val !== null)
      .sort((a, b) => b.val - a.val);
    const subPos = subRankList.findIndex((x) => x.id === student.id) + 1;
    return `
      <tr>
        <td>${sub}</td>
        <td style="text-align:center;">${bd.mazScore !== null ? bd.mazScore : ""}</td>
        <td style="text-align:center; font-weight:bold;">${mazInfo.grade}</td>
        <td style="text-align:center;">${bd.termScore !== null ? bd.termScore : ""}</td>
        <td style="text-align:center; font-weight:bold;">${termInfo.grade}</td>
        <td style="text-align:center;">${bd.finalScore}</td>
        <td style="text-align:center; font-weight:bold;">${finInfo.grade}</td>
        <td style="text-align:center;">${subPos}/${subRankList.length}</td>
        <td style="text-align:center; font-weight:bold;">${finInfo.remark}</td>
      </tr>
    `;
  }).join("");
  const avgRounded = countFinal > 0 ? Math.round(totalFinal / countFinal) : null;
  const avgInfo = avgRounded !== null ? getGradeInfo(avgRounded, "sw") : { grade: "", remark: "" };
  rowsHtml += `
    <tr class="bold">
      <td>WASTANI</td>
      <td style="text-align:center;"></td>
      <td style="text-align:center;"></td>
      <td style="text-align:center;"></td>
      <td style="text-align:center;"></td>
      <td style="text-align:center;">${avgRounded !== null ? avgRounded : ""}</td>
      <td style="text-align:center;">${avgInfo.grade}</td>
      <td style="text-align:center;">${countFinal > 0 ? `${pos}/${sameForm.length}` : ""}</td>
      <td style="text-align:center;">${avgInfo.remark}</td>
    </tr>
  `;
  const behHtml = BEHAVIOR_ITEMS.map(
    (b) => `<tr><td>${b}</td><td style="width:34px; text-align:center; font-weight:bold;">${escapeHtml(meta.behavior[b] || "")}</td></tr>`
  ).join("");
  const feeHtml = [
    ...FEE_ITEMS.map(
      (f) => `<tr><td>${f}</td><td style="width:65px; text-align:right; font-weight:bold;">${escapeHtml(meta.fees[f] || "")}</td></tr>`
    ),
    `<tr><td class="bold">KWA UJUMLA TABIA YAKE:</td><td style="width:65px; text-align:center; font-weight:bold;">${escapeHtml(meta.overallBehavior || "")}</td></tr>`
  ].join("");
  return `
    <div class="report-sheet ${isBulkItem ? "bulk-report-page" : ""}">
      <div class="rep-header">
        <img src="${escapeHtml(logoSrc)}" alt="School Logo" class="rep-logo" />
        <div class="rep-title-block">
          <div class="rep-gov">PRIME MINISTER OFFICE TAMISEMI</div>
          <div class="rep-council">KILIMANJARO REGION, HAI DISTRICT COUNCIL</div>
          <div class="rep-school">TAMBARARE SECONDARY SCHOOL</div>
          <div class="rep-exam">TAARIFA YA MAENDELEO — ${escapeHtml(term)} (${escapeHtml(year)})</div>
          <div class="rep-sub">TAARIFA YA MAENDELEO YA MWANAFUNZI</div>
        </div>
        <div class="rep-spacer"></div>
      </div>
      <table class="rep-meta-table">
        <tr>
          <td style="width: 58%; font-weight: bold;">${escapeHtml(term)} YA MWAKA ${escapeHtml(year)}</td>
          <td style="width: 15%; font-weight: bold;">TAREHE:</td>
          <td style="width: 27%; text-align: center; font-weight: bold;">${escapeHtml(schoolSettings.reportDate || "")}</td>
        </tr>
        <tr>
          <td colspan="2"><strong>JINA:</strong> &nbsp;&nbsp; ${escapeHtml(student.name)}</td>
          <td><strong>KIDATO:</strong> &nbsp;&nbsp;&nbsp;&nbsp; ${escapeHtml(student.form)}</td>
        </tr>
      </table>
      <div class="rep-body-grid">
        <div class="rep-col-left">
          <div class="rep-box-title">A. MATOKEO YA MITIHANI</div>
          <table class="rep-table">
            <thead>
              <tr>
                <th style="text-align: left; width: 22%;">MASOMO</th>
                <th colspan="2" style="width: 18%;">MAZOEZI</th>
                <th colspan="2" style="width: 18%;">MTIHANI WA MUHULA</th>
                <th colspan="2" style="width: 18%;">WASTANI</th>
                <th class="v-th" style="width: 7%;"><span>DARAJA</span></th>
                <th style="width: 17%;">MAONI</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="rep-col-right">
          <div class="rep-box-title">B. TABIA NA MWENENDO</div>
          <table class="rep-table"><tbody>${behHtml}</tbody></table>
          <div class="rep-box-title" style="margin-top: 4px;">C. MICHANGO MBALIMBALI NA MADENI</div>
          <table class="rep-table"><tbody>${feeHtml}</tbody></table>
          <div class="rep-box-title" style="margin-top: 4px;">D. TAFSIRI YA VIWANGO VYA UFAULU</div>
          <table class="rep-table" style="text-align: center;">
            <thead><tr><th>ALAMA</th><th>DARAJA</th><th>MAELEZO</th></tr></thead>
            <tbody>
              <tr><td>75 - 100</td><td>A</td><td>VIZURI SANA</td></tr>
              <tr><td>65 - 74</td><td>B</td><td>VIZURI</td></tr>
              <tr><td>45 - 64</td><td>C</td><td>WASTANI</td></tr>
              <tr><td>30 - 44</td><td>D</td><td>DHAIFU</td></tr>
              <tr><td>00 - 29</td><td>F</td><td>MBAYA</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <table class="rep-meta-table" style="margin-top: 6px;">
        <tr>
          <td style="width: 56%; font-weight: bold;">AMEKUWA NAFASI YA: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ${countFinal > 0 ? pos : ""} &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; KATI YA: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ${sameForm.length || ""}</td>
          <td style="width: 44%; font-weight: bold;">DIVISHENI: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ${summary.count > 0 ? summary.division : ""} &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; POINT &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ${summary.count > 0 ? summary.pointsSum : ""}</td>
        </tr>
      </table>
      <div class="rep-signatures">
        <div class="sig-grid"><span class="sig-label">Maoni ya Mwl wa Darasa:</span><span class="sig-value italic">${escapeHtml(meta.classComment || "")}</span><span></span></div>
        <div class="sig-grid"><span class="sig-label">Jina/Sahihi ya Mwl wa Darasa:</span><span class="sig-value bold">${escapeHtml(activeClassTeacher)}</span><span class="sig-visual-box">${classSigData ? `<img src="${escapeHtml(classSigData)}" alt="Sig" class="sig-img" />` : `<span class="sig-init bold">${getInitials(activeClassTeacher)}</span>`}</span></div>
        <div class="sig-grid" style="margin-top: 6px;"><span class="sig-label">Maoni ya Mkuu wa Shule:</span><span class="sig-value italic">${escapeHtml(meta.headComment || "")}</span><span></span></div>
        <div class="sig-grid"><span class="sig-label">Jina/Sahihi Mkuu wa Shule:</span><span class="sig-value bold">${escapeHtml(schoolSettings.headName || "")}</span><span class="sig-visual-box">${headSigData ? `<img src="${escapeHtml(headSigData)}" alt="Sig" class="sig-img" />` : `<span class="sig-init bold">${getInitials(schoolSettings.headName)}</span>`}</span></div>
      </div>
      <div class="rep-footer">
        <div>Imetolewa na ofisi ya taaluma simu namba ${escapeHtml(schoolSettings.officePhones || "")}</div>
        <div class="bold">${escapeHtml(schoolSettings.closingNotice || "")}</div>
      </div>
    </div>
  `;
}
function printWholeClassReports() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can print whole class reports.", "Permission Denied");
    return;
  }
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const form = document.getElementById("reportFormSelect")?.value || "I";
  const sameForm = studentsData.filter((s) => s.form === form);
  if (sameForm.length === 0) {
    showSystemAlert(`No students found in Form ${form}.`, "No Students");
    return;
  }
  const key = getContextKey();
  const ranked = [...sameForm].sort(
    (a, b) => computeStudentSummary(b, key).avg - computeStudentSummary(a, key).avg
  );
  const singleSheet = document.getElementById("printableReport");
  const bulkContainer = document.getElementById("bulkClassReportsContainer");
  if (!singleSheet || !bulkContainer) return;
  bulkContainer.innerHTML = ranked
    .map((stu) => generateSingleReportHtml(stu, form, year, term, sameForm, ranked, key, true))
    .join("");
  singleSheet.classList.add("hidden");
  bulkContainer.classList.remove("hidden");
  window.print();
  setTimeout(() => {
    bulkContainer.classList.add("hidden");
    bulkContainer.innerHTML = "";
    singleSheet.classList.remove("hidden");
  }, 400);
}
function renderReport() {
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const form = document.getElementById("reportFormSelect")?.value || "I";
  const stuId = document.getElementById("reportStudentSelect")?.value || "";
  const student = studentsData.find((s) => String(s.id) === String(stuId)) || null;
  renderMetaEditor(student);
  renderAccountantFeesPanel(student);
  const sameForm = studentsData.filter((s) => s.form === form);
  const key = getContextKey();
  const ranked = [...sameForm].sort(
    (a, b) => computeStudentSummary(b, key).avg - computeStudentSummary(a, key).avg
  );
  const singleSheet = document.getElementById("printableReport");
  if (singleSheet) {
    singleSheet.className = "report-sheet";
    singleSheet.innerHTML = generateSingleReportHtml(student, form, year, term, sameForm, ranked, key, false)
      .replace(/^<div class="report-sheet\s*">/, "")
      .replace(/<\/div>\s*$/, "");
  }
}
function getFilteredAnalysisStudents() {
  const role = getEffectiveRole();
  const formSel = document.getElementById("analysisFormSelect");
  const filterSel = document.getElementById("analysisFilterSelect");
  let selectedForm = formSel ? formSel.value : "ALL";
  if (role === "class_teacher" && currentUser?.assignedClass) {
    selectedForm = currentUser.assignedClass;
    if (formSel) formSel.value = selectedForm;
  }
  const selectedFilter = filterSel ? filterSel.value : "ALL";
  const key = getContextKey();
  const baseList = sortStudentsFemaleThenMaleAZ(
    selectedForm === "ALL"
      ? [...studentsData]
      : studentsData.filter((s) => s.form === selectedForm)
  );
  const ranked = baseList
    .map((stu) => ({ student: stu, summary: computeStudentSummary(stu, key) }))
    .sort((a, b) => b.summary.avg - a.summary.avg);
  const filtered = baseList
    .map((stu) => ({ student: stu, summary: computeStudentSummary(stu, key) }))
    .filter(({ summary }) => {
      if (selectedFilter === "PASSED") return ["I", "II", "III", "IV"].includes(summary.division);
      if (selectedFilter === "DIV_1_3") return ["I", "II", "III"].includes(summary.division);
      if (selectedFilter === "FAILED") return summary.count > 0 && summary.division === "0";
      return true;
    });
  return { selectedForm, baseList, ranked, filtered, key };
}
function pointsFromScore(score) {
  const s = Number(score);
  if (s >= 75) return 1;
  if (s >= 65) return 2;
  if (s >= 45) return 3;
  if (s >= 30) return 4;
  return 5;
}
function getGpaCompetency(gpa) {
  if (gpa === null || Number.isNaN(gpa)) return { label: "-", cls: "" };
  if (gpa <= 1.5) return { label: "Grade A (Excellent)", cls: "badge-good" };
  if (gpa <= 2.5) return { label: "Grade B (Very Good)", cls: "badge-good" };
  if (gpa <= 3.5) return { label: "Grade C (Good)", cls: "badge-good" };
  if (gpa <= 4.5) return { label: "Grade D (Satisfactory)", cls: "badge-sat" };
  return { label: "Grade F (Unsatisfactory)", cls: "badge-poor" };
}
function computeGroupStats(list, key) {
  const year = key.split("|")[0];
  const regist = list.length;
  const absent = 0;
  const withheld = 0;
  const noCa = 0;
  let sat = 0;
  let passed = 0;
  const divCounts = { I: 0, II: 0, III: 0, IV: 0, "0": 0 };
  let totalGradePoints = 0;
  let totalSubjectEntries = 0;
  list.forEach((stu) => {
    const stuSubjects = getStudentSubjects(stu, stu.form, year);
    const marks = getApprovedMarksForStudent(stu, key);
    const sum = computeStudentSummary(stu, key);
    const satSubCount = stuSubjects.filter((sub) => {
      const v = marks[sub];
      return v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v));
    }).length;
    if (satSubCount > 0) {
      sat += 1;
      if (divCounts[sum.division] !== undefined) {
        divCounts[sum.division] += 1;
      }
      if (["I", "II", "III", "IV"].includes(sum.division)) {
        passed += 1;
      }
      stuSubjects.forEach((sub) => {
        const v = marks[sub];
        if (v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v))) {
          totalGradePoints += pointsFromScore(v);
          totalSubjectEntries += 1;
        }
      });
    }
  });
  const clean = Math.max(0, sat - absent - withheld - noCa);
  const gpa = totalSubjectEntries > 0 ? totalGradePoints / totalSubjectEntries : null;
  return {
    regist,
    absent,
    sat,
    withheld,
    noCa,
    clean,
    passed,
    divCounts,
    gpa
  };
}
function renderNoticeboard(selectedForm, baseList, ranked, filtered, key) {
  const formHeading = document.getElementById("nbFormHeading");
  const examHeading = document.getElementById("nbExamHeading");
  const nbDivTable = document.getElementById("nbDivisionSummaryTable");
  const nbStuTable = document.getElementById("nbStudentsTable");
  if (!nbDivTable || !nbStuTable) return;
  const year = document.getElementById("yearSelect").value;
  const term = document.getElementById("termSelect").value;
  const exam = document.getElementById("examSelect").value;
  const activeForm = selectedForm === "ALL"
    ? (document.getElementById("marksFormSelect")?.value || "I")
    : selectedForm;
  if (formHeading) {
    formHeading.textContent = `FORM ${activeForm}`;
  }
  if (examHeading) {
    examHeading.textContent = `${exam} — ${term} (${year})`;
  }
  const fList = baseList.filter((s) => s.gender === "F");
  const mList = baseList.filter((s) => (s.gender || "M") === "M");
  const countDivs = (arr) => {
    const c = { I: 0, II: 0, III: 0, IV: 0, "0": 0 };
    arr.forEach((stu) => {
      const d = computeStudentSummary(stu, key).division;
      if (c[d] !== undefined) c[d] += 1;
    });
    return c;
  };
  const fDiv = countDivs(fList);
  const mDiv = countDivs(mList);
  const tDiv = {
    I: fDiv.I + mDiv.I,
    II: fDiv.II + mDiv.II,
    III: fDiv.III + mDiv.III,
    IV: fDiv.IV + mDiv.IV,
    "0": fDiv["0"] + mDiv["0"]
  };
  nbDivTable.innerHTML = `
    <thead>
      <tr>
        <th>SEX</th>
        <th>I</th>
        <th>II</th>
        <th>III</th>
        <th>IV</th>
        <th>0</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>F</strong></td>
        <td>${fDiv.I}</td>
        <td>${fDiv.II}</td>
        <td>${fDiv.III}</td>
        <td>${fDiv.IV}</td>
        <td>${fDiv["0"]}</td>
      </tr>
      <tr>
        <td><strong>M</strong></td>
        <td>${mDiv.I}</td>
        <td>${mDiv.II}</td>
        <td>${mDiv.III}</td>
        <td>${mDiv.IV}</td>
        <td>${mDiv["0"]}</td>
      </tr>
      <tr class="nb-total-row">
        <td><strong>T</strong></td>
        <td><strong>${tDiv.I}</strong></td>
        <td><strong>${tDiv.II}</strong></td>
        <td><strong>${tDiv.III}</strong></td>
        <td><strong>${tDiv.IV}</strong></td>
        <td><strong>${tDiv["0"]}</strong></td>
      </tr>
    </tbody>
  `;
  if (filtered.length === 0) {
    nbStuTable.innerHTML = `
      <thead>
        <tr>
          <th style="text-align:left;">NAME OF STUDENT</th>
          <th>SEX</th>
          <th>PTS</th>
          <th>DIV</th>
          <th>POSITION</th>
          <th style="text-align:left;">DETAILED SUBJECTS</th>
        </tr>
      </thead>
      <tbody>
        <tr><td colspan="6" style="text-align:center;">No approved student results available for this selection.</td></tr>
      </tbody>
    `;
    return;
  }
  const rowsHtml = filtered.map(({ student, summary }) => {
    const pos = ranked.findIndex((x) => x.student.id === student.id) + 1;
    const marks = getApprovedMarksForStudent(student, key);
    const stuSubs = getStudentSubjects(student, student.form, year);
    const detailStr = stuSubs.map((sub) => {
      const val = marks[sub];
      if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) {
        return `${sub} - '-'`;
      }
      const g = getGradeInfo(Number(val)).grade;
      return `${sub} - '${g}'`;
    }).join(" ");
    return `
      <tr>
        <td class="nb-name-cell">${escapeHtml(student.name)}</td>
        <td style="text-align:center;"><strong>${escapeHtml(student.gender || "M")}</strong></td>
        <td style="text-align:center;"><strong>${summary.count > 0 ? summary.pointsSum : "-"}</strong></td>
        <td style="text-align:center;"><strong>${summary.count > 0 ? summary.division : "-"}</strong></td>
        <td style="text-align:center;"><strong>${summary.count > 0 ? `${pos}/${ranked.length}` : "-"}</strong></td>
        <td class="nb-detail-cell detailed-subjects-cell">${escapeHtml(detailStr)}</td>
      </tr>
    `;
  }).join("");
  nbStuTable.innerHTML = `
    <thead>
      <tr>
        <th style="text-align:left;">NAME OF STUDENT</th>
        <th>SEX</th>
        <th>PTS</th>
        <th>DIV</th>
        <th>POSITION</th>
        <th style="text-align:left;">DETAILED SUBJECTS</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  `;
}
function drawGradesChart(gradeTotals) {
  const canvas = document.getElementById("gradesChartCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  const labels = ["A", "B", "C", "D", "F"];
  const values = labels.map((g) => gradeTotals[g] || 0);
  const colors = ["#047857", "#059669", "#2563eb", "#d97706", "#dc2626"];
  const maxVal = Math.max(1, ...values);
  const padLeft = 56;
  const padRight = 20;
  const padTop = 34;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  ctx.fillStyle = "#064e3b";
  ctx.font = "bold 11px Arial";
  ctx.fillText("Key: Grades A–F", width - 115, 16);
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padLeft, padTop);
  ctx.lineTo(padLeft, padTop + plotH);
  ctx.lineTo(padLeft + plotW, padTop + plotH);
  ctx.stroke();
  ctx.fillStyle = "#334155";
  ctx.font = "bold 10px Arial";
  ctx.fillText("Number of Students", 8, 16);
  ctx.fillText("0", padLeft - 14, padTop + plotH + 3);
  ctx.fillText(String(maxVal), padLeft - 18, padTop + 8);
  const barGap = 18;
  const barWidth = Math.max(24, (plotW - barGap * (labels.length + 1)) / labels.length);
  labels.forEach((lbl, idx) => {
    const val = values[idx];
    const barH = (val / maxVal) * (plotH - 10);
    const x = padLeft + barGap + idx * (barWidth + barGap);
    const y = padTop + plotH - barH;
    ctx.fillStyle = colors[idx];
    ctx.fillRect(x, y, barWidth, barH);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 11px Arial";
    ctx.textAlign = "center";
    ctx.fillText(String(val), x + barWidth / 2, y - 4);
    ctx.fillText(lbl, x + barWidth / 2, padTop + plotH + 16);
  });
  ctx.textAlign = "left";
}
function renderRankSubTable(title, items) {
  if (!items || items.length === 0) {
    return `<div><strong>${escapeHtml(title)}</strong><div class="muted">No records in this category.</div></div>`;
  }
  return `
    <div>
      <strong>${escapeHtml(title)}</strong>
      <table class="rank-sub-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Student Name</th>
            <th>Form</th>
            <th>Avg</th>
            <th>Pts</th>
            <th>Div</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((item, idx) => `
            <tr>
              <td>${idx + 1}</td>
              <td><strong>${escapeHtml(item.student.name)}</strong></td>
              <td>Form ${escapeHtml(item.student.form)}</td>
              <td>${item.summary.avg.toFixed(1)}%</td>
              <td>${item.summary.pointsSum || "-"}</td>
              <td><strong>${item.summary.division || "-"}</strong></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}
function renderAnalysis() {
  const role = getEffectiveRole();
  const formSel = document.getElementById("analysisFormSelect");
  const passedEl = document.getElementById("anaTotalPassed");
  const gpaEl = document.getElementById("anaClassGpa");
  const divTable = document.getElementById("divisionTable");
  const genderTable = document.getElementById("genderPerformanceTable");
  const subTable = document.getElementById("subjectAnalysisTable");
  const topBox = document.getElementById("topStudentsBox");
  const btnSendHos = document.getElementById("btnSendAnalysisToHos");
  const hosStatusBadge = document.getElementById("analysisHosStatusBadge");
  if (!formSel || !passedEl || !gpaEl || !divTable || !subTable) return;
  const year = document.getElementById("yearSelect").value;
  const { selectedForm, baseList, ranked, filtered, key } = getFilteredAnalysisStudents();
  if (btnSendHos) {
    btnSendHos.classList.toggle("hidden", role !== "academic");
  }
  if (hosStatusBadge) {
    const checkForms = selectedForm === "ALL" ? ["I", "II", "III", "IV"] : [selectedForm];
    const approved = checkForms.filter((f) => getWorkflowRecord(f, key).approvedByHos);
    const sent = checkForms.filter((f) => {
      const r = getWorkflowRecord(f, key);
      return r.sentToHos && !r.approvedByHos;
    });
    if (approved.length > 0 || sent.length > 0) {
      hosStatusBadge.classList.remove("hidden");
      hosStatusBadge.innerHTML = `
        <strong>H.O.S Dispatch Status:</strong>
        ${approved.length > 0 ? `<span class="approved-pill">Approved: Form ${approved.join(", ")}</span>` : ""}
        ${sent.length > 0 ? `<span class="pending-pill">Sent to H.O.S (Pending): Form ${sent.join(", ")}</span>` : ""}
      `;
    } else {
      hosStatusBadge.classList.add("hidden");
    }
  }
  renderNoticeboard(selectedForm, baseList, ranked, filtered, key);
  const overall = computeGroupStats(baseList, key);
  const comp = getGpaCompetency(overall.gpa);
  passedEl.textContent = String(overall.passed);
  gpaEl.innerHTML = overall.gpa !== null
    ? `${overall.gpa.toFixed(4)} &nbsp; <span class="${comp.cls}" style="padding: 2px 6px; border-radius: 3px;">${comp.label}</span>`
    : "0.0000";
  divTable.innerHTML = `
    <thead>
      <tr>
        <th>REGIST</th>
        <th>ABSENT</th>
        <th>SAT</th>
        <th>WITHHELD</th>
        <th>NO-CA</th>
        <th>CLEAN</th>
        <th>DIV I</th>
        <th>DIV II</th>
        <th>DIV III</th>
        <th>DIV IV</th>
        <th>DIV 0</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>${overall.regist}</strong></td>
        <td>${overall.absent}</td>
        <td><strong>${overall.sat}</strong></td>
        <td>${overall.withheld}</td>
        <td>${overall.noCa}</td>
        <td><strong>${overall.clean}</strong></td>
        <td><strong>${overall.divCounts.I}</strong></td>
        <td><strong>${overall.divCounts.II}</strong></td>
        <td><strong>${overall.divCounts.III}</strong></td>
        <td><strong>${overall.divCounts.IV}</strong></td>
        <td><strong>${overall.divCounts["0"]}</strong></td>
      </tr>
    </tbody>
  `;
  if (genderTable) {
    const males = baseList.filter((s) => (s.gender || "M") === "M");
    const females = baseList.filter((s) => s.gender === "F");
    const mStats = computeGroupStats(males, key);
    const fStats = computeGroupStats(females, key);
    const mComp = getGpaCompetency(mStats.gpa);
    const fComp = getGpaCompetency(fStats.gpa);
    genderTable.innerHTML = `
      <thead>
        <tr>
          <th style="text-align:left;">SEX</th>
          <th>REGIST</th>
          <th>SAT</th>
          <th>PASSED (DIV I–IV)</th>
          <th>DIV I</th>
          <th>DIV II</th>
          <th>DIV III</th>
          <th>DIV IV</th>
          <th>DIV 0</th>
          <th>GPA</th>
          <th>COMPETENCY LEVEL</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="name-col">MALE (M)</td>
          <td>${mStats.regist}</td>
          <td>${mStats.sat}</td>
          <td><strong>${mStats.passed}</strong></td>
          <td>${mStats.divCounts.I}</td>
          <td>${mStats.divCounts.II}</td>
          <td>${mStats.divCounts.III}</td>
          <td>${mStats.divCounts.IV}</td>
          <td>${mStats.divCounts["0"]}</td>
          <td><strong>${mStats.gpa !== null ? mStats.gpa.toFixed(4) : "-"}</strong></td>
          <td class="${mComp.cls}">${mComp.label}</td>
        </tr>
        <tr>
          <td class="name-col">FEMALE (F)</td>
          <td>${fStats.regist}</td>
          <td>${fStats.sat}</td>
          <td><strong>${fStats.passed}</strong></td>
          <td>${fStats.divCounts.I}</td>
          <td>${fStats.divCounts.II}</td>
          <td>${fStats.divCounts.III}</td>
          <td>${fStats.divCounts.IV}</td>
          <td>${fStats.divCounts["0"]}</td>
          <td><strong>${fStats.gpa !== null ? fStats.gpa.toFixed(4) : "-"}</strong></td>
          <td class="${fComp.cls}">${fComp.label}</td>
        </tr>
      </tbody>
    `;
  }
  const analysisSubjects = selectedForm !== "ALL"
    ? getAvailableSubjectsForForm(selectedForm, year)
    : getAllKnownSubjects();
  const allGradeTotals = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  const subRows = analysisSubjects.map((sub, idx) => {
    const code = getSubjectCode(sub, idx);
    let reg = 0;
    let sat = 0;
    const noCaSub = 0;
    const whdSub = 0;
    let passSub = 0;
    let ptsSum = 0;
    baseList.forEach((stu) => {
      const stuSubs = getStudentSubjects(stu, stu.form, year);
      if (!stuSubs.includes(sub)) return;
      reg += 1;
      const val = getApprovedMarksForStudent(stu, key)[sub];
      if (val !== null && val !== undefined && val !== "" && !Number.isNaN(Number(val))) {
        const num = Number(val);
        const info = getGradeInfo(num);
        sat += 1;
        ptsSum += pointsFromScore(num);
        if (allGradeTotals[info.grade] !== undefined) allGradeTotals[info.grade] += 1;
        if (num >= 30) passSub += 1;
      }
    });
    const cleanSub = Math.max(0, sat - noCaSub - whdSub);
    const subGpa = sat > 0 ? ptsSum / sat : null;
    const subComp = getGpaCompetency(subGpa);
    return `
      <tr>
        <td style="text-align:center;">${code}</td>
        <td class="name-col">${escapeHtml(sub)}</td>
        <td style="text-align:center;">${reg}</td>
        <td style="text-align:center;">${sat}</td>
        <td style="text-align:center;">${noCaSub}</td>
        <td style="text-align:center;">${whdSub}</td>
        <td style="text-align:center;">${cleanSub}</td>
        <td style="text-align:center;"><strong>${passSub}</strong></td>
        <td style="text-align:center;"><strong>${subGpa !== null ? subGpa.toFixed(4) : "-"}</strong></td>
        <td style="text-align:center;" class="${subComp.cls}">${subComp.label}</td>
      </tr>
    `;
  }).join("");
  subTable.innerHTML = `
    <thead>
      <tr>
        <th>CODE</th>
        <th style="text-align:left;">SUBJECT NAME</th>
        <th>REG</th>
        <th>SAT</th>
        <th>NO-CA</th>
        <th>W/HD</th>
        <th>CLEAN</th>
        <th>PASS</th>
        <th>GPA</th>
        <th>COMPETENCY LEVEL</th>
      </tr>
    </thead>
    <tbody>${subRows}</tbody>
  `;
  drawGradesChart(allGradeTotals);
  if (topBox) {
    const activeRanked = ranked.filter((x) => x.summary.count > 0);
    if (activeRanked.length === 0) {
      topBox.innerHTML = "No approved examination results entered yet to display top performers.";
    } else {
      const boysRanked = activeRanked.filter((x) => (x.student.gender || "M") === "M");
      const girlsRanked = activeRanked.filter((x) => x.student.gender === "F");
      const top10Boys = boysRanked.slice(0, 10);
      const top10Girls = girlsRanked.slice(0, 10);
      const low10Boys = [...boysRanked].sort((a, b) => a.summary.avg - b.summary.avg).slice(0, 10);
      const low10Girls = [...girlsRanked].sort((a, b) => a.summary.avg - b.summary.avg).slice(0, 10);
      const watchlist = activeRanked.filter((x) => x.summary.division === "0" || x.summary.avg < 45);
      topBox.innerHTML = [
        renderRankSubTable("Top 10 Best Performance — Boys", top10Boys),
        renderRankSubTable("Top 10 Best Performance — Girls", top10Girls),
        renderRankSubTable("Top 10 Low Performance — Boys", low10Boys),
        renderRankSubTable("Top 10 Low Performance — Girls", low10Girls),
        renderRankSubTable("Watchlist Students (Needs Close Support)", watchlist)
      ].join("");
    }
  }
}
function exportAnalysisCSV() {
  const { filtered, ranked, key } = getFilteredAnalysisStudents();
  const year = document.getElementById("yearSelect").value;
  const term = document.getElementById("termSelect").value;
  const exam = document.getElementById("examSelect").value;
  const allSubs = getAllKnownSubjects();
  const headers = ["Position", "Student Name", "Sex", "Form", "Parent Phone", "Average", "Points", "Division", ...allSubs];
  const rows = [headers.join(",")];
  filtered.forEach(({ student, summary }) => {
    const pos = ranked.findIndex((x) => x.student.id === student.id) + 1;
    const marks = getApprovedMarksForStudent(student, key);
    const subVals = allSubs.map((s) => (marks[s] ?? ""));
    const line = [
      summary.count > 0 ? pos : "",
      `"${student.name.replace(/"/g, '""')}"`,
      `"${student.gender || "M"}"`,
      `"Form ${student.form}"`,
      `"${student.phone || ""}"`,
      summary.count > 0 ? summary.avg.toFixed(1) : "",
      summary.count > 0 ? summary.pointsSum : "",
      summary.count > 0 ? summary.division : "",
      ...subVals
    ];
    rows.push(line.join(","));
  });
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Tambarare_Analysis_${year}_${term.replace(/\s+/g, "_")}_${exam.replace(/\s+/g, "_")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
/* =========================================================================
   EXAMINATION TIMETABLE & INVIGILATION TIME TABLE ENGINE (ACADEMIC ONLY)
   ========================================================================= */
function switchTimetableMode(mode) {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can access Examination & Invigilation TimeTables.", "Permission Denied");
    return;
  }
  activeTimetableMode = mode === "invigilation" ? "invigilation" : "exam";
  const examPanel = document.getElementById("examTimetablePanel");
  const invPanel = document.getElementById("invigilationTimetablePanel");
  const btnExam = document.getElementById("btnShowExamTimetableMode");
  const btnInv = document.getElementById("btnShowInvigilationMode");
  if (examPanel) examPanel.classList.toggle("hidden", activeTimetableMode !== "exam");
  if (invPanel) invPanel.classList.toggle("hidden", activeTimetableMode !== "invigilation");
  if (btnExam) btnExam.className = activeTimetableMode === "exam" ? "btn-primary" : "btn-sm btn-copy";
  if (btnInv) btnInv.className = activeTimetableMode === "invigilation" ? "btn-primary" : "btn-sm btn-copy";
  renderTimetables();
}
function formatTimeWithAmPm(time24) {
  if (!time24 || !time24.includes(":")) return "";
  const [hStr, mStr] = time24.split(":");
  let h = Number(hStr);
  const m = mStr.slice(0, 2).padStart(2, "0");
  if (Number.isNaN(h)) return "";
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${String(h).padStart(2, "0")}:${m} ${period}`;
}
function combineStartEndTime(start24, end24) {
  const s = formatTimeWithAmPm(start24);
  const e = formatTimeWithAmPm(end24);
  if (s && e) return `${s} - ${e}`;
  return s || e || "";
}
function syncExamTimetableHeader() {
  const examType = document.getElementById("ttExamTypeSelect")?.value || document.getElementById("examSelect")?.value || "TERMINAL EXAM";
  const formVal = document.getElementById("ttFormSelect")?.value || "I";
  const startVal = document.getElementById("ttStartTimeInput")?.value || "";
  const endVal = document.getElementById("ttEndTimeInput")?.value || "";
  const timeRange = combineStartEndTime(startVal, endVal);
  const formHeading = document.getElementById("ttFormHeading");
  const examHeading = document.getElementById("ttExamHeading");
  if (formHeading) {
    formHeading.textContent = formVal === "ALL" ? "WHOLE SCHOOL (FORM I – IV)" : `FORM ${formVal}`;
  }
  if (examHeading) {
    examHeading.textContent = timeRange
      ? `${examType} TIME TABLE (${timeRange})`
      : `${examType} TIME TABLE`;
  }
}
function getSelectedTimetableDaySubjects() {
  const checked = Array.from(document.querySelectorAll(".tt-day-subject-chk:checked")).map((c) => c.value);
  const typedRaw = (document.getElementById("ttSubjectInput")?.value || "").trim().toUpperCase();
  if (typedRaw) {
    const typedList = typedRaw.split(",").map((s) => s.trim()).filter(Boolean);
    const merged = [...checked];
    typedList.forEach((item) => {
      if (!merged.includes(item)) merged.push(item);
    });
    return merged.slice(0, 2);
  }
  return checked.slice(0, 2);
}
function syncTimetableSubjectTextFromChecks() {
  const checked = Array.from(document.querySelectorAll(".tt-day-subject-chk:checked")).map((c) => c.value);
  const inp = document.getElementById("ttSubjectInput");
  if (inp) {
    inp.value = checked.join(", ");
  }
}
function onTimetableDaySelected() {
  const daySel = document.getElementById("ttDaySelect");
  const badge = document.getElementById("ttSelectedDayBadge");
  const checklist = document.getElementById("ttSubjectsChecklist");
  const subjectInp = document.getElementById("ttSubjectInput");
  const dayVal = daySel?.value || "";
  if (!dayVal) {
    if (badge) {
      badge.textContent = "Select Day First";
      badge.className = "pending-pill";
    }
    if (checklist) checklist.innerHTML = "";
    if (subjectInp) subjectInp.value = "";
    return;
  }
  if (badge) {
    badge.textContent = `${dayVal} (Max 2 Subjects)`;
    badge.className = "approved-pill";
  }
  const formVal = document.getElementById("ttFormSelect")?.value || "I";
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const subs = formVal === "ALL"
    ? getAllKnownSubjects()
    : getAvailableSubjectsForForm(formVal, year);
  const rec = getActiveTimetableRecord(true);
  const existingForDay = (rec.examScheduleRows || []).find(
    (r) => String(r.day || "").toUpperCase() === dayVal.toUpperCase()
  );
  const preselected = existingForDay
    ? String(existingForDay.subjectsText || existingForDay.formI || "")
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
        .slice(0, 2)
    : [];
  if (checklist) {
    checklist.innerHTML = subs.map((sub) => {
      const isChecked = preselected.includes(sub);
      return `
        <label class="reg-sub-item">
          <input
            type="checkbox"
            class="tt-day-subject-chk"
            value="${sub}"
            ${isChecked ? "checked" : ""}
            onchange="handleTimetableSubjectCheck(this)"
          />
          <span>${sub}</span>
        </label>
      `;
    }).join("");
  }
  if (subjectInp) {
    subjectInp.value = preselected.join(", ");
  }
}
function handleTimetableSubjectCheck(chkEl) {
  const checked = Array.from(document.querySelectorAll(".tt-day-subject-chk:checked"));
  if (checked.length > 2) {
    chkEl.checked = false;
    showSystemAlert("Maximum 2 subjects are allowed per day/session.", "Limit Reached (Max 2)");
    return;
  }
  syncTimetableSubjectTextFromChecks();
}
function clearExamTimetableForm() {
  editingExamSlotIndex = -1;
  const daySel = document.getElementById("ttDaySelect");
  const dateInp = document.getElementById("ttDateInput");
  const startInp = document.getElementById("ttStartTimeInput");
  const endInp = document.getElementById("ttEndTimeInput");
  const venueInp = document.getElementById("ttVenueInput");
  const subInp = document.getElementById("ttSubjectInput");
  if (daySel) daySel.value = "";
  if (dateInp) dateInp.value = "";
  if (startInp) startInp.value = "";
  if (endInp) endInp.value = "";
  if (venueInp) venueInp.value = "";
  if (subInp) subInp.value = "";
  onTimetableDaySelected();
  syncExamTimetableHeader();
}
function addOrUpdateExamTimetableSlot() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can add or update Examination TimeTable slots.", "Permission Denied");
    return;
  }
  const dayVal = document.getElementById("ttDaySelect")?.value || "";
  if (!dayVal) {
    showSystemAlert("Please select a Day of Week first.", "Day Required");
    return;
  }
  const chosenSubs = getSelectedTimetableDaySubjects();
  if (chosenSubs.length === 0) {
    showSystemAlert("Please select at least 1 subject (maximum 2) for the selected day.", "Subject Required");
    return;
  }
  if (chosenSubs.length > 2) {
    showSystemAlert("Maximum 2 subjects are allowed per day/session.", "Limit Reached (Max 2)");
    return;
  }
  const rec = getActiveTimetableRecord(true);
  const examType = document.getElementById("ttExamTypeSelect")?.value || document.getElementById("examSelect")?.value || "TERMINAL EXAM";
  const formVal = document.getElementById("ttFormSelect")?.value || "I";
  const dateVal = (document.getElementById("ttDateInput")?.value || "").trim();
  const startVal = document.getElementById("ttStartTimeInput")?.value || "";
  const endVal = document.getElementById("ttEndTimeInput")?.value || "";
  const venueVal = (document.getElementById("ttVenueInput")?.value || "").trim() || "Main Hall";
  const combinedTime = combineStartEndTime(startVal, endVal) || "08:00 AM - 10:00 AM";
  const subjectsJoined = chosenSubs.join(", ");
  const slotObj = {
    day: dayVal.charAt(0) + dayVal.slice(1).toLowerCase(),
    date: dateVal,
    time: combinedTime,
    venue: venueVal,
    examType,
    formScope: formVal,
    subjectsText: subjectsJoined,
    formI: formVal === "I" || formVal === "ALL" ? subjectsJoined : "-",
    formII: formVal === "II" || formVal === "ALL" ? subjectsJoined : "-",
    formIII: formVal === "III" || formVal === "ALL" ? subjectsJoined : "-",
    formIV: formVal === "IV" || formVal === "ALL" ? subjectsJoined : "-"
  };
  if (editingExamSlotIndex >= 0 && rec.examScheduleRows[editingExamSlotIndex]) {
    rec.examScheduleRows[editingExamSlotIndex] = slotObj;
    editingExamSlotIndex = -1;
  } else {
    const existingIdx = rec.examScheduleRows.findIndex(
      (r) => String(r.day || "").toUpperCase() === dayVal.toUpperCase()
    );
    if (existingIdx >= 0) {
      rec.examScheduleRows[existingIdx] = slotObj;
    } else {
      rec.examScheduleRows.push(slotObj);
    }
  }
  rec.examType = examType;
  saveTimetableStore();
  renderTimetables();
  syncExamTimetableHeader();
  showSystemAlert(`Saved ${slotObj.day} (${subjectsJoined}) to Examination TimeTable.`, "Slot Saved");
}
function editExamTimetableRow(index) {
  if (getEffectiveRole() !== "academic") return;
  const rec = getActiveTimetableRecord(true);
  const row = rec.examScheduleRows[index];
  if (!row) return;
  editingExamSlotIndex = index;
  const daySel = document.getElementById("ttDaySelect");
  const dateInp = document.getElementById("ttDateInput");
  const venueInp = document.getElementById("ttVenueInput");
  const subInp = document.getElementById("ttSubjectInput");
  const typeSel = document.getElementById("ttExamTypeSelect");
  if (typeSel && row.examType) typeSel.value = row.examType;
  if (daySel) {
    daySel.value = String(row.day || "").toUpperCase();
    onTimetableDaySelected();
  }
  if (dateInp) dateInp.value = row.date || "";
  if (venueInp) venueInp.value = row.venue || "";
  if (subInp) {
    const rawSubs = row.subjectsText || [row.formI, row.formII, row.formIII, row.formIV].find((v) => v && v !== "-") || "";
    subInp.value = rawSubs;
  }
  syncExamTimetableHeader();
}
function enableEditExamTimetable() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can edit the Examination TimeTable.", "Permission Denied");
    return;
  }
  const rec = getActiveTimetableRecord(true);
  rec.isEditingExam = !rec.isEditingExam;
  saveTimetableStore();
  renderTimetables();
  showSystemAlert(rec.isEditingExam
    ? "Editing mode enabled. Click any row's Edit button or modify cells and click Save TimeTable."
    : "Editing mode closed.", "Edit Mode");
}
function saveExamTimetable() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can save the Examination TimeTable.", "Permission Denied");
    return;
  }
  const rec = getActiveTimetableRecord(true);
  const rows = document.querySelectorAll("#examTimetableBody tr");
  rows.forEach((tr, idx) => {
    if (!rec.examScheduleRows[idx]) return;
    if (rec.isEditingExam) {
      const dateVal = tr.querySelector(".tt-exam-date")?.value?.trim() ?? rec.examScheduleRows[idx].date;
      const timeVal = tr.querySelector(".tt-exam-time")?.value?.trim() ?? rec.examScheduleRows[idx].time;
      const typeVal = tr.querySelector(".tt-exam-type")?.value?.trim() ?? rec.examScheduleRows[idx].examType;
      const fIVal = tr.querySelector(".tt-exam-fi")?.value?.trim().toUpperCase() ?? rec.examScheduleRows[idx].formI;
      const fIIVal = tr.querySelector(".tt-exam-fii")?.value?.trim().toUpperCase() ?? rec.examScheduleRows[idx].formII;
      const fIIIVal = tr.querySelector(".tt-exam-fiii")?.value?.trim().toUpperCase() ?? rec.examScheduleRows[idx].formIII;
      const fIVVal = tr.querySelector(".tt-exam-fiv")?.value?.trim().toUpperCase() ?? rec.examScheduleRows[idx].formIV;
      rec.examScheduleRows[idx] = {
        ...rec.examScheduleRows[idx],
        date: dateVal,
        time: timeVal,
        examType: typeVal,
        formI: fIVal,
        formII: fIIVal,
        formIII: fIIIVal,
        formIV: fIVVal
      };
    }
  });
  rec.isEditingExam = false;
  saveTimetableStore();
  renderTimetables();
  showSystemAlert("Examination TimeTable saved!", "Saved");
}
function downloadExamTimetable() {
  downloadTimetableDocument("exam");
}
function getInvigilatorPool() {
  const names = new Set();
  (registeredInvigilators || []).forEach((name) => {
    if (name && String(name).trim()) names.add(String(name).trim().toUpperCase());
  });
  (staffUsers || []).forEach((u) => {
    if (u && u.fullName) names.add(String(u.fullName).trim().toUpperCase());
  });
  if (schoolSettings.headName) {
    names.add(String(schoolSettings.headName).trim().toUpperCase());
  }
  Object.values(schoolSettings.classTeachers || {}).forEach((ctName) => {
    if (ctName) names.add(String(ctName).trim().toUpperCase());
  });
  return Array.from(names);
}
function registerInvigilator() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can register invigilators.", "Permission Denied");
    return;
  }
  const inp = document.getElementById("invigilatorNameInput");
  const name = (inp?.value || "").trim().toUpperCase();
  if (!name) {
    showSystemAlert("Please enter teacher / invigilator full name.", "Name Required");
    return;
  }
  if (!registeredInvigilators.includes(name)) {
    registeredInvigilators.push(name);
    saveRegisteredInvigilators();
  }
  if (inp) inp.value = "";
  renderRegisteredInvigilatorsList();
  renderTimetables();
}
function removeRegisteredInvigilator(name) {
  if (getEffectiveRole() !== "academic") return;
  registeredInvigilators = registeredInvigilators.filter((n) => n !== name);
  saveRegisteredInvigilators();
  renderRegisteredInvigilatorsList();
  renderTimetables();
}
function renderRegisteredInvigilatorsList() {
  const box = document.getElementById("registeredInvigilatorsList");
  if (!box) return;
  const pool = getInvigilatorPool();
  if (pool.length === 0) {
    box.innerHTML = `<span class="muted">No invigilators registered yet.</span>`;
    return;
  }
  box.innerHTML = pool.map((teacher) => {
    const canRemove = registeredInvigilators.includes(teacher);
    return `
      <span class="approved-pill" style="display:inline-flex; align-items:center; gap:6px;">
        <span>${escapeHtml(teacher)}</span>
        ${canRemove ? `<button type="button" onclick="removeRegisteredInvigilator('${escapeJsSingleQuote(teacher)}')" style="background:none; border:none; color:#991b1b; font-weight:bold; cursor:pointer; padding:0;">&times;</button>` : ""}
      </span>
    `;
  }).join("");
}
function handleInvigExamTimetableUpload(event) {
  if (getEffectiveRole() !== "academic") return;
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const content = String(e.target.result || "").trim();
    const rec = getActiveTimetableRecord(true);
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(content);
        const rows = Array.isArray(parsed) ? parsed : (parsed.examScheduleRows || []);
        if (Array.isArray(rows) && rows.length > 0) {
          rec.examScheduleRows = rows.map((r, idx) => ({
            day: r.day || `Day ${idx + 1}`,
            date: r.date || "",
            time: r.time || "08:00 AM - 10:00 AM",
            examType: r.examType || rec.examType,
            formI: r.formI || r.subjectsText || "-",
            formII: r.formII || r.subjectsText || "-",
            formIII: r.formIII || r.subjectsText || "-",
            formIV: r.formIV || r.subjectsText || "-"
          }));
          saveTimetableStore();
          renderTimetables();
          showSystemAlert("Examination TimeTable loaded from JSON file.", "Uploaded");
          return;
        }
      }
      const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length > 1) {
        const parsedRows = lines.slice(1).map((line, idx) => {
          const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
          return {
            day: cols[0] || `Day ${idx + 1}`,
            date: cols[1] || "",
            time: cols[2] || "08:00 AM - 10:00 AM",
            examType: cols[3] || rec.examType,
            formI: cols[4] || "-",
            formII: cols[5] || "-",
            formIII: cols[6] || "-",
            formIV: cols[7] || "-"
          };
        });
        rec.examScheduleRows = parsedRows;
        saveTimetableStore();
        renderTimetables();
        showSystemAlert("Examination TimeTable loaded from CSV file.", "Uploaded");
        return;
      }
      showSystemAlert("Could not parse exam timetable rows from file.", "Upload Notice");
    } catch (err) {
      showSystemAlert("Failed to read exam timetable file: " + err.message, "Upload Error");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}
function createDefaultTimetableData(year, term, exam) {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const defaultDates = ["", "", "", "", ""];
  const examSlots = [
    { session: "Morning Session", time: "08:00 AM - 11:00 AM", forms: { I: "CIVICS", II: "HISTORY", III: "CIVICS", IV: "HISTORY" } },
    { session: "Afternoon Session", time: "12:00 PM - 02:30 PM", forms: { I: "HISTORY", II: "GEOGRAPHY", III: "GEOGRAPHY", IV: "GEOGRAPHY" } }
  ];
  const examScheduleRows = [];
  days.forEach((day, dIdx) => {
    examSlots.forEach((slot) => {
      const baseIndex = dIdx * 2 + (slot.session.startsWith("Morning") ? 0 : 1);
      const fI = getAvailableSubjectsForForm("I", year)[baseIndex % getAvailableSubjectsForForm("I", year).length] || slot.forms.I;
      const fII = getAvailableSubjectsForForm("II", year)[(baseIndex + 1) % getAvailableSubjectsForForm("II", year).length] || slot.forms.II;
      const fIII = getAvailableSubjectsForForm("III", year)[(baseIndex + 2) % getAvailableSubjectsForForm("III", year).length] || slot.forms.III;
      const fIV = getAvailableSubjectsForForm("IV", year)[(baseIndex + 3) % getAvailableSubjectsForForm("IV", year).length] || slot.forms.IV;
      examScheduleRows.push({
        day,
        date: defaultDates[dIdx] || "",
        time: slot.time,
        examType: exam,
        formI: fI,
        formII: fII,
        formIII: fIII,
        formIV: fIV
      });
    });
  });
  const invigilationRows = generateFairInvigilationRows(examScheduleRows, getInvigilatorPool(), 1);
  return {
    examType: exam,
    term,
    year,
    isEditingExam: false,
    isEditingInvigilation: false,
    examScheduleRows,
    invigilationRows
  };
}
function generateFairInvigilationRows(examRows, pool, slotsPerForm = 1) {
  const perForm = Math.max(1, Math.min(5, Number(slotsPerForm) || 1));
  if (!Array.isArray(pool) || pool.length === 0) {
    return examRows.map((row) => ({
      day: row.day,
      date: row.date || "",
      time: row.time,
      formI: "UNASSIGNED",
      formII: "UNASSIGNED",
      formIII: "UNASSIGNED",
      formIV: "UNASSIGNED"
    }));
  }
  const formKeys = ["formI", "formII", "formIII", "formIV"];
  const totalAssignments = examRows.length * formKeys.length * perForm;
  const baseQuota = Math.floor(totalAssignments / pool.length);
  let remainder = totalAssignments % pool.length;
  const maxAllowed = {};
  const counts = {};
  const lastShiftIndex = {};
  pool.forEach((teacher) => {
    maxAllowed[teacher] = baseQuota + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    counts[teacher] = 0;
    lastShiftIndex[teacher] = -999;
  });
  let globalShiftIdx = 0;
  return examRows.map((row) => {
    const usedInSameSlot = new Set();
    const invRow = {
      day: row.day,
      date: row.date || "",
      time: row.time,
      formI: "",
      formII: "",
      formIII: "",
      formIV: ""
    };
    formKeys.forEach((fKey) => {
      const assignedForForm = [];
      for (let s = 0; s < perForm; s++) {
        const candidates = pool.filter((t) => !usedInSameSlot.has(t) && counts[t] < maxAllowed[t]);
        const fallbackCandidates = candidates.length > 0
          ? candidates
          : pool.filter((t) => !usedInSameSlot.has(t));
        const poolToPickFrom = fallbackCandidates.length > 0 ? fallbackCandidates : [...pool];
        const scored = poolToPickFrom.map((teacher) => {
          const gap = globalShiftIdx - lastShiftIndex[teacher];
          const respectsGap = gap >= 2 ? 0 : 1;
          return {
            teacher,
            respectsGap,
            count: counts[teacher],
            gap
          };
        });
        scored.sort((a, b) => {
          if (a.respectsGap !== b.respectsGap) return a.respectsGap - b.respectsGap;
          if (a.count !== b.count) return a.count - b.count;
          return b.gap - a.gap;
        });
        const chosen = scored[0].teacher;
        assignedForForm.push(chosen);
        usedInSameSlot.add(chosen);
        counts[chosen] += 1;
        lastShiftIndex[chosen] = globalShiftIdx;
        globalShiftIdx += 1;
      }
      invRow[fKey] = assignedForForm.join(", ");
    });
    return invRow;
  });
}
function getActiveTimetableRecord(forceCreate = true) {
  const key = getContextKey();
  const [year, term, exam] = key.split("|");
  if (!timetableStore.byContext[key] && forceCreate) {
    timetableStore.byContext[key] = createDefaultTimetableData(year, term, exam);
    saveTimetableStore();
  }
  return timetableStore.byContext[key] || null;
}
function generateInvigilationTimeTable() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can generate the Invigilation Time Table.", "Permission Denied");
    return;
  }
  const rec = getActiveTimetableRecord(true);
  const pool = getInvigilatorPool();
  if (pool.length === 0) {
    showSystemAlert("Please register at least one teacher/invigilator first.", "No Teachers Registered");
    return;
  }
  const slotsPerSession = Number(document.getElementById("invigSlotsPerSessionInput")?.value || 1);
  rec.invigilationRows = generateFairInvigilationRows(rec.examScheduleRows, pool, slotsPerSession);
  isInvigEditingActive = false;
  saveTimetableStore();
  renderTimetables();
  showSystemAlert("Invigilation Time Table generated fairly (max +1 extra duty across teachers).", "Invigilation Generated");
}
function toggleEditInvigilationTimeTable() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can edit the Invigilation Time Table.", "Permission Denied");
    return;
  }
  isInvigEditingActive = !isInvigEditingActive;
  renderTimetables();
}
function saveInvigilationTimeTable() {
  if (getEffectiveRole() !== "academic") {
    showSystemAlert("Only Academic Master can save the Invigilation Time Table.", "Permission Denied");
    return;
  }
  const rec = getActiveTimetableRecord(true);
  const rows = document.querySelectorAll("#invigilationTimetableBody tr");
  rows.forEach((tr, idx) => {
    if (!rec.invigilationRows[idx]) return;
    if (isInvigEditingActive) {
      rec.invigilationRows[idx] = {
        ...rec.invigilationRows[idx],
        date: tr.querySelector(".tt-inv-date")?.value?.trim() ?? rec.invigilationRows[idx].date,
        time: tr.querySelector(".tt-inv-time")?.value?.trim() ?? rec.invigilationRows[idx].time,
        formI: tr.querySelector(".tt-inv-fi")?.value?.trim().toUpperCase() ?? rec.invigilationRows[idx].formI,
        formII: tr.querySelector(".tt-inv-fii")?.value?.trim().toUpperCase() ?? rec.invigilationRows[idx].formII,
        formIII: tr.querySelector(".tt-inv-fiii")?.value?.trim().toUpperCase() ?? rec.invigilationRows[idx].formIII,
        formIV: tr.querySelector(".tt-inv-fiv")?.value?.trim().toUpperCase() ?? rec.invigilationRows[idx].formIV
      };
    }
  });
  isInvigEditingActive = false;
  saveTimetableStore();
  renderTimetables();
  showSystemAlert("Invigilation Time Table saved!", "Saved");
}
function downloadInvigilationTimeTable() {
  downloadTimetableDocument("invigilation");
}
function downloadTimetableDocument(kind) {
  const rec = getActiveTimetableRecord(true);
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const exam = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  const logoSrc = schoolSettings.logoDataUrl || "logo.png";
  const isExam = kind === "exam";
  const docTitle = isExam ? "EXAMINATION TIMETABLE" : "INVIGILATION TIME TABLE";
  const rowsData = isExam ? rec.examScheduleRows : rec.invigilationRows;
  const tableRowsHtml = rowsData.map((r) => {
    if (isExam) {
      return `
        <tr>
          <td>${escapeHtml(r.day)}</td>
          <td>${escapeHtml(r.date || "-")}</td>
          <td>${escapeHtml(r.time)}</td>
          <td>${escapeHtml(r.examType || exam)}</td>
          <td><strong>${escapeHtml(r.formI)}</strong></td>
          <td><strong>${escapeHtml(r.formII)}</strong></td>
          <td><strong>${escapeHtml(r.formIII)}</strong></td>
          <td><strong>${escapeHtml(r.formIV)}</strong></td>
        </tr>
      `;
    }
    return `
      <tr>
        <td>${escapeHtml(r.day)}</td>
        <td>${escapeHtml(r.date || "-")}</td>
        <td>${escapeHtml(r.time)}</td>
        <td><strong>${escapeHtml(r.formI)}</strong></td>
        <td><strong>${escapeHtml(r.formII)}</strong></td>
        <td><strong>${escapeHtml(r.formIII)}</strong></td>
        <td><strong>${escapeHtml(r.formIV)}</strong></td>
      </tr>
    `;
  }).join("");
  const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${docTitle} - Tambarare Secondary School</title>
<style>
  body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
  .hdr { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #065f46; padding-bottom: 10px; margin-bottom: 14px; }
  .hdr img { width: 64px; height: 64px; object-fit: contain; }
  .hdr-center { text-align: center; flex: 1; }
  .hdr-center h2 { margin: 2px 0; font-size: 16px; color: #064e3b; }
  .hdr-center p { margin: 1px 0; font-size: 11px; font-weight: bold; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  th, td { border: 1px solid #334155; padding: 6px 8px; text-align: left; }
  th { background: #ecfdf5; color: #064e3b; }
</style>
</head>
<body>
  <div class="hdr">
    <img src="${escapeHtml(logoSrc)}" alt="Logo" />
    <div class="hdr-center">
      <p>PRIME MINISTER OFFICE TAMISEMI</p>
      <p>KILIMANJARO REGION, HAI DISTRICT COUNCIL</p>
      <h2>TAMBARARE SECONDARY SCHOOL</h2>
      <p>${docTitle} — ${escapeHtml(exam)} (${escapeHtml(term)}, ${escapeHtml(year)})</p>
    </div>
    <div style="width:64px;"></div>
  </div>
  <table>
    <thead>
      ${isExam
        ? `<tr><th>DAY</th><th>DATE</th><th>TIME</th><th>EXAM TYPE</th><th>FORM I</th><th>FORM II</th><th>FORM III</th><th>FORM IV</th></tr>`
        : `<tr><th>DAY</th><th>DATE</th><th>TIME</th><th>FORM I</th><th>FORM II</th><th>FORM III</th><th>FORM IV</th></tr>`}
    </thead>
    <tbody>${tableRowsHtml}</tbody>
  </table>
</body>
</html>`;
  const blob = new Blob([htmlDoc], { type: "application/msword;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `Tambarare_${isExam ? "Examination_TimeTable" : "Invigilation_Time_Table"}_${year}_${stamp}.doc`;
  link.click();
  URL.revokeObjectURL(url);
}
function renderWorkloadSummary(invigRows) {
  const table = document.getElementById("invigilationWorkloadSummaryTable");
  if (!table) return;
  const counts = {};
  (invigRows || []).forEach((r) => {
    ["formI", "formII", "formIII", "formIV"].forEach((k) => {
      String(r[k] || "")
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t && t !== "UNASSIGNED")
        .forEach((teacher) => {
          counts[teacher] = (counts[teacher] || 0) + 1;
        });
    });
  });
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    table.innerHTML = `<thead><tr><th>INVIGILATOR</th><th>TOTAL DUTIES</th></tr></thead><tbody><tr><td colspan="2">No invigilation assignments yet.</td></tr></tbody>`;
    return;
  }
  const minVal = Math.min(...entries.map((e) => e[1]));
  const maxVal = Math.max(...entries.map((e) => e[1]));
  table.innerHTML = `
    <thead>
      <tr>
        <th style="text-align:left;">INVIGILATOR</th>
        <th>TOTAL DUTIES</th>
        <th>BALANCE STATUS (Spread: ${maxVal - minVal})</th>
      </tr>
    </thead>
    <tbody>
      ${entries.map(([teacher, cnt]) => `
        <tr>
          <td class="nb-name-cell">${escapeHtml(teacher)}</td>
          <td><strong>${cnt}</strong></td>
          <td>${cnt - minVal <= 1 ? `<span class="approved-pill">Balanced</span>` : `<span class="pending-pill">Check</span>`}</td>
        </tr>
      `).join("")}
    </tbody>
  `;
}
function renderTimetables() {
  const section = document.getElementById("timetableSection");
  if (!section) return;
  const role = getEffectiveRole();
  const canManageTimetable = role === "academic";
  const rec = getActiveTimetableRecord(true);
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const exam = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  const logoSrc = schoolSettings.logoDataUrl || "logo.png";
  const ttLogo = document.getElementById("ttLogoLeft");
  const invigLogo = document.getElementById("invigLogoLeft");
  const invigSubHeading = document.getElementById("invigSubHeading");
  if (ttLogo) ttLogo.src = logoSrc;
  if (invigLogo) invigLogo.src = logoSrc;
  if (invigSubHeading) {
    invigSubHeading.textContent = `${rec.examType || exam} • ${term} (${year})`;
  }
  const typeSel = document.getElementById("ttExamTypeSelect");
  if (typeSel && !typeSel.dataset.initialized) {
    typeSel.value = rec.examType || exam;
    typeSel.dataset.initialized = "1";
  }
  syncExamTimetableHeader();
  renderRegisteredInvigilatorsList();
  const examTable = document.getElementById("examTimetableTable");
  if (examTable) {
    const rowsHtml = (rec.examScheduleRows || []).map((r, idx) => {
      if (canManageTimetable && rec.isEditingExam) {
        return `
          <tr>
            <td><strong>${escapeHtml(r.day)}</strong></td>
            <td><input type="text" class="tt-exam-date" value="${escapeHtml(r.date || "")}" placeholder="DD/MM/YYYY" style="width:90px; padding:4px;" /></td>
            <td><input type="text" class="tt-exam-time" value="${escapeHtml(r.time || "")}" style="width:135px; padding:4px;" /></td>
            <td><input type="text" class="tt-exam-type" value="${escapeHtml(r.examType || exam)}" style="width:110px; padding:4px;" /></td>
            <td><input type="text" class="tt-exam-fi" value="${escapeHtml(r.formI || "")}" style="width:90px; padding:4px;" /></td>
            <td><input type="text" class="tt-exam-fii" value="${escapeHtml(r.formII || "")}" style="width:90px; padding:4px;" /></td>
            <td><input type="text" class="tt-exam-fiii" value="${escapeHtml(r.formIII || "")}" style="width:90px; padding:4px;" /></td>
            <td><input type="text" class="tt-exam-fiv" value="${escapeHtml(r.formIV || "")}" style="width:90px; padding:4px;" /></td>
            <td><button type="button" class="btn-sm btn-copy" onclick="editExamTimetableRow(${idx})">Edit</button></td>
          </tr>
        `;
      }
      return `
        <tr>
          <td><strong>${escapeHtml(r.day)}</strong></td>
          <td>${escapeHtml(r.date || "-")}</td>
          <td>${escapeHtml(r.time || "-")}</td>
          <td><strong>${escapeHtml(r.examType || exam)}</strong></td>
          <td><strong>${escapeHtml(r.formI || "-")}</strong></td>
          <td><strong>${escapeHtml(r.formII || "-")}</strong></td>
          <td><strong>${escapeHtml(r.formIII || "-")}</strong></td>
          <td><strong>${escapeHtml(r.formIV || "-")}</strong></td>
          <td class="no-print"><button type="button" class="btn-sm btn-copy" onclick="editExamTimetableRow(${idx})">Edit</button></td>
        </tr>
      `;
    }).join("");
    examTable.innerHTML = `
      <thead>
        <tr>
          <th>DAY</th>
          <th>DATE</th>
          <th>TIME (AM/PM)</th>
          <th>EXAM TYPE</th>
          <th>FORM I</th>
          <th>FORM II</th>
          <th>FORM III</th>
          <th>FORM IV</th>
          <th class="no-print">ACTION</th>
        </tr>
      </thead>
      <tbody id="examTimetableBody">${rowsHtml}</tbody>
    `;
  }
  const invigTable = document.getElementById("invigilationTimetableTable");
  if (invigTable) {
    const invRowsHtml = (rec.invigilationRows || []).map((r) => {
      if (canManageTimetable && isInvigEditingActive) {
        return `
          <tr>
            <td><strong>${escapeHtml(r.day)}</strong></td>
            <td><input type="text" class="tt-inv-date" value="${escapeHtml(r.date || "")}" placeholder="DD/MM/YYYY" style="width:90px; padding:4px;" /></td>
            <td><input type="text" class="tt-inv-time" value="${escapeHtml(r.time || "")}" style="width:135px; padding:4px;" /></td>
            <td><input type="text" class="tt-inv-fi" value="${escapeHtml(r.formI || "")}" style="width:115px; padding:4px;" /></td>
            <td><input type="text" class="tt-inv-fii" value="${escapeHtml(r.formII || "")}" style="width:115px; padding:4px;" /></td>
            <td><input type="text" class="tt-inv-fiii" value="${escapeHtml(r.formIII || "")}" style="width:115px; padding:4px;" /></td>
            <td><input type="text" class="tt-inv-fiv" value="${escapeHtml(r.formIV || "")}" style="width:115px; padding:4px;" /></td>
          </tr>
        `;
      }
      return `
        <tr>
          <td><strong>${escapeHtml(r.day)}</strong></td>
          <td>${escapeHtml(r.date || "-")}</td>
          <td>${escapeHtml(r.time || "-")}</td>
          <td><strong>${escapeHtml(r.formI || "-")}</strong></td>
          <td><strong>${escapeHtml(r.formII || "-")}</strong></td>
          <td><strong>${escapeHtml(r.formIII || "-")}</strong></td>
          <td><strong>${escapeHtml(r.formIV || "-")}</strong></td>
        </tr>
      `;
    }).join("");
    invigTable.innerHTML = `
      <thead>
        <tr>
          <th>DAY</th>
          <th>DATE</th>
          <th>TIME (AM/PM)</th>
          <th>FORM I</th>
          <th>FORM II</th>
          <th>FORM III</th>
          <th>FORM IV</th>
        </tr>
      </thead>
      <tbody id="invigilationTimetableBody">${invRowsHtml}</tbody>
    `;
  }
  renderWorkloadSummary(rec.invigilationRows);
}
/* =========================================================================
   SMS & PARENT TRACKING
   ========================================================================= */
function recordSmsDispatch(student, msgType, messageText) {
  const key = getContextKey();
  const existingIdx = smsTrackingLogs.findIndex(
    (item) => String(item.studentId) === String(student.id) &&
      item.msgType === msgType &&
      item.contextKey === key
  );
  const nowStr = new Date().toLocaleString();
  const entry = {
    id: existingIdx >= 0 ? smsTrackingLogs[existingIdx].id : `${student.id}_${msgType}_${key}`,
    studentId: student.id,
    studentName: student.name,
    form: student.form,
    phone: student.phone || "-",
    msgType,
    contextKey: key,
    sentAt: nowStr,
    opened: existingIdx >= 0 ? smsTrackingLogs[existingIdx].opened : false,
    openedAt: existingIdx >= 0 ? smsTrackingLogs[existingIdx].openedAt : "",
    messageText
  };
  if (existingIdx >= 0) {
    smsTrackingLogs[existingIdx] = entry;
  } else {
    smsTrackingLogs.unshift(entry);
  }
  saveSmsTracking();
}
function recordSmsDispatchById(studentId, msgType, messageText) {
  const student = studentsData.find((s) => String(s.id) === String(studentId));
  if (!student) return;
  recordSmsDispatch(student, msgType, messageText);
  renderSmsReadReportTable();
}
function toggleSmsOpenedStatus(logId) {
  const idx = smsTrackingLogs.findIndex((item) => String(item.id) === String(logId));
  if (idx === -1) return;
  const nextOpened = !smsTrackingLogs[idx].opened;
  smsTrackingLogs[idx].opened = nextOpened;
  smsTrackingLogs[idx].openedAt = nextOpened ? new Date().toLocaleString() : "";
  saveSmsTracking();
  renderSmsReadReportTable();
}
function buildResultSms(student, rank, totalInForm) {
  const year = document.getElementById("yearSelect").value;
  const term = document.getElementById("termSelect").value;
  const exam = document.getElementById("examSelect").value;
  const key = getContextKey();
  const marks = getApprovedMarksForStudent(student, key);
  const summary = computeStudentSummary(student, key);
  const stuSubs = getStudentSubjects(student, student.form, year);
  const subParts = stuSubs
    .filter((sub) => marks[sub] !== null && marks[sub] !== undefined && marks[sub] !== "")
    .map((sub) => `${sub}:${marks[sub]}(${getGradeInfo(marks[sub]).grade})`);
  if (subParts.length === 0) {
    return `SHULE YA SEKONDARI TAMBARARE: Mzazi/Mlezi wa ${student.name} (Kidato cha ${student.form}), matokeo ya ${exam} (${term}, ${year}) bado hayajaingizwa au kuidhinishwa.`;
  }
  return `SHULE YA SEKONDARI TAMBARARE: Matokeo ya ${student.name} (Kidato cha ${student.form}) - ${exam} ${term} ${year}: ${subParts.join(", ")}. Wastani: ${summary.avg.toFixed(1)}%, Divisheni: ${summary.division} (Pointi ${summary.pointsSum}), Nafasi: ${rank} kati ya ${totalInForm}.`;
}
function copyText(text) {
  navigator.clipboard.writeText(text).then(() => {
    showSystemAlert("Message copied to clipboard!", "Copied");
  });
}
function populateSmsStudentDropdown(filtered) {
  const stuSel = document.getElementById("smsStudentSelect");
  if (!stuSel) return;
  const prev = stuSel.value;
  if (filtered.length === 0) {
    stuSel.innerHTML = `<option value="">-- No Student --</option>`;
  } else {
    stuSel.innerHTML = filtered.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
    if (prev && filtered.some((s) => String(s.id) === String(prev))) {
      stuSel.value = prev;
    }
  }
}
function renderPreparedSms() {
  const formSel = document.getElementById("smsFormSelect");
  const stuSel = document.getElementById("smsStudentSelect");
  const box = document.getElementById("preparedSmsBox");
  const link = document.getElementById("smsDirectLink");
  if (!formSel || !stuSel || !box) return;
  const selectedForm = formSel.value;
  const key = getContextKey();
  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === selectedForm));
  const ranked = [...filtered].sort(
    (a, b) => computeStudentSummary(b, key).avg - computeStudentSummary(a, key).avg
  );
  const stu = filtered.find((s) => String(s.id) === String(stuSel.value)) || filtered[0];
  if (!stu) {
    box.value = "";
    if (link) link.href = "#";
    return;
  }
  const rank = ranked.findIndex((s) => s.id === stu.id) + 1;
  const smsText = buildResultSms(stu, rank, filtered.length);
  box.value = smsText;
  const cleanPhone = (stu.phone || "").replace(/\s+/g, "");
  if (link) {
    link.href = cleanPhone && cleanPhone !== "-"
      ? `sms:${cleanPhone}?body=${encodeURIComponent(smsText)}`
      : "#";
    link.onclick = () => {
      recordSmsDispatch(stu, "RESULT", smsText);
      renderSmsReadReportTable();
    };
  }
}
function sendAllResultsToParents() {
  const selectedForm = document.getElementById("smsFormSelect")?.value || "I";
  const key = getContextKey();
  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === selectedForm));
  if (filtered.length === 0) {
    showSystemAlert(`No students found in Form ${selectedForm}.`, "No Students");
    return;
  }
  const ranked = [...filtered].sort(
    (a, b) => computeStudentSummary(b, key).avg - computeStudentSummary(a, key).avg
  );
  let sentCount = 0;
  const batchLinks = [];
  filtered.forEach((stu) => {
    const rank = ranked.findIndex((s) => s.id === stu.id) + 1;
    const smsText = buildResultSms(stu, rank, filtered.length);
    recordSmsDispatch(stu, "RESULT", smsText);
    sentCount += 1;
    const cleanPhone = (stu.phone || "").replace(/\s+/g, "");
    if (cleanPhone && cleanPhone !== "-") {
      batchLinks.push(`${stu.name} (${cleanPhone}): sms:${cleanPhone}?body=${encodeURIComponent(smsText)}`);
    }
  });
  renderSmsReadReportTable();
  if (batchLinks.length > 0) {
    const firstHref = batchLinks[0].split(": ")[1];
    showSystemModal({
      title: "Results Dispatched",
      message: `Results recorded for ${sentCount} parents in Form ${selectedForm}. Open SMS app for the first parent (${batchLinks[0].split(":")[0]})?`,
      confirmText: "Open SMS App",
      cancelText: "Close",
      onConfirm: () => {
        window.location.href = firstHref;
      }
    });
  } else {
    showSystemAlert(`Results recorded for ${sentCount} parents in Form ${selectedForm}.`, "Results Dispatched");
  }
}
function copyPreparedSms() {
  const box = document.getElementById("preparedSmsBox");
  if (!box || !box.value.trim()) return;
  copyText(box.value.trim());
}
function buildComposedMeetingText() {
  const d = (document.getElementById("meetingDateInput")?.value || "").trim();
  const t = (document.getElementById("meetingTimeInput")?.value || "").trim();
  const v = (document.getElementById("meetingVenueInput")?.value || "").trim();
  const a = (document.getElementById("meetingAgendaInput")?.value || "").trim();
  if (!d && !t && !v && !a) return "";
  return `SHULE YA SEKONDARI TAMBARARE: Mwaliko wa Mkutano wa Wazazi. Tarehe: ${d || "-"}, Muda: ${t || "-"}, Mahali: ${v || "-"}, Ajenda: ${a || "-"}. Tafadhali fika bila kukosa.`;
}
function saveMeetingNotice() {
  const d = document.getElementById("meetingDateInput")?.value.trim() || "";
  const t = document.getElementById("meetingTimeInput")?.value.trim() || "";
  const v = document.getElementById("meetingVenueInput")?.value.trim() || "";
  const a = document.getElementById("meetingAgendaInput")?.value.trim() || "";
  const box = document.getElementById("meetingSmsBox");
  const composed = buildComposedMeetingText();
  const msg = box && box.value.trim() ? box.value.trim() : composed;
  if (box && composed) box.value = composed;
  meetingNoticeData = { date: d, time: t, venue: v, agenda: a, message: msg };
  saveMeetingStorage();
  renderSmsPanel();
  showSystemAlert("Meeting notice saved!", "Saved");
}
function copyMeetingSms() {
  const box = document.getElementById("meetingSmsBox");
  const txt = (box?.value || "").trim() || buildComposedMeetingText();
  if (!txt) return;
  copyText(txt);
}
function sendMeetingNoticeToAllParents() {
  const d = document.getElementById("meetingDateInput")?.value.trim() || "";
  const t = document.getElementById("meetingTimeInput")?.value.trim() || "";
  const v = document.getElementById("meetingVenueInput")?.value.trim() || "";
  const a = document.getElementById("meetingAgendaInput")?.value.trim() || "";
  const box = document.getElementById("meetingSmsBox");
  const composed = buildComposedMeetingText();
  const meetingMsg = (box?.value || "").trim() || composed || meetingNoticeData.message || "";
  if (box && composed) box.value = composed;
  meetingNoticeData = { date: d, time: t, venue: v, agenda: a, message: meetingMsg };
  saveMeetingStorage();
  const selectedForm = document.getElementById("smsFormSelect")?.value || "I";
  if (!meetingMsg) {
    showSystemAlert("Please enter meeting details first.", "Missing Details");
    return;
  }
  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === selectedForm));
  if (filtered.length === 0) {
    showSystemAlert(`No students found in Form ${selectedForm}.`, "No Students");
    return;
  }
  filtered.forEach((stu) => {
    recordSmsDispatch(stu, "MEETING", meetingMsg);
  });
  renderSmsPanel();
  showSystemAlert(`Meeting notice recorded for ${filtered.length} parents in Form ${selectedForm}.`, "Meeting Notice Sent");
}
function renderSmsReadReportTable() {
  const table = document.getElementById("smsReadReportTable");
  if (!table) return;
  const selectedForm = document.getElementById("smsFormSelect")?.value || "I";
  const key = getContextKey();
  const rows = smsTrackingLogs.filter(
    (item) => item.form === selectedForm && item.contextKey === key
  );
  if (rows.length === 0) {
    table.innerHTML = `
      <thead>
        <tr>
          <th>Student Name</th>
          <th>Parent Phone</th>
          <th>Message Type</th>
          <th>Sent Time</th>
          <th>Message Status (Opened / Read)</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        <tr><td colspan="6">No sent result or meeting messages recorded yet for Form ${selectedForm}.</td></tr>
      </tbody>
    `;
    return;
  }
  table.innerHTML = `
    <thead>
      <tr>
        <th style="text-align:left;">Student Name</th>
        <th>Parent Phone</th>
        <th>Message Type</th>
        <th>Sent Time</th>
        <th>Message Status (Opened / Read)</th>
        <th>Action</th>
      </tr>
    </thead>
    <tbody>
      ${rows.map((item) => {
        const statusBadge = item.opened
          ? `<span class="approved-pill">OPENED / READ (${escapeHtml(item.openedAt || "Confirmed")})</span>`
          : `<span class="pending-pill">NOT OPENED YET</span>`;
        const btnLabel = item.opened ? "Mark Unopened" : "Mark Opened/Read";
        return `
          <tr>
            <td class="name-col">${escapeHtml(item.studentName)}</td>
            <td>${escapeHtml(item.phone)}</td>
            <td><strong>${item.msgType === "MEETING" ? "Kikao cha Wazazi" : "Matokeo"}</strong></td>
            <td>${escapeHtml(item.sentAt)}</td>
            <td>${statusBadge}</td>
            <td>
              <button type="button" class="btn-sm btn-copy" onclick="toggleSmsOpenedStatus('${item.id}')">${btnLabel}</button>
            </td>
          </tr>
        `;
      }).join("")}
    </tbody>
  `;
}
function renderSmsPanel() {
  const formSel = document.getElementById("smsFormSelect");
  const table = document.getElementById("smsTable");
  if (!formSel || !table) return;
  const dInp = document.getElementById("meetingDateInput");
  const tInp = document.getElementById("meetingTimeInput");
  const vInp = document.getElementById("meetingVenueInput");
  const aInp = document.getElementById("meetingAgendaInput");
  const mBox = document.getElementById("meetingSmsBox");
  if (dInp && !dInp.value && meetingNoticeData.date) dInp.value = meetingNoticeData.date;
  if (tInp && !tInp.value && meetingNoticeData.time) tInp.value = meetingNoticeData.time;
  if (vInp && !vInp.value && meetingNoticeData.venue) vInp.value = meetingNoticeData.venue;
  if (aInp && !aInp.value && meetingNoticeData.agenda) aInp.value = meetingNoticeData.agenda;
  if (mBox && !mBox.value && meetingNoticeData.message) mBox.value = meetingNoticeData.message;
  const selectedForm = formSel.value;
  const key = getContextKey();
  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === selectedForm));
  populateSmsStudentDropdown(filtered);
  renderPreparedSms();
  const ranked = [...filtered].sort(
    (a, b) => computeStudentSummary(b, key).avg - computeStudentSummary(a, key).avg
  );
  const meetingMsg = ((mBox?.value || "").trim()) || meetingNoticeData.message || "";
  let html = `
    <thead>
      <tr>
        <th>Student Name</th>
        <th>Parent Phone</th>
        <th>Prepared Result SMS</th>
        <th>Send / Copy</th>
      </tr>
    </thead>
    <tbody>
  `;
  if (filtered.length === 0) {
    html += `<tr><td colspan="4">No students registered in Form ${selectedForm} yet.</td></tr>`;
  } else {
    filtered.forEach((student) => {
      const rank = ranked.findIndex((s) => s.id === student.id) + 1;
      const smsText = buildResultSms(student, rank, filtered.length);
      const cleanPhone = (student.phone || "").replace(/\s+/g, "");
      const smsHref = cleanPhone && cleanPhone !== "-"
        ? `sms:${cleanPhone}?body=${encodeURIComponent(smsText)}`
        : "#";
      const meetingHref = cleanPhone && cleanPhone !== "-" && meetingMsg
        ? `sms:${cleanPhone}?body=${encodeURIComponent(meetingMsg)}`
        : "#";
      const safeSmsJs = escapeJsSingleQuote(smsText);
      const safeMeetingJs = escapeJsSingleQuote(meetingMsg);
      html += `
        <tr>
          <td class="name-col">${escapeHtml(student.name)}</td>
          <td>${escapeHtml(student.phone)}</td>
          <td class="sms-preview">${escapeHtml(smsText)}</td>
          <td>
            <div class="sms-actions">
              <a class="btn-sm btn-sms" href="${escapeHtml(smsHref)}" onclick="recordSmsDispatchById(${student.id}, 'RESULT', '${safeSmsJs}')">Send Result</a>
              <button type="button" class="btn-sm btn-copy" onclick="copyText('${safeSmsJs}')">Copy SMS</button>
              ${meetingMsg ? `<a class="btn-sm btn-meeting" href="${escapeHtml(meetingHref)}" onclick="recordSmsDispatchById(${student.id}, 'MEETING', '${safeMeetingJs}')">Send Meeting</a>` : ""}
            </div>
          </td>
        </tr>
      `;
    });
  }
  html += `</tbody>`;
  table.innerHTML = html;
  renderSmsReadReportTable();
}
function refreshState() {
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const exam = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  const role = getEffectiveRole();
  const banner = document.getElementById("contextBanner");
  if (banner) {
    const classTag = (role === "class_teacher" && currentUser?.assignedClass)
      ? ` (Form ${currentUser.assignedClass})`
      : "";
    const userTag = currentUser ? `<strong>User:</strong> ${escapeHtml(currentUser.fullName)}${escapeHtml(classTag)} • ` : "";
    banner.innerHTML = `${userTag}<strong>Active Session:</strong> ${escapeHtml(term)} (${escapeHtml(year)}) • <strong>Exam:</strong> ${escapeHtml(exam)} • <strong>Role:</strong> ${escapeHtml(ROLE_LABELS[role])}`;
  }
  const backupWrap = document.getElementById("backupControlsWrap");
  if (backupWrap) {
    backupWrap.classList.toggle("hidden", !canAccessBackupControls());
  }
  updateNewsBadgeCount();
  renderNewsSection();
  renderFormulaConfigUI();
  renderRegistrationSubjects();
  renderMarksTable();
  populateReportStudents();
  renderAnalysis();
  renderTimetables();
  renderSmsPanel();
}
document.addEventListener("DOMContentLoaded", () => {
  loadAllData();
  bindAuthEvents();
  populateYears();
  applyLogoAndSettings();
  setupSignatureCanvas("headSigCanvas");
  setupSignatureCanvas("classSigCanvas");
  if (currentUser) {
    activateSession(currentUser);
  } else {
    clearAuthInputsForSecurity();
    document.getElementById("authGate").classList.remove("hidden");
    document.getElementById("appShell").classList.add("hidden");
    switchAuthMode("login");
  }
  hydrateTasStateFromSupabase();
});
function saveFullBackup() {
  if (!canAccessBackupControls()) {
    showSystemAlert("Only Head of School and Academic Master can save full backups.", "Access Restricted");
    return;
  }
  try {
    const backupData = {
      exportedAt: new Date().toISOString(),
      system: "tambarare-academic-system",
      storage: {}
    };
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      backupData.storage[key] = localStorage.getItem(key);
    }
    const jsonString = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `tambarare-full-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    const statusEl = document.getElementById("backupStatusText");
    if (statusEl) {
      statusEl.textContent = `Backup saved (${stamp})`;
    }
  } catch (err) {
    console.error("Backup error:", err);
    showSystemAlert("Failed to save backup: " + err.message, "Backup Error");
  }
}
function triggerRestoreBackup() {
  if (!canAccessBackupControls()) {
    showSystemAlert("Only Head of School and Academic Master can restore backups.", "Access Restricted");
    return;
  }
  const inputEl = document.getElementById("restoreBackupInput");
  if (inputEl) {
    inputEl.value = "";
    inputEl.click();
  }
}
function commitStorageBackupRestore(parsed, keys, exportedDate) {
  const previousBackup = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    previousBackup[k] = localStorage.getItem(k);
  }
  try {
    localStorage.clear();
    keys.forEach((key) => {
      const val = parsed.storage[key];
      if (val !== null && val !== undefined) {
        localStorage.setItem(key, String(val));
      }
    });
  } catch (writeErr) {
    localStorage.clear();
    Object.keys(previousBackup).forEach((k) => {
      if (previousBackup[k] !== null && previousBackup[k] !== undefined) {
        localStorage.setItem(k, previousBackup[k]);
      }
    });
    throw writeErr;
  }
  const statusEl = document.getElementById("backupStatusText");
  if (statusEl) {
    statusEl.textContent = `Restored (${exportedDate})`;
  }
  scheduleTasCloudSync();
  showSystemModal({
    title: "Restore Complete",
    message: "Backup has been restored successfully. The page will now reload.",
    confirmText: "Reload Now",
    showCancel: false,
    onConfirm: () => window.location.reload()
  });
}
function restoreFullBackup(event) {
  if (!canAccessBackupControls()) {
    showSystemAlert("Only Head of School and Academic Master can restore backups.", "Access Restricted");
    if (event?.target) event.target.value = "";
    return;
  }
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".json")) {
    showSystemAlert("Please select a valid .json backup file only.", "Invalid File Format");
    return;
  }
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (
        !parsed ||
        typeof parsed !== "object" ||
        parsed.system !== "tambarare-academic-system" ||
        !parsed.storage ||
        typeof parsed.storage !== "object"
      ) {
        showSystemAlert("This file is not recognized as a valid Tambarare system backup.", "Invalid Backup");
        return;
      }
      const keys = Object.keys(parsed.storage);
      if (keys.length === 0) {
        showSystemAlert("This backup file contains no data to restore.", "Empty Backup");
        return;
      }
      const exportedDate = parsed.exportedAt
        ? new Date(parsed.exportedAt).toLocaleString()
        : "Date not specified";
      showSystemModal({
        title: "Confirm System Restore",
        message:
          `Backup Details:\n` +
          `- Exported Date: ${exportedDate}\n` +
          `- Data Items: ${keys.length}\n\n` +
          `Are you sure you want to restore this backup? Current browser data will be replaced.`,
        confirmText: "Yes, Restore",
        cancelText: "Cancel",
        onConfirm: () => commitStorageBackupRestore(parsed, keys, exportedDate)
      });
    } catch (err) {
      console.error("Restore error:", err);
      showSystemAlert("Failed to restore backup: " + err.message, "Restore Error");
    }
  };
  reader.readAsText(file);
}
// 1. Sajili Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => console.log('Service Worker imesajiliwa kikamilifu.'))
      .catch((err) => console.error('Hitilafu ya Service Worker:', err));
  });
}
// 2. Dhibiti kitufe cha Install App (Android / Windows / Mac)
let deferredPrompt;
const btnInstallApp = document.getElementById('btnInstallApp');
const iosInstallHint = document.getElementById('iosInstallHint');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (btnInstallApp) {
    btnInstallApp.style.display = 'inline-block';
  }
});
if (btnInstallApp) {
  btnInstallApp.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      btnInstallApp.style.display = 'none';
    }
    deferredPrompt = null;
  });
}
window.addEventListener('appinstalled', () => {
  if (btnInstallApp) btnInstallApp.style.display = 'none';
  deferredPrompt = null;
});
// 3. Onyesha maelekezo kwa watumiaji wa iPhone/iPad
const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
const isInStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
if (isIos && !isInStandalone && iosInstallHint) {
  iosInstallHint.style.display = 'block';
}
