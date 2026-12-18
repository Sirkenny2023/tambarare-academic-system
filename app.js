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

const SINGLETON_ROLES = ["headmaster", "academic", "accountant", "class_teacher"];
const BASE_SUBJECTS_15 = [
  "HTM",
  "KISWAHILI",
  "HISTORY",
  "GEOGRAPHY",
  "ENGLISH",
  "B/MATHEMATICS",
  "MATHEMATICS",
  "BIOLOGY",
  "B-STUDIES",
  "CIVICS",
  "EDK",
  "SPORTS AND GAMES",
  "COMPUTER SCIENCE",
  "PHYSICS",
  "CHEMISTRY"
];
const MONTHS_LIST = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
  "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
];
const WEEKLY_TESTS_LIST = Array.from({ length: 20 }, (_, i) => `WEEKLY TEST ${i + 1}`);

function buildTasCloudSnapshot() {
  return {
    students: Array.isArray(studentsData) ? studentsData : [],
    workflow: workflowState && typeof workflowState === "object" ? workflowState : {},
    users: Array.isArray(staffUsers) ? staffUsers : [],
    hosRegisteredTeachers: Array.isArray(hosRegisteredTeachers) ? hosRegisteredTeachers : [],
    customSubjects: Array.isArray(customSubjects) ? customSubjects : [],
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
  if (tasCloudSyncTimer) clearTimeout(tasCloudSyncTimer);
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
  if (!hasAnyArrayOrObj && (localHasStudents || localHasUsers)) return false;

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
    if (Array.isArray(cloudData.hosRegisteredTeachers)) {
      hosRegisteredTeachers = cloudData.hosRegisteredTeachers;
      localStorage.setItem(HOS_TEACHERS_KEY, JSON.stringify(hosRegisteredTeachers));
    }
    if (Array.isArray(cloudData.customSubjects)) {
      customSubjects = cloudData.customSubjects;
      localStorage.setItem(CUSTOM_SUBJECTS_KEY, JSON.stringify(customSubjects));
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
      timetableStore = { byContext: cloudData.timetableStore.byContext || {} };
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
        if (currentUser) refreshState();
      }
    } else {
      const localHasAny =
        (Array.isArray(studentsData) && studentsData.length > 0) ||
        (Array.isArray(staffUsers) && staffUsers.length > 0);
      if (localHasAny) await pushTasStateToSupabaseNow();
    }
  } catch (err) {
    console.warn("TAS Supabase load error:", err?.message || err);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    hydrateTasStateFromSupabase().then(() => pushTasStateToSupabaseNow());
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
const HOS_TEACHERS_KEY = "tambarare_hos_teachers_v1";
const CUSTOM_SUBJECTS_KEY = "tambarare_custom_subjects_v1";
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
  "CHEMISTRY", "PHYSICS", "BIOLOGY", "MATHEMATICS", "B/MATHEMATICS", "B-STUDIES"
];
const FORM_I_EXTRA_SUBJECTS = ["EDK", "SPORTS AND GAMES", "COMPUTER SCIENCE"];
const FORM_IV_2027_SUBJECTS = [
  "HISTORY", "GEOGRAPHY", "KISWAHILI", "ENGLISH",
  "CHEMISTRY", "PHYSICS", "BIOLOGY", "B/MATHEMATICS"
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
  "B/MATHEMATICS": "041",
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
  headmaster: "Head of School — Reviews results sent by Academic Master, approves them, publishes school news/photos or noticeboard results PDF documents to NEWS, registers teachers, and manages/deletes staff accounts.",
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
let hosRegisteredTeachers = [];
let customSubjects = [];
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

let masterSheetMode = "register";
let masterOpenAction = "edit_info";
let subjectAnalysisVisible = false;

let timetableStore = { byContext: {} };
let meetingNoticeData = { date: "", time: "", venue: "", agenda: "", message: "" };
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
      "position:fixed", "inset:0", "background:rgba(15, 23, 42, 0.58)",
      "display:flex", "align-items:center", "justify-content:center",
      "z-index:99999", "padding:16px"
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
  if (confirmBtn) confirmBtn.onclick = () => { closeModal(); if (typeof onConfirm === "function") onConfirm(); };
  if (cancelBtn) cancelBtn.onclick = () => { closeModal(); if (typeof onCancel === "function") onCancel(); };
  if (closeX) closeX.onclick = () => { closeModal(); if (typeof onCancel === "function") onCancel(); };
}

function showSystemAlert(message, title = "System Notice") {
  showSystemModal({ title, message, confirmText: "OK", showCancel: false });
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
    return { valid: false, message: "Nenosiri lazima liwe na angalau herufi au tarakimu 6 (minimum 6 characters)." };
  }
  const cleanPass = password.trim().toLowerCase();
  const cleanName = fullName.trim().toLowerCase();
  if (cleanName && (cleanPass === cleanName || cleanPass.replace(/\s+/g, "") === cleanName.replace(/\s+/g, ""))) {
    return { valid: false, message: "Nenosiri haliruhusiwi kufanana na jina lako la mtumiaji." };
  }
  const nameParts = cleanName.split(/\s+/).filter((p) => p.length >= 3);
  if (nameParts.some((part) => cleanPass === part)) {
    return { valid: false, message: "Nenosiri haliruhusiwi kuwa jina lako pekee. Ongeza namba au herufi nyingine." };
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
  const merged = [...BASE_SUBJECTS_15];
  SUBJECTS.forEach((s) => { if (!merged.includes(s)) merged.push(s); });
  FORM_I_EXTRA_SUBJECTS.forEach((s) => { if (!merged.includes(s)) merged.push(s); });
  (customSubjects || []).forEach((item) => {
    const name = String(item?.name || "").trim().toUpperCase();
    if (name && !merged.includes(name)) merged.push(name);
  });
  return merged;
}

function getAvailableSubjectsForForm(form = null, year = null) {
  const activeForm = form || document.getElementById("marksFormSelect")?.value || "I";
  const activeYear = String(year || document.getElementById("yearSelect")?.value || DEFAULT_YEAR);
  const extras = (customSubjects || []).map((c) => String(c.name || "").trim().toUpperCase()).filter(Boolean);
  let baseList;
  if (activeForm === "IV" && activeYear === "2027") {
    baseList = [...FORM_IV_2027_SUBJECTS];
  } else if (activeForm === "I") {
    baseList = [...BASE_SUBJECTS_15.filter((s) => s !== "CIVICS")];
  } else {
    baseList = BASE_SUBJECTS_15.filter((s) => s !== "EDK" && s !== "SPORTS AND GAMES" && s !== "COMPUTER SCIENCE");
  }
  extras.forEach((ex) => { if (!baseList.includes(ex)) baseList.push(ex); });
  return baseList;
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
  const upper = String(subName || "").trim().toUpperCase();
  if (SUBJECT_CODES[upper]) return SUBJECT_CODES[upper];
  const found = (customSubjects || []).find((c) => String(c.name || "").toUpperCase() === upper);
  if (found && found.code) return String(found.code).toUpperCase();
  return String(idx + 1).padStart(3, "0");
}

function getInitials(fullName) {
  if (!fullName) return "";
  return fullName.trim().split(/\s+/).filter(Boolean).map((p) => p[0].toUpperCase()).join(".");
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
  const safeParse = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  };
  studentsData = safeParse(STORAGE_KEY, []);
  workflowState = safeParse(WORKFLOW_KEY, {});
  staffUsers = safeParse(USERS_KEY, []);
  hosRegisteredTeachers = safeParse(HOS_TEACHERS_KEY, []);
  customSubjects = safeParse(CUSTOM_SUBJECTS_KEY, []);
  newsPosts = safeParse(NEWS_KEY, []);
  newsReadMap = safeParse(NEWS_READ_KEY, {});
  smsTrackingLogs = safeParse(SMS_TRACK_KEY, []);
  registeredInvigilators = safeParse(INVIGILATORS_KEY, []);

  const parsedSession = safeParse(SESSION_KEY, null);
  if (parsedSession && parsedSession.lastActivityAt && (Date.now() - parsedSession.lastActivityAt > IDLE_TIMEOUT_MS)) {
    localStorage.removeItem(SESSION_KEY);
    currentUser = null;
  } else {
    currentUser = parsedSession;
  }

  const parsedTt = safeParse(TIMETABLE_KEY, null);
  timetableStore = { byContext: parsedTt?.byContext || {} };

  const parsedMeeting = safeParse(MEETING_KEY, null);
  if (parsedMeeting) meetingNoticeData = { ...meetingNoticeData, ...parsedMeeting };

  const parsedFormula = safeParse(FORMULA_KEY, null);
  if (parsedFormula) {
    reportFormula = {
      mazoeziExams: Array.isArray(parsedFormula.mazoeziExams)
        ? parsedFormula.mazoeziExams
        : ["WEEKLY TEST", "MONTHLY TEST", "MID-TERM TEST"],
      termExam: parsedFormula.termExam || "ANNUAL EXAM"
    };
  }

  const parsedSettings = safeParse(SETTINGS_KEY, null);
  if (parsedSettings) {
    schoolSettings = {
      ...schoolSettings,
      ...parsedSettings,
      classTeachers: { I: "", II: "", III: "", IV: "", ...(parsedSettings.classTeachers || {}) },
      classSigs: { I: "", II: "", III: "", IV: "", ...(parsedSettings.classSigs || {}) }
    };
  }
}

function saveStudents() { localStorage.setItem(STORAGE_KEY, JSON.stringify(studentsData)); scheduleTasCloudSync(); }
function saveWorkflow() { localStorage.setItem(WORKFLOW_KEY, JSON.stringify(workflowState)); scheduleTasCloudSync(); }
function saveUsers() { localStorage.setItem(USERS_KEY, JSON.stringify(staffUsers)); scheduleTasCloudSync(); }
function saveHosTeachers() { localStorage.setItem(HOS_TEACHERS_KEY, JSON.stringify(hosRegisteredTeachers)); scheduleTasCloudSync(); }
function saveCustomSubjects() { localStorage.setItem(CUSTOM_SUBJECTS_KEY, JSON.stringify(customSubjects)); scheduleTasCloudSync(); }
function saveNewsPosts() { localStorage.setItem(NEWS_KEY, JSON.stringify(newsPosts)); scheduleTasCloudSync(); }
function saveNewsReadMap() { localStorage.setItem(NEWS_READ_KEY, JSON.stringify(newsReadMap)); scheduleTasCloudSync(); }
function saveMeetingStorage() { localStorage.setItem(MEETING_KEY, JSON.stringify(meetingNoticeData)); scheduleTasCloudSync(); }
function saveSmsTracking() { localStorage.setItem(SMS_TRACK_KEY, JSON.stringify(smsTrackingLogs)); scheduleTasCloudSync(); }
function saveRegisteredInvigilators() { localStorage.setItem(INVIGILATORS_KEY, JSON.stringify(registeredInvigilators)); scheduleTasCloudSync(); }
function saveTimetableStore() { localStorage.setItem(TIMETABLE_KEY, JSON.stringify(timetableStore)); scheduleTasCloudSync(); }

function togglePasswordVisibility(inputId, btnEl) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isHidden = inp.type === "password";
  inp.type = isHidden ? "text" : "password";
  if (btnEl) btnEl.textContent = isHidden ? "Hide" : "Show";
}

function clearAuthInputsForSecurity() {
  const fields = [
    "loginIdentifier", "loginPassword",
    "regFirstName", "regMiddleName", "regSurName", "regPassword", "regPasswordHint",
    "forgotIdentifier", "forgotPasswordHint", "newResetPassword"
  ];
  fields.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.value = "";
      if (el.type === "text" && id.toLowerCase().includes("password") && !id.toLowerCase().includes("hint")) {
        el.type = "password";
      }
    }
  });
  const regClassSel = document.getElementById("regClassSelect");
  if (regClassSel) regClassSel.value = "";
  document.querySelectorAll(".btn-eye").forEach((btn) => { btn.textContent = "Show"; });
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
  const classWrap = document.getElementById("regClassWrap");
  const classSel = document.getElementById("regClassSelect");
  if (classWrap && classSel) {
    const isClassTeacher = roleVal === "class_teacher";
    classWrap.classList.toggle("hidden", !isClassTeacher);
    classSel.required = isClassTeacher;
    if (!isClassTeacher) classSel.value = "";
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
  if (mode === "register") toggleRegisterRoleFields();
}

async function handleRegister(event) {
  if (event) event.preventDefault();
  const firstName = document.getElementById("regFirstName").value.trim().toUpperCase();
  const middleName = document.getElementById("regMiddleName").value.trim().toUpperCase();
  const surName = document.getElementById("regSurName").value.trim().toUpperCase();
  const role = document.getElementById("regRoleSelect").value;
  const assignedClass = role === "class_teacher" ? (document.getElementById("regClassSelect")?.value || "") : "";
  const password = document.getElementById("regPassword").value;
  const passwordHint = (document.getElementById("regPasswordHint")?.value || "").trim();

  if (!firstName || !middleName || !surName || !password || !passwordHint) {
    setAuthMessage("Please fill all fields including First Name, Middle Name, Surname, Password, and Password Hint.", true);
    return;
  }
  if (role === "class_teacher" && !assignedClass) {
    setAuthMessage("Lazima uchague darasa (Form I – IV) unapojisajiri kama Class Teacher.", true);
    return;
  }
  const fullName = [firstName, middleName, surName].filter(Boolean).join(" ").replace(/\s+/g, " ");

  if (SINGLETON_ROLES.includes(role)) {
    const existingRoleUser = staffUsers.find((u) => u.role === role && u.fullName.toUpperCase() !== fullName);
    if (existingRoleUser) {
      setAuthMessage("TAS already have user with this Role", true);
      return;
    }
  }

  let matchedHosTeacher = null;
  if (role === "subject_teacher") {
    matchedHosTeacher = (hosRegisteredTeachers || []).find(
      (t) => String(t.fullName || "").trim().replace(/\s+/g, " ").toUpperCase() === fullName
    );
    if (!matchedHosTeacher) {
      setAuthMessage("Username not Match with H.O.S Informations Pleese Enter Correct Username", true);
      return;
    }
  }

  const strength = validatePasswordStrength(password, fullName);
  if (!strength.valid) {
    setAuthMessage(strength.message, true);
    document.getElementById("regPassword")?.focus();
    return;
  }

  const passwordHash = await hashPassword(password);
  const existingIdx = staffUsers.findIndex(
    (u) => u.fullName.toUpperCase() === fullName && u.role === role
  );
  const assignedSubjects = matchedHosTeacher
    ? (matchedHosTeacher.currentSubjects && matchedHosTeacher.currentSubjects.length > 0
        ? matchedHosTeacher.currentSubjects
        : matchedHosTeacher.teachingSubjects || [])
    : [];
  const assignedClasses = matchedHosTeacher ? (matchedHosTeacher.classes || []) : (assignedClass ? [assignedClass] : []);

  const userObj = {
    id: existingIdx >= 0 ? staffUsers[existingIdx].id : Date.now(),
    firstName,
    middleName,
    surName,
    fullName,
    role,
    subject: assignedSubjects[0] || "",
    assignedSubjects,
    assignedClasses,
    assignedClass,
    passwordHint,
    passwordHash
  };
  if (existingIdx >= 0) staffUsers[existingIdx] = userObj;
  else staffUsers.push(userObj);
  saveUsers();

  if (matchedHosTeacher) {
    matchedHosTeacher.passwordHint = passwordHint;
    saveHosTeachers();
  }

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
  const hintInput = (document.getElementById("forgotPasswordHint")?.value || "").trim().toLowerCase();
  const newPass = document.getElementById("newResetPassword").value;
  const userIdx = staffUsers.findIndex(
    (u) => u.fullName.toUpperCase() === ident && u.role === role
  );
  if (userIdx === -1) {
    setAuthMessage("Wrong password or username", true);
    return;
  }
  const storedHint = String(staffUsers[userIdx].passwordHint || "").trim().toLowerCase();
  if (!storedHint || storedHint !== hintInput) {
    setAuthMessage("Password Hint does not match your registered hint.", true);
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
  if (repFormSel) { repFormSel.value = cls; repFormSel.disabled = true; }
  const ctFormSel = document.getElementById("classMetaFormSelect");
  if (ctFormSel) { ctFormSel.value = cls; ctFormSel.disabled = true; }
  const anaFormSel = document.getElementById("analysisFormSelect");
  if (anaFormSel) { anaFormSel.value = cls; anaFormSel.disabled = true; }
}

function getTeacherAllowedClasses() {
  if (!currentUser || currentUser.role !== "subject_teacher") return ["I", "II", "III", "IV"];
  const hosMatch = (hosRegisteredTeachers || []).find(
    (t) => String(t.fullName || "").toUpperCase() === String(currentUser.fullName || "").toUpperCase()
  );
  const classes = (hosMatch?.classes && hosMatch.classes.length > 0)
    ? hosMatch.classes
    : (currentUser.assignedClasses && currentUser.assignedClasses.length > 0 ? currentUser.assignedClasses : ["I", "II", "III", "IV"]);
  return classes;
}

function getTeacherAllowedSubjects() {
  if (!currentUser || currentUser.role !== "subject_teacher") return getAllKnownSubjects();
  const hosMatch = (hosRegisteredTeachers || []).find(
    (t) => String(t.fullName || "").toUpperCase() === String(currentUser.fullName || "").toUpperCase()
  );
  const subs = (hosMatch?.currentSubjects && hosMatch.currentSubjects.length > 0)
    ? hosMatch.currentSubjects
    : (hosMatch?.teachingSubjects && hosMatch.teachingSubjects.length > 0)
      ? hosMatch.teachingSubjects
      : (currentUser.assignedSubjects && currentUser.assignedSubjects.length > 0
          ? currentUser.assignedSubjects
          : (currentUser.subject ? [currentUser.subject] : getAllKnownSubjects()));
  return subs;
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
  if (roleSelect) { roleSelect.value = user.role; roleSelect.disabled = true; }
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
  document.getElementById("tabBtnLogin")?.addEventListener("click", () => switchAuthMode("login"));
  document.getElementById("tabBtnRegister")?.addEventListener("click", () => switchAuthMode("register"));
  document.getElementById("btnForgotPassword")?.addEventListener("click", () => switchAuthMode("forgot"));
  document.getElementById("btnBackToLogin")?.addEventListener("click", () => switchAuthMode("login"));
  document.getElementById("regRoleSelect")?.addEventListener("change", toggleRegisterRoleFields);
  document.getElementById("loginForm")?.addEventListener("submit", handleLogin);
  document.getElementById("registerForm")?.addEventListener("submit", handleRegister);
  document.getElementById("forgotForm")?.addEventListener("submit", handleResetPassword);
}

function getEffectiveRole() {
  return currentUser?.role || document.getElementById("roleSelect")?.value || "academic";
}

/* =========================================================================
   HEAD OF SCHOOL: REGISTER TEACHER & CHECKBOXES
   ========================================================================= */
function renderHosRegisterTeacherPanel() {
  const role = getEffectiveRole();
  const teachBox = document.getElementById("hosTeachingSubjectsChecklist");
  const currBox = document.getElementById("hosCurrentSubjectsChecklist");
  const clsBox = document.getElementById("hosClassesChecklist");
  if (role !== "headmaster") return;

  const allSubs = getAllKnownSubjects();
  const makeSubChecks = (clsName) => allSubs.map((sub) => `
    <label class="tas-check-item">
      <input type="checkbox" class="${clsName}" value="${escapeHtml(sub)}" />
      <span>${escapeHtml(sub)}</span>
    </label>
  `).join("");

  if (teachBox) teachBox.innerHTML = makeSubChecks("hos-teach-sub-chk");
  if (currBox) currBox.innerHTML = makeSubChecks("hos-curr-sub-chk");
  if (clsBox) {
    clsBox.innerHTML = ["I", "II", "III", "IV"].map((c) => `
      <label class="tas-check-item">
        <input type="checkbox" class="hos-cls-chk" value="${c}" />
        <span>FORM ${c}</span>
      </label>
    `).join("");
  }
  renderHosRegisteredTeachersTable();
}

function saveHosRegisteredTeacher() {
  if (getEffectiveRole() !== "headmaster") return;
  const fn = (document.getElementById("hosTeacherFirstName")?.value || "").trim().toUpperCase();
  const mn = (document.getElementById("hosTeacherMiddleName")?.value || "").trim().toUpperCase();
  const sn = (document.getElementById("hosTeacherSurName")?.value || "").trim().toUpperCase();
  if (!fn || !sn) {
    showSystemAlert("Please enter First Name and Surname.", "Missing Name");
    return;
  }
  const fullName = [fn, mn, sn].filter(Boolean).join(" ").replace(/\s+/g, " ");
  const teachingSubjects = Array.from(document.querySelectorAll(".hos-teach-sub-chk:checked")).map((c) => c.value);
  const currentSubjects = Array.from(document.querySelectorAll(".hos-curr-sub-chk:checked")).map((c) => c.value);
  const classes = Array.from(document.querySelectorAll(".hos-cls-chk:checked")).map((c) => c.value);

  const existingUser = staffUsers.find((u) => u.fullName.toUpperCase() === fullName);
  const idx = hosRegisteredTeachers.findIndex((t) => String(t.fullName || "").toUpperCase() === fullName);
  const record = {
    id: idx >= 0 ? hosRegisteredTeachers[idx].id : Date.now(),
    firstName: fn,
    middleName: mn,
    surName: sn,
    fullName,
    teachingSubjects,
    currentSubjects,
    classes,
    passwordHint: existingUser?.passwordHint || (idx >= 0 ? hosRegisteredTeachers[idx].passwordHint : "") || "-"
  };
  if (idx >= 0) hosRegisteredTeachers[idx] = record;
  else hosRegisteredTeachers.push(record);
  saveHosTeachers();

  if (existingUser && existingUser.role === "subject_teacher") {
    existingUser.assignedSubjects = currentSubjects.length > 0 ? currentSubjects : teachingSubjects;
    existingUser.subject = existingUser.assignedSubjects[0] || "";
    existingUser.assignedClasses = classes;
    saveUsers();
  }

  document.getElementById("hosTeacherFirstName").value = "";
  document.getElementById("hosTeacherMiddleName").value = "";
  document.getElementById("hosTeacherSurName").value = "";
  document.querySelectorAll(".hos-teach-sub-chk, .hos-curr-sub-chk, .hos-cls-chk").forEach((c) => { c.checked = false; });
  renderHosRegisteredTeachersTable();
  showSystemAlert(`Teacher ${fullName} saved to H.O.S Teachers Registry.`, "Teacher Saved");
}

function deleteHosRegisteredTeacher(id) {
  if (getEffectiveRole() !== "headmaster") return;
  hosRegisteredTeachers = hosRegisteredTeachers.filter((t) => String(t.id) !== String(id));
  saveHosTeachers();
  renderHosRegisteredTeachersTable();
}

function renderHosRegisteredTeachersTable() {
  const table = document.getElementById("hosRegisteredTeachersTable");
  if (!table) return;
  if (!hosRegisteredTeachers || hosRegisteredTeachers.length === 0) {
    table.innerHTML = `<thead><tr><th>Teacher Name</th><th>Teaching Subject</th><th>Current Teaching Subject</th><th>Class</th><th>Password Hints</th><th>Action</th></tr></thead><tbody><tr><td colspan="6">No teachers registered by H.O.S yet.</td></tr></tbody>`;
    return;
  }
  table.innerHTML = `
    <thead>
      <tr>
        <th style="text-align:left;">Teacher Name</th>
        <th>Teaching Subject</th>
        <th>Current Teaching Subject</th>
        <th>Class</th>
        <th>Password Hints</th>
        <th>Action</th>
      </tr>
    </thead>
    <tbody>
      ${hosRegisteredTeachers.map((t) => {
        const userMatch = staffUsers.find((u) => u.fullName.toUpperCase() === String(t.fullName || "").toUpperCase());
        const hint = userMatch?.passwordHint || t.passwordHint || "-";
        return `
          <tr>
            <td class="name-col">${escapeHtml(t.fullName)}</td>
            <td>${escapeHtml((t.teachingSubjects || []).join(", ") || "-")}</td>
            <td>${escapeHtml((t.currentSubjects || []).join(", ") || "-")}</td>
            <td>${escapeHtml((t.classes || []).map((c) => `Form ${c}`).join(", ") || "-")}</td>
            <td><strong>${escapeHtml(hint)}</strong></td>
            <td><button type="button" class="btn-sm btn-delete" onclick="deleteHosRegisteredTeacher('${t.id}')">Delete</button></td>
          </tr>
        `;
      }).join("")}
    </tbody>
  `;
}

/* =========================================================================
   NEWS & H.O.S STAFF ACCOUNTS
   ========================================================================= */
function getUserReadSet() {
  const key = currentUser ? `${currentUser.fullName}__${currentUser.role}` : "guest";
  if (!Array.isArray(newsReadMap[key])) newsReadMap[key] = [];
  return newsReadMap[key];
}
function isNewsPostUnread(postId) { return !getUserReadSet().includes(String(postId)); }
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
  if (unreadCount > 0) { badge.textContent = String(unreadCount); badge.classList.remove("hidden"); }
  else badge.classList.add("hidden");
}
function toggleNewsPublishMode() {
  const mode = document.getElementById("newsPostTypeSelect")?.value || "announcement";
  document.getElementById("newsClassWrap")?.classList.toggle("hidden", mode !== "results_pdf");
  document.getElementById("newsImageWrap")?.classList.toggle("hidden", mode === "results_pdf");
}
function handleNewsImageUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    draftNewsImageDataUrl = e.target.result;
    const prevWrap = document.getElementById("newsImagePreviewWrap");
    const prevImg = document.getElementById("newsImagePreview");
    if (prevWrap && prevImg) { prevImg.src = draftNewsImageDataUrl; prevWrap.classList.remove("hidden"); }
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
  const mList = baseList.filter((s) => (s.gender || "M") === "M");
  const fList = baseList.filter((s) => s.gender === "F");
  const countDivs = (arr) => {
    const c = { I: 0, II: 0, III: 0, IV: 0, "0": 0 };
    arr.forEach((stu) => { const d = computeStudentSummary(stu, key).division; if (c[d] !== undefined) c[d] += 1; });
    return c;
  };
  const mDiv = countDivs(mList);
  const fDiv = countDivs(fList);
  const tDiv = { I: mDiv.I + fDiv.I, II: mDiv.II + fDiv.II, III: mDiv.III + fDiv.III, IV: mDiv.IV + fDiv.IV, "0": mDiv["0"] + fDiv["0"] };
  const stuRows = baseList.length === 0
    ? `<tr><td colspan="6" style="text-align:center;">No student results available for Form ${formVal} in ${examVal} (${termVal}, ${yearVal}).</td></tr>`
    : baseList.map((student) => {
      const summary = computeStudentSummary(student, key);
      const pos = ranked.findIndex((x) => x.student.id === student.id) + 1;
      const marks = getStudentMarks(student, key);
      const stuSubs = getStudentSubjects(student, student.form, yearVal);
      const detailStr = stuSubs.map((sub) => {
        const val = marks[sub];
        if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return `${sub} - '-'`;
        return `${sub} - '${getGradeInfo(Number(val)).grade}'`;
      }).join(" ");
      return `
        <tr>
          <td class="nb-name-cell">${escapeHtml(student.name)}</td>
          <td style="text-align:center;"><strong>${escapeHtml(student.gender || "M")}</strong></td>
          <td style="text-align:center;"><strong>${summary.count > 0 ? summary.pointsSum : "-"}</strong></td>
          <td style="text-align:center;"><strong>${summary.count > 0 ? summary.division : "-"}</strong></td>
          <td style="text-align:center;"><strong>${summary.count > 0 ? `${pos}/${baseList.length}` : "-"}</strong></td>
          <td class="nb-detail-cell detailed-subjects-cell">${escapeHtml(detailStr)}</td>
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
          <thead><tr><th>SEX</th><th>I</th><th>II</th><th>III</th><th>IV</th><th>0</th></tr></thead>
          <tbody>
            <tr><td><strong>M</strong></td><td>${mDiv.I}</td><td>${mDiv.II}</td><td>${mDiv.III}</td><td>${mDiv.IV}</td><td>${mDiv["0"]}</td></tr>
            <tr><td><strong>F</strong></td><td>${fDiv.I}</td><td>${fDiv.II}</td><td>${fDiv.III}</td><td>${fDiv.IV}</td><td>${fDiv["0"]}</td></tr>
            <tr class="nb-total-row"><td><strong>T</strong></td><td><strong>${tDiv.I}</strong></td><td><strong>${tDiv.II}</strong></td><td><strong>${tDiv.III}</strong></td><td><strong>${tDiv.IV}</strong></td><td><strong>${tDiv["0"]}</strong></td></tr>
          </tbody>
        </table>
      </div>
      <div class="nb-section-title" style="margin-top: 12px;">STUDENT EXAMINATION RESULTS</div>
      <div class="table-wrap">
        <table class="nb-table">
          <thead><tr><th style="text-align:left;">NAME OF STUDENT</th><th>SEX</th><th>PTS</th><th>DIV</th><th>POSITION</th><th style="text-align:left;">DETAILED SUBJECTS</th></tr></thead>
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
  if (role === "academic") postType = "announcement";
  const title = titleInp.value.trim();
  const body = bodyInp.value.trim();
  const targetForm = classSel ? classSel.value : "I";
  if (!title && postType === "announcement") { showSystemAlert("Please enter a news title/headline.", "Missing Title"); return; }
  const yearVal = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const termVal = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const examVal = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  const finalTitle = postType === "results_pdf" ? (title || `Form ${targetForm} Noticeboard Results (${examVal} - ${yearVal})`) : title;
  const pdfSnapshotHtml = postType === "results_pdf" ? buildNoticeboardSnapshotHtml(targetForm, yearVal, termVal, examVal) : "";
  newsPosts.unshift({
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
  });
  saveNewsPosts();
  titleInp.value = ""; bodyInp.value = "";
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
  if (metaLabel) metaLabel.textContent = `Form ${post.targetForm} • Published by ${post.authorName} (${post.createdAt})`;
  if (docBody) docBody.innerHTML = post.pdfSnapshotHtml;
  if (viewer) { viewer.classList.remove("hidden"); viewer.scrollIntoView({ behavior: "smooth", block: "start" }); }
  renderNewsSection();
}
function closeNewsPdfViewer() { document.getElementById("newsPdfViewerModal")?.classList.add("hidden"); }
function printPublishedNewsPdf() {
  const viewer = document.getElementById("newsPdfViewerModal");
  if (!viewer || viewer.classList.contains("hidden")) return;
  document.body.classList.add("print-news-pdf");
  window.print();
  setTimeout(() => document.body.classList.remove("print-news-pdf"), 300);
}
function canCurrentUserDeletePost(post) {
  const role = getEffectiveRole();
  if (!post) return false;
  if (role === "headmaster") return post.authorRole === "headmaster";
  if (role === "academic") return post.authorRole === "academic" && post.postType === "announcement";
  return false;
}
function deleteNewsPost(postId) {
  const post = newsPosts.find((p) => String(p.id) === String(postId));
  if (!post || !canCurrentUserDeletePost(post)) return;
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
  if (getEffectiveRole() !== "headmaster") return;
  const target = staffUsers.find((u) => String(u.id) === String(userId));
  if (!target || (currentUser && String(currentUser.id) === String(target.id))) return;
  showSystemModal({
    title: "Revoke Staff Account",
    message: `Revoke access and permanently delete account for ${target.fullName}?`,
    confirmText: "Delete Account",
    cancelText: "Cancel",
    onConfirm: () => {
      staffUsers = staffUsers.filter((u) => String(u.id) !== String(userId));
      saveUsers();
      renderHosStaffAccountsTable();
    }
  });
}
function renderHosStaffAccountsTable() {
  const box = document.getElementById("hosUserManagementBox");
  const table = document.getElementById("hosStaffAccountsTable");
  if (!box || !table) return;
  if (getEffectiveRole() !== "headmaster") { box.classList.add("hidden"); return; }
  box.classList.remove("hidden");
  renderHosRegisterTeacherPanel();
  if (!staffUsers.length) {
    table.innerHTML = `<thead><tr><th>Full Name</th><th>Role</th><th>Assigned Class / Subject</th><th>Password Hints</th><th>Action</th></tr></thead><tbody><tr><td colspan="5">No registered staff accounts found.</td></tr></tbody>`;
    return;
  }
  table.innerHTML = `
    <thead><tr><th>Full Name</th><th>Role</th><th>Assigned Class / Subject</th><th>Password Hints</th><th>Action</th></tr></thead>
    <tbody>
      ${staffUsers.map((u) => {
        const isSelf = currentUser && String(currentUser.id) === String(u.id);
        const roleLabel = ROLE_TITLES[u.role] || u.role;
        const scopeLabel = u.role === "subject_teacher"
          ? ((u.assignedSubjects && u.assignedSubjects.length > 0) ? u.assignedSubjects.join(", ") : (u.subject || "-"))
          : (u.role === "class_teacher" && u.assignedClass ? `Form ${u.assignedClass}` : "-");
        return `
          <tr>
            <td class="name-col">${escapeHtml(u.fullName)}</td>
            <td><strong>${escapeHtml(roleLabel)}</strong></td>
            <td>${escapeHtml(scopeLabel)}</td>
            <td>${escapeHtml(u.passwordHint || "-")}</td>
            <td>${isSelf ? `<span class="approved-pill">Current Session</span>` : `<button type="button" class="btn-sm btn-delete" onclick="deleteStaffAccountByHos('${u.id}')">Delete Account</button>`}</td>
          </tr>
        `;
      }).join("")}
    </tbody>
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
      optResPdf.disabled = role !== "headmaster";
      if (role !== "headmaster" && typeSel.value === "results_pdf") typeSel.value = "announcement";
      toggleNewsPublishMode();
    }
  }
  if (!feedEl) return;
  if (!newsPosts.length) { feedEl.innerHTML = `<div class="highlight-box">No news or published noticeboard results yet.</div>`; return; }
  feedEl.innerHTML = newsPosts.map((post) => {
    const unread = isNewsPostUnread(post.id);
    const canDelete = canCurrentUserDeletePost(post);
    const isPdfDoc = post.postType === "results_pdf" && post.pdfSnapshotHtml;
    return `
      <article class="news-card ${unread ? "is-unread" : ""}" onclick="markNewsPostAsRead('${post.id}')">
        <div class="news-card-top">
          <h3 class="news-card-title">${unread ? `<span class="new-badge">NEW</span>` : ""}<span>${escapeHtml(post.title)}</span></h3>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${isPdfDoc ? `<button type="button" class="btn-sm btn-sms" onclick="event.stopPropagation(); openNewsPdfDocument('${post.id}')">Open PDF Document (Form ${escapeHtml(post.targetForm)})</button>` : ""}
            ${canDelete ? `<button type="button" class="btn-sm btn-delete" onclick="event.stopPropagation(); deleteNewsPost('${post.id}')">Delete</button>` : ""}
          </div>
        </div>
        <div class="news-meta">Posted by <strong>${escapeHtml(post.authorName)}</strong> (${escapeHtml(post.authorRoleLabel)}) • ${escapeHtml(post.createdAt)}</div>
        ${post.body ? `<p class="news-body-text">${escapeHtml(post.body)}</p>` : ""}
        ${post.imageDataUrl ? `<img src="${escapeHtml(post.imageDataUrl)}" alt="Announcement Photo" class="news-photo" />` : ""}
      </article>
    `;
  }).join("");
}

/* =========================================================================
   ROLE PERMISSIONS & MASTER SHEET MODES
   ========================================================================= */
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
  document.querySelectorAll(".tab-btn").forEach((btn) => btn.classList.toggle("hidden", !allowedTabs.includes(btn.dataset.tab)));

  const marksTabLabel = document.getElementById("marksTabLabel");
  const marksHeading = document.getElementById("marksSectionHeading");
  const masterToolbar = document.getElementById("academicMasterToolbar");
  const btnSaveSub = document.getElementById("btnSaveSubjectMarks");
  const btnAnalysisSub = document.getElementById("btnSubjectResultAnalysis");

  if (role === "academic") {
    if (marksTabLabel) marksTabLabel.textContent = "Master Sheet";
    if (marksHeading) marksHeading.textContent = "2. Academic Master Sheet";
    if (masterToolbar) masterToolbar.classList.remove("hidden");
    if (btnSaveSub) btnSaveSub.classList.add("hidden");
    if (btnAnalysisSub) btnAnalysisSub.classList.add("hidden");
    document.getElementById("subjectResultAnalysisBox")?.classList.add("hidden");
  } else {
    if (marksTabLabel) marksTabLabel.textContent = "Enter Marks";
    if (marksHeading) marksHeading.textContent = "2. Enter & Process Student Marks";
    if (masterToolbar) masterToolbar.classList.add("hidden");
    document.getElementById("masterOpenFiltersBar")?.classList.add("hidden");
    const isSubTeacher = role === "subject_teacher";
    if (btnSaveSub) btnSaveSub.classList.toggle("hidden", !isSubTeacher);
    if (btnAnalysisSub) btnAnalysisSub.classList.toggle("hidden", !isSubTeacher);
  }

  const activePanel = document.querySelector(".tab-panel:not(.hidden)");
  if (!allowedTabs.includes(activePanel ? activePanel.id : "")) switchTab(allowedTabs[0]);

  const isLockedClassTeacher = role === "class_teacher" && Boolean(currentUser?.assignedClass);
  ["reportFormSelect", "classMetaFormSelect", "analysisFormSelect"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = isLockedClassTeacher;
  });
  document.getElementById("backupControlsWrap")?.classList.toggle("hidden", !canAccessBackupControls());
}

function setMasterSheetMode(mode) {
  masterSheetMode = mode;
  document.getElementById("btnMasterRegisterStudents")?.classList.toggle("btn-primary", mode === "register");
  document.getElementById("btnMasterOpenSheet")?.classList.toggle("btn-primary", mode === "open");
  document.getElementById("btnMasterDeleteReg")?.classList.toggle("btn-primary", mode === "delete_reg");

  const addBar = document.getElementById("addStudentBar");
  const openBar = document.getElementById("masterOpenFiltersBar");
  if (mode === "register") {
    addBar?.classList.remove("hidden");
    openBar?.classList.add("hidden");
    renderRegistrationSubjects();
  } else if (mode === "open") {
    addBar?.classList.add("hidden");
    openBar?.classList.remove("hidden");
    syncMasterExamSubTypeOptions();
    setMasterOpenAction(masterOpenAction);
  } else {
    addBar?.classList.add("hidden");
    openBar?.classList.add("hidden");
  }
  renderMarksTable();
}

function syncMasterExamSubTypeOptions() {
  const examVal = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  const wrap = document.getElementById("masterExamSubTypeWrap");
  const label = document.getElementById("masterExamSubTypeLabel");
  const sel = document.getElementById("masterExamSubTypeSelect");
  if (!wrap || !sel) return;

  if (examVal === "WEEKLY TEST") {
    wrap.classList.remove("hidden");
    if (label) label.innerHTML = "<strong>Weekly Test:</strong>";
    sel.innerHTML = WEEKLY_TESTS_LIST.map((w) => `<option value="${w}">${w}</option>`).join("");
  } else if (examVal === "MONTHLY TEST") {
    wrap.classList.remove("hidden");
    if (label) label.innerHTML = "<strong>Month:</strong>";
    sel.innerHTML = MONTHS_LIST.map((m) => `<option value="${m}">${m}</option>`).join("");
  } else {
    wrap.classList.add("hidden");
    sel.innerHTML = "";
  }
}

function onMasterFilterChange() {
  const cls = document.getElementById("masterClassSelect")?.value || "I";
  const marksFormSel = document.getElementById("marksFormSelect");
  if (marksFormSel) marksFormSel.value = cls;
  renderMarksTable();
}

function setMasterOpenAction(action) {
  masterOpenAction = action;
  document.getElementById("btnMasterEditInfo")?.classList.toggle("btn-primary", action === "edit_info");
  document.getElementById("btnMasterDeleteSubject")?.classList.toggle("btn-primary", action === "delete_subject");
  document.getElementById("btnMasterDeleteClass")?.classList.toggle("btn-primary", action === "delete_class");
  renderMarksTable();
}

function addCustomSubject() {
  if (getEffectiveRole() !== "academic") return;
  const nameInp = document.getElementById("newCustomSubjectName");
  const codeInp = document.getElementById("newCustomSubjectCode");
  const name = (nameInp?.value || "").trim().toUpperCase();
  const code = (codeInp?.value || "").trim().toUpperCase();
  if (!name || !code) {
    showSystemAlert("Please enter both Name of subject and Code of subject.", "Missing Fields");
    return;
  }
  const idx = customSubjects.findIndex((c) => c.name === name);
  if (idx >= 0) customSubjects[idx].code = code;
  else customSubjects.push({ name, code });
  saveCustomSubjects();
  if (nameInp) nameInp.value = "";
  if (codeInp) codeInp.value = "";
  renderRegistrationSubjects();
  renderAnalysis();
  showSystemAlert(`Subject ${name} (${code}) added and saved.`, "Subject Added");
}

function getContextKey() {
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const exam = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  const subType = (getEffectiveRole() === "academic" && masterSheetMode === "open")
    ? (document.getElementById("masterExamSubTypeSelect")?.value || "")
    : "";
  return subType ? `${year}|${term}|${exam}|${subType}` : `${year}|${term}|${exam}`;
}

function getWorkflowRecord(form, key = getContextKey()) {
  const recKey = `${key}|${form}`;
  if (!workflowState[recKey]) {
    workflowState[recKey] = {
      sentToHos: false, sentToHosAt: "", approvedByHos: false, approvedAt: "",
      subjectsSent: {}, subjectsApproved: {}, subjectsReturned: {},
      approvedSnapshot: {}, dirtyMarksByStudent: {}
    };
  }
  const r = workflowState[recKey];
  r.subjectsSent = r.subjectsSent || {};
  r.subjectsApproved = r.subjectsApproved || {};
  r.subjectsReturned = r.subjectsReturned || {};
  r.approvedSnapshot = r.approvedSnapshot || {};
  r.dirtyMarksByStudent = r.dirtyMarksByStudent || {};
  return r;
}

function captureApprovedSubjectSnapshot(studentId, subject, score, rec) {
  const sKey = String(studentId);
  if (!rec.approvedSnapshot[sKey]) rec.approvedSnapshot[sKey] = {};
  rec.approvedSnapshot[sKey][subject] = score;
  if (rec.dirtyMarksByStudent[sKey]) {
    delete rec.dirtyMarksByStudent[sKey][subject];
    if (Object.keys(rec.dirtyMarksByStudent[sKey]).length === 0) delete rec.dirtyMarksByStudent[sKey];
  }
}

function isSubjectApprovedAndClean(student, subject, form, key = getContextKey()) {
  const rec = getWorkflowRecord(form, key);
  if (!rec.subjectsApproved || !rec.subjectsApproved[subject]) return false;
  const sKey = String(student.id);
  if (rec.dirtyMarksByStudent?.[sKey]?.[subject]) return false;
  const currentScore = getStudentMarks(student, key)[subject];
  const snap = rec.approvedSnapshot?.[sKey]?.[subject];
  if (snap === undefined) return true;
  return String(snap) === String(currentScore);
}

function getApprovedMarksForStudent(student, key = getContextKey()) {
  const form = student.form || "I";
  const rawMarks = getStudentMarks(student, key);
  const approvedMarks = {};
  Object.keys(rawMarks || {}).forEach((sub) => {
    approvedMarks[sub] = isSubjectApprovedAndClean(student, sub, form, key) ? rawMarks[sub] : null;
  });
  return approvedMarks;
}

function sendAnalysisResultsToHos() {
  if (getEffectiveRole() !== "academic") return;
  const anaFormVal = document.getElementById("analysisFormSelect")?.value || "ALL";
  const label = anaFormVal === "ALL" ? "Whole School (Form I–IV)" : `Form ${anaFormVal}`;
  showSystemModal({
    title: "Confirm Send to H.O.S",
    message: `Do you want to Send ${label} results to H.O.S?`,
    confirmText: "Yes",
    cancelText: "No",
    onConfirm: () => {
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
      showSystemAlert(`Analyzed results for ${label} have been sent to Head of School (H.O.S).`, "Sent to H.O.S");
    }
  });
}

function approveResultsByHos(form) {
  const key = getContextKey();
  const rec = getWorkflowRecord(form, key);
  rec.approvedByHos = true;
  rec.approvedAt = new Date().toLocaleString();
  saveWorkflow();
  renderWorkflowBanner();
  renderAnalysis();
}

function saveSubjectMarksDraft() {
  const form = document.getElementById("marksFormSelect")?.value || "I";
  const sub = document.getElementById("teacherSubjectSelect")?.value || "";
  if (!sub) return;
  saveStudents();
  saveWorkflow();
  showSystemAlert(`Marks for ${sub} (Form ${form}) saved. You can now click Send to Academic Office.`, "Marks Saved");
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
  showSystemModal({
    title: "Confirm Submission",
    message: `Do you want to send ${sub} (Form ${form}) marks to Academic Office for approval?`,
    confirmText: "Yes",
    cancelText: "Cancel",
    onConfirm: () => {
      rec.subjectsSent[sub] = new Date().toLocaleString();
      delete rec.subjectsApproved[sub];
      delete rec.subjectsReturned[sub];
      saveWorkflow();
      renderWorkflowBanner();
      renderMarksTable();
      showSystemAlert(`Modified marks for ${sub} (Form ${form}) sent to Academic Master.`, "Sent");
    }
  });
}

function approveSubjectByAcademic(form, sub) {
  const key = getContextKey();
  const rec = getWorkflowRecord(form, key);
  rec.subjectsApproved[sub] = new Date().toLocaleString();
  delete rec.subjectsSent[sub];
  delete rec.subjectsReturned[sub];
  studentsData.filter((s) => s.form === form).forEach((stu) => {
    captureApprovedSubjectSnapshot(stu.id, sub, getStudentMarks(stu, key)[sub], rec);
  });
  saveWorkflow();
  renderMarksTable();
  renderReport();
  renderAnalysis();
  renderSmsPanel();
}

function returnSubjectToTeacher(form, sub) {
  const key = getContextKey();
  const rec = getWorkflowRecord(form, key);
  rec.subjectsReturned[sub] = { reason: "Needs correction", at: new Date().toLocaleString() };
  delete rec.subjectsApproved[sub];
  delete rec.subjectsSent[sub];
  saveWorkflow();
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
  const logoSrc = schoolSettings.logoDataUrl || "logo.png";
  const printHeader = document.getElementById("subjectPrintHeading");
  if (printHeader) {
    printHeader.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:center; gap:12px;">
        <img src="${escapeHtml(logoSrc)}" alt="School Logo" style="width:48px; height:48px; object-fit:contain;" />
        <div>
          <div class="sub-print-title">TAMBARARE SECONDARY SCHOOL</div>
          <div class="sub-print-meta">SUBJECT: <strong>${escapeHtml(sub)}</strong> &nbsp;|&nbsp; FORM: <strong>${escapeHtml(form)}</strong> &nbsp;|&nbsp; EXAM: <strong>${escapeHtml(exam)}</strong> (${escapeHtml(term)}, ${escapeHtml(year)})</div>
        </div>
      </div>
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

function toggleSubjectResultAnalysis() {
  subjectAnalysisVisible = !subjectAnalysisVisible;
  const box = document.getElementById("subjectResultAnalysisBox");
  if (!box) return;
  box.classList.toggle("hidden", !subjectAnalysisVisible);
  if (subjectAnalysisVisible) renderSubjectResultAnalysis();
}

function renderSubjectResultAnalysis() {
  const box = document.getElementById("subjectResultAnalysisBox");
  const summaryWrap = document.getElementById("subjectGradeSummaryWrap");
  const watchBox = document.getElementById("subjectWatchlistBox");
  const canvas = document.getElementById("subjectGradesChartCanvas");
  if (!box || !summaryWrap || !watchBox || !canvas) return;

  const form = document.getElementById("marksFormSelect")?.value || "I";
  const sub = document.getElementById("teacherSubjectSelect")?.value || "";
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const key = getContextKey();
  const list = studentsData.filter((s) => s.form === form && getStudentSubjects(s, form, year).includes(sub));

  const grades = ["A", "B", "C", "D", "F"];
  const mCounts = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  const fCounts = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  const watchlistF = [];

  list.forEach((stu) => {
    const val = getStudentMarks(stu, key)[sub];
    if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return;
    const g = getGradeInfo(Number(val), "en").grade;
    const isF = (stu.gender || "M").toUpperCase() === "F";
    if (isF) fCounts[g] = (fCounts[g] || 0) + 1;
    else mCounts[g] = (mCounts[g] || 0) + 1;
    if (g === "F") watchlistF.push({ name: stu.name, gender: stu.gender || "M", score: Number(val) });
  });

  summaryWrap.innerHTML = `
    <table class="data-table">
      <thead><tr><th>SEX</th>${grades.map((g) => `<th>${g}</th>`).join("")}<th>TOTAL</th></tr></thead>
      <tbody>
        <tr><td><strong>M</strong></td>${grades.map((g) => `<td>${mCounts[g]}</td>`).join("")}<td><strong>${grades.reduce((a, g) => a + mCounts[g], 0)}</strong></td></tr>
        <tr><td><strong>F</strong></td>${grades.map((g) => `<td>${fCounts[g]}</td>`).join("")}<td><strong>${grades.reduce((a, g) => a + fCounts[g], 0)}</strong></td></tr>
      </tbody>
    </table>
  `;

  watchBox.innerHTML = watchlistF.length === 0
    ? `<strong>Support Watchlist (Grade F):</strong> No students with Grade F in ${escapeHtml(sub)}.`
    : `<strong>Support Watchlist (Grade F — All Sexes):</strong> ${watchlistF.map((x) => `${escapeHtml(x.name)} (${escapeHtml(x.gender)}, ${x.score}%)`).join(", ")}`;

  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  const maxV = Math.max(1, ...grades.map((g) => Math.max(mCounts[g], fCounts[g])));
  const padL = 54, padB = 34, padT = 28, plotW = w - padL - 20, plotH = h - padT - padB;
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 11px Arial";
  ctx.fillText("Number of Students", 6, 15);
  ctx.fillText("Key: M (Blue) / F (Rose)", w - 145, 15);

  const grpW = plotW / grades.length;
  grades.forEach((g, i) => {
    const x0 = padL + i * grpW + 10;
    const mH = (mCounts[g] / maxV) * (plotH - 8);
    const fH = (fCounts[g] / maxV) * (plotH - 8);
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(x0, padT + plotH - mH, 16, mH);
    ctx.fillStyle = "#e11d48";
    ctx.fillRect(x0 + 20, padT + plotH - fH, 16, fH);
    ctx.fillStyle = "#0f172a";
    ctx.fillText(`${mCounts[g]}`, x0 + 2, padT + plotH - mH - 3);
    ctx.fillText(`${fCounts[g]}`, x0 + 22, padT + plotH - fH - 3);
    ctx.fillText(g, x0 + 12, padT + plotH + 16);
  });
}

function getPendingSubjectItemsForForm(form, key = getContextKey()) {
  const rec = getWorkflowRecord(form, key);
  const dirtyMap = rec.dirtyMarksByStudent || {};
  const dirtyBySubject = {};
  Object.keys(dirtyMap).forEach((stuId) => {
    Object.keys(dirtyMap[stuId] || {}).forEach((subName) => {
      if (dirtyMap[stuId][subName]) {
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
      items.push({ form, subject: subName, sentAt: rec.subjectsSent?.[subName] || "Modified Marks", dirtyCount, wasSent });
    }
  });
  return items;
}

function renderWorkflowBanner() {
  const role = getEffectiveRole();
  const formSel = document.getElementById("marksFormSelect");
  if (role === "subject_teacher" && formSel) {
    const allowedCls = getTeacherAllowedClasses();
    const prevCls = formSel.value;
    formSel.innerHTML = allowedCls.map((c) => `<option value="${c}">Form ${c}</option>`).join("");
    if (prevCls && allowedCls.includes(prevCls)) formSel.value = prevCls;
  }
  const form = formSel?.value || "I";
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

  const availableSubs = role === "subject_teacher"
    ? getAvailableSubjectsForForm(form).filter((s) => getTeacherAllowedSubjects().includes(s))
    : getAvailableSubjectsForForm(form);
  const finalSubs = availableSubs.length > 0 ? availableSubs : getAvailableSubjectsForForm(form);

  if (subSelect) {
    const prevVal = subSelect.value;
    subSelect.innerHTML = finalSubs.map((s) => `<option value="${s}">${s}</option>`).join("");
    if (prevVal && finalSubs.includes(prevVal)) subSelect.value = prevVal;
  }
  if (btnSendSub) btnSendSub.classList.toggle("hidden", role !== "subject_teacher");
  if (btnPrintSub) btnPrintSub.classList.toggle("hidden", role !== "subject_teacher");
  if (subFilterWrap) subFilterWrap.classList.toggle("hidden", role !== "subject_teacher");
  if (addBar) addBar.classList.toggle("hidden", !(role === "academic" && masterSheetMode === "register"));

  if (hosBanner) {
    if (role === "headmaster") {
      const pendingForms = ["I", "II", "III", "IV"].filter((f) => { const r = getWorkflowRecord(f, key); return r.sentToHos && !r.approvedByHos; });
      const approvedForms = ["I", "II", "III", "IV"].filter((f) => getWorkflowRecord(f, key).approvedByHos);
      hosBanner.innerHTML = `
        <div><strong>Head of School Approval Desk:</strong> ${pendingForms.length > 0 ? `Pending for <strong>Form ${pendingForms.join(", ")}</strong>.` : "No pending results."} ${approvedForms.length > 0 ? `<span class="approved-pill">Approved: Form ${approvedForms.join(", ")}</span>` : ""}</div>
        <div class="hos-actions">
          ${["I", "II", "III", "IV"].map((f) => {
            const r = getWorkflowRecord(f, key);
            if (!r.sentToHos) return "";
            if (r.approvedByHos) return `<span class="approved-pill">Form ${f} Approved</span>`;
            return `<button type="button" class="btn-primary" onclick="approveResultsByHos('${f}')">Approve Form ${f} Results</button>`;
          }).join("")}
        </div>
      `;
      hosBanner.classList.remove("hidden");
    } else hosBanner.classList.add("hidden");
  }

  if (reviewBox) {
    const allPendingItems = ["I", "II", "III", "IV"].flatMap((f) => getPendingSubjectItemsForForm(f, key));
    if (role === "academic" && allPendingItems.length > 0) {
      reviewBox.innerHTML = `
        <div><span class="new-badge">NOTIFICATION</span> <strong>Subject Marks Pending Academic Approval (${allPendingItems.length}):</strong> ${allPendingItems.map((item) => `<span class="pending-pill">Form ${escapeHtml(item.form)} — <strong>${escapeHtml(item.subject)}</strong></span>`).join(" ")}</div>
        <div class="review-actions" style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">
          ${allPendingItems.map((item) => `
            <button type="button" class="btn-sm btn-sms" onclick="approveSubjectByAcademic('${escapeJsSingleQuote(item.form)}', '${escapeJsSingleQuote(item.subject)}')">Approve ${escapeHtml(item.subject)} (Form ${escapeHtml(item.form)})</button>
            <button type="button" class="btn-sm btn-return" onclick="returnSubjectToTeacher('${escapeJsSingleQuote(item.form)}', '${escapeJsSingleQuote(item.subject)}')">Return ${escapeHtml(item.subject)} (Form ${escapeHtml(item.form)})</button>
          `).join("")}
        </div>
      `;
      reviewBox.classList.remove("hidden");
    } else reviewBox.classList.add("hidden");
  }

  if (statusBadge) {
    const activeSub = subSelect?.value || finalSubs[0];
    const returnedInfo = rec.subjectsReturned?.[activeSub];
    let statusText = `Form ${form} H.O.S Status: `;
    if (rec.approvedByHos) statusText += `<strong style="color:#047857;">Approved</strong> (${rec.approvedAt})`;
    else if (rec.sentToHos) statusText += `<strong style="color:#b45309;">Pending Approval</strong> (${rec.sentToHosAt})`;
    else statusText += `<span>Not yet sent to H.O.S</span>`;
    if (role === "subject_teacher" && returnedInfo) statusText += ` • <strong style="color:#b91c1c;">Returned:</strong> ${escapeHtml(returnedInfo.reason)}`;
    statusBadge.innerHTML = statusText;
  }
}

function renderRegistrationSubjects() {
  const box = document.getElementById("regSubjectsChecklist");
  const formVal = document.getElementById("newStudentForm")?.value || "I";
  if (!box) return;
  const subs = getAvailableSubjectsForForm(formVal);
  box.innerHTML = subs.map((sub) => `<label class="reg-sub-item"><input type="checkbox" class="reg-subject-chk" value="${escapeHtml(sub)}" checked /><span>${escapeHtml(sub)}</span></label>`).join("");
  populateRemoveSubjectStudents();
}
function toggleAllRegSubjects(checked) { document.querySelectorAll(".reg-subject-chk").forEach((c) => { c.checked = checked; }); }

function populateRemoveSubjectStudents() {
  const formVal = document.getElementById("newStudentForm")?.value || document.getElementById("marksFormSelect")?.value || "I";
  const stuSel = document.getElementById("removeSubjectStudentSelect");
  if (!stuSel) return;
  const list = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formVal));
  if (!list.length) { stuSel.innerHTML = `<option value="">-- No Student in Form ${formVal} --</option>`; populateStudentAssignedSubjects(); return; }
  const prev = stuSel.value;
  stuSel.innerHTML = list.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (Form ${escapeHtml(s.form)})</option>`).join("");
  if (prev && list.some((s) => String(s.id) === String(prev))) stuSel.value = prev;
  populateStudentAssignedSubjects();
}

function populateStudentAssignedSubjects() {
  const stuId = document.getElementById("removeSubjectStudentSelect")?.value || "";
  const subSel = document.getElementById("removeAssignedSubjectSelect");
  if (!subSel) return;
  const student = studentsData.find((s) => String(s.id) === String(stuId));
  if (!student) { subSel.innerHTML = `<option value="">-- Select Student First --</option>`; return; }
  const subs = getStudentSubjects(student, student.form);
  subSel.innerHTML = subs.map((s) => `<option value="${s}">${escapeHtml(s)}</option>`).join("");
}

function removeStudentFromSubject() {
  if (getEffectiveRole() !== "academic") return;
  const stuId = document.getElementById("removeSubjectStudentSelect")?.value || "";
  const subToRemove = document.getElementById("removeAssignedSubjectSelect")?.value || "";
  const student = studentsData.find((s) => String(s.id) === String(stuId));
  if (!student || !subToRemove) return;
  const currentSubs = getStudentSubjects(student, student.form);
  if (currentSubs.length <= 1) { showSystemAlert("Student must have at least one subject.", "Minimum Subject Required"); return; }
  deleteStudentFromSubjectKeepHistory(student.id, subToRemove);
}

function deleteStudentFromSubjectKeepHistory(studentId, subject) {
  const student = studentsData.find((s) => String(s.id) === String(studentId));
  if (!student) return;
  student.archivedMarksByKey = student.archivedMarksByKey || {};
  Object.keys(student.marksByKey || {}).forEach((ctxKey) => {
    if (student.marksByKey[ctxKey] && Object.prototype.hasOwnProperty.call(student.marksByKey[ctxKey], subject)) {
      student.archivedMarksByKey[ctxKey] = student.archivedMarksByKey[ctxKey] || {};
      student.archivedMarksByKey[ctxKey][subject] = student.marksByKey[ctxKey][subject];
    }
  });
  student.subjects = getStudentSubjects(student, student.form).filter((s) => s !== subject);
  saveStudents();
  renderMarksTable();
  renderReport();
  renderAnalysis();
  showSystemAlert(`${subject} removed from ${student.name}'s mastersheet & teacher account (historical marks preserved).`, "Removed From Subject");
}

function saveEditedStudentInfoRow(studentId) {
  const student = studentsData.find((s) => String(s.id) === String(studentId));
  if (!student) return;
  const nameInp = document.querySelector(`.edit-stu-name[data-id="${studentId}"]`);
  const sexSel = document.querySelector(`.edit-stu-sex[data-id="${studentId}"]`);
  const phoneInp = document.querySelector(`.edit-stu-phone[data-id="${studentId}"]`);
  if (nameInp && nameInp.value.trim()) student.name = nameInp.value.trim().toUpperCase();
  if (sexSel) student.gender = sexSel.value;
  if (phoneInp) student.phone = phoneInp.value.trim() || "-";
  saveStudents();
  renderMarksTable();
  populateReportStudents();
  renderAnalysis();
  showSystemAlert(`Updated ${student.name} in mastersheet.`, "Saved");
}

function onMarksFormChange() {
  const form = document.getElementById("marksFormSelect")?.value || "I";
  const newFormSel = document.getElementById("newStudentForm");
  if (newFormSel) { newFormSel.value = form; renderRegistrationSubjects(); }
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

  if (role === "academic" && masterSheetMode === "open") {
    const classList = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === selectedForm));
    if (masterOpenAction === "edit_info") {
      table.innerHTML = `
        <thead><tr><th>Student Name</th><th>Sex</th><th>Parent Phone Number</th><th>Save</th></tr></thead>
        <tbody>
          ${classList.length === 0 ? `<tr><td colspan="4">No students in Form ${selectedForm}.</td></tr>` : classList.map((stu) => `
            <tr>
              <td><input type="text" class="edit-stu-name" data-id="${stu.id}" value="${escapeHtml(stu.name)}" style="width:100%; padding:4px;" /></td>
              <td><select class="edit-stu-sex" data-id="${stu.id}"><option value="M" ${stu.gender !== "F" ? "selected" : ""}>M</option><option value="F" ${stu.gender === "F" ? "selected" : ""}>F</option></select></td>
              <td><input type="text" class="edit-stu-phone" data-id="${stu.id}" value="${escapeHtml(stu.phone || "")}" style="width:130px; padding:4px;" /></td>
              <td><button type="button" class="btn-sm btn-sms" onclick="saveEditedStudentInfoRow('${stu.id}')">Save</button></td>
            </tr>
          `).join("")}
        </tbody>
      `;
      return;
    }
    if (masterOpenAction === "delete_subject") {
      const subs = getAvailableSubjectsForForm(selectedForm, year);
      table.innerHTML = `
        <thead><tr><th>Student Name</th><th>Sex</th><th>Subject</th><th>Delete</th></tr></thead>
        <tbody>
          ${classList.length === 0 ? `<tr><td colspan="4">No students in Form ${selectedForm}.</td></tr>` : classList.map((stu) => {
            const sSubs = getStudentSubjects(stu, selectedForm, year);
            return `
              <tr>
                <td class="name-col">${escapeHtml(stu.name)}</td>
                <td>${escapeHtml(stu.gender || "M")}</td>
                <td><select id="delSubSel_${stu.id}">${(sSubs.length ? sSubs : subs).map((sub) => `<option value="${sub}">${sub}</option>`).join("")}</select></td>
                <td><button type="button" class="btn-sm btn-delete" onclick="deleteStudentFromSubjectKeepHistory('${stu.id}', document.getElementById('delSubSel_${stu.id}').value)">Delete</button></td>
              </tr>
            `;
          }).join("")}
        </tbody>
      `;
      return;
    }
    if (masterOpenAction === "delete_class") {
      table.innerHTML = `
        <thead><tr><th>Student Name</th><th>Sex</th><th>Parent Phone</th><th>Delete</th></tr></thead>
        <tbody>
          ${classList.length === 0 ? `<tr><td colspan="4">No students in Form ${selectedForm}.</td></tr>` : classList.map((stu) => `
            <tr>
              <td class="name-col">${escapeHtml(stu.name)}</td>
              <td>${escapeHtml(stu.gender || "M")}</td>
              <td>${escapeHtml(stu.phone || "-")}</td>
              <td><button type="button" class="btn-sm btn-delete" onclick="deleteStudent('${stu.id}')">Delete</button></td>
            </tr>
          `).join("")}
        </tbody>
      `;
      return;
    }
  }

  const availableSubs = getAvailableSubjectsForForm(selectedForm, year);
  const selectedTeacherSub = document.getElementById("teacherSubjectSelect")?.value || availableSubs[0];
  const displaySubjects = role === "subject_teacher" ? [selectedTeacherSub] : availableSubs;

  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => {
    if (s.form !== selectedForm) return false;
    if (role === "subject_teacher") return getStudentSubjects(s, selectedForm, year).includes(selectedTeacherSub);
    return true;
  }));

  const ranked = [...filtered].sort((a, b) => {
    if (role === "subject_teacher") {
      return Number(getStudentMarks(b, key)[selectedTeacherSub] ?? -1) - Number(getStudentMarks(a, key)[selectedTeacherSub] ?? -1);
    }
    return computeStudentSummary(b, key).avg - computeStudentSummary(a, key).avg;
  });

  const isSubTeacher = role === "subject_teacher";
  const showActionCol = role === "academic" && masterSheetMode === "delete_reg";

  let html = `
    <thead>
      <tr>
        <th style="${isSubTeacher ? "max-width:170px;" : ""}">Student Name</th>
        <th style="${isSubTeacher ? "width:48px;" : ""}">Sex</th>
        ${isSubTeacher ? "" : `<th>Parent Phone</th>`}
        ${displaySubjects.map((s) => `<th>${escapeHtml(s)}</th>`).join("")}
        ${isSubTeacher
          ? `<th style="width:58px;">Grade</th><th style="width:92px;">Remark</th><th style="width:66px;">Position</th>`
          : `<th>Average</th><th>Pts</th><th>Div</th><th>Position</th>${showActionCol ? `<th class="no-print">Action</th>` : ""}`}
      </tr>
    </thead>
    <tbody>
  `;

  if (!filtered.length) {
    const colCount = displaySubjects.length + (isSubTeacher ? 5 : (showActionCol ? 8 : 7));
    html += `<tr><td colspan="${colCount}">No students found for this selection.</td></tr>`;
  } else {
    filtered.forEach((student) => {
      const rawMarks = getStudentMarks(student, key);
      const approvedMarks = getApprovedMarksForStudent(student, key);
      const stuSubs = getStudentSubjects(student, selectedForm, year);
      const rank = ranked.findIndex((item) => item.id === student.id) + 1;
      let tailCells = "";
      if (isSubTeacher) {
        const rawVal = rawMarks[selectedTeacherSub];
        const info = getGradeInfo(rawVal, "en");
        const hasScore = rawVal !== null && rawVal !== undefined && rawVal !== "";
        tailCells = `
          <td><strong>${info.grade || "-"}</strong></td>
          <td>${hasScore ? info.remark : "-"}</td>
          <td><strong>${hasScore ? `${rank}/${filtered.length}` : "-"}</strong></td>
        `;
      } else {
        const sum = computeStudentSummary(student, key);
        tailCells = `
          <td><strong>${sum.count > 0 ? sum.avg.toFixed(1) : "0.0"}</strong></td>
          <td>${sum.count > 0 ? sum.pointsSum : ""}</td>
          <td class="div-badge">${sum.count > 0 ? sum.division : ""}</td>
          <td><strong>${sum.count > 0 ? `${rank}/${filtered.length}` : "-"}</strong></td>
          ${showActionCol ? `<td class="no-print"><button type="button" class="btn-sm btn-delete" onclick="deleteStudent('${student.id}')">Delete</button></td>` : ""}
        `;
      }
      html += `
        <tr>
          <td class="name-col" style="${isSubTeacher ? "max-width:170px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" : ""}">${escapeHtml(student.name)}</td>
          <td><strong>${escapeHtml(student.gender || "M")}</strong></td>
          ${isSubTeacher ? "" : `<td>${escapeHtml(student.phone)}</td>`}
          ${displaySubjects.map((sub) => {
            if (!stuSubs.includes(sub)) return `<td class="not-registered-cell">-</td>`;
            if (isSubTeacher) {
              const val = rawMarks[sub] ?? "";
              return `<td><input type="number" min="0" max="100" class="score-input" style="width:54px;" value="${val}" placeholder="-" onchange="updateStudentMark('${student.id}', '${escapeJsSingleQuote(sub)}', this.value)" /></td>`;
            }
            const isApp = isSubjectApprovedAndClean(student, sub, selectedForm, key);
            const isPending = Boolean(rec.dirtyMarksByStudent?.[String(student.id)]?.[sub]);
            if (!isApp) return `<td>${isPending ? `<span class="pending-pill">Pending</span>` : `<span style="color:#94a3b8;">-</span>`}</td>`;
            return `<td><strong>${approvedMarks[sub] ?? "-"}</strong></td>`;
          }).join("")}
          ${tailCells}
        </tr>
      `;
    });
  }
  html += `</tbody>`;
  table.innerHTML = html;
  if (subjectAnalysisVisible && isSubTeacher) renderSubjectResultAnalysis();
}

function updateStudentMark(studentId, subject, rawValue) {
  const student = studentsData.find((s) => String(s.id) === String(studentId));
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
  if (role === "subject_teacher") {
    if (String(prevScore) !== String(nextScore)) {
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
  studentsData.push({ id: `${Date.now()}_${Math.floor(Math.random() * 1000)}`, name, gender, form, phone, subjects, marksByKey: {}, archivedMarksByKey: {}, metaByKey: {} });
  saveStudents();
  document.getElementById("newStudentName").value = "";
  document.getElementById("newStudentPhone").value = "";
  pendingDuplicateStudent = null;
  populateRemoveSubjectStudents();
  renderMarksTable();
  populateReportStudents();
  renderAnalysis();
  renderSmsPanel();
}

function addStudent() {
  const nameInput = document.getElementById("newStudentName");
  const name = nameInput.value.trim().toUpperCase();
  if (!name) { showSystemAlert("Please enter student full name.", "Missing Name"); return; }
  const gender = document.getElementById("newStudentGender")?.value || "M";
  const form = document.getElementById("newStudentForm").value;
  const phone = document.getElementById("newStudentPhone").value.trim() || "-";
  const checkedSubs = Array.from(document.querySelectorAll(".reg-subject-chk:checked")).map((c) => c.value);
  const subjects = checkedSubs.length > 0 ? checkedSubs : getAvailableSubjectsForForm(form);
  const duplicateExists = studentsData.some((s) => s.form === form && String(s.name || "").trim().toUpperCase() === name);
  if (duplicateExists) {
    pendingDuplicateStudent = { name, gender, form, phone, subjects };
    showSystemModal({
      title: "Duplicate Student Name",
      message: "this name already register ,do you want to change",
      confirmText: "Yes",
      cancelText: "No",
      onConfirm: () => { nameInput.focus(); nameInput.select(); },
      onCancel: () => { if (pendingDuplicateStudent) finalizeStudentRegistration(pendingDuplicateStudent); }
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
      renderMarksTable();
      populateReportStudents();
      renderAnalysis();
      renderSmsPanel();
    }
  });
}

/* =========================================================================
   GRADES, DIVISIONS, REPORT & ANALYSIS (M THEN F, DARK BLUE GRADES)
   ========================================================================= */
function getGradeInfo(score, lang = "sw") {
  if (score === null || score === undefined || score === "" || Number.isNaN(Number(score))) return { grade: "", points: null, remark: "--/--" };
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
  const pointsSum = valid.slice(0, 7).reduce((sum, p) => sum + p, 0);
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
  let total = 0, count = 0;
  const pointsList = [];
  stuSubjects.forEach((sub) => {
    const val = marks[sub];
    if (val !== null && val !== undefined && val !== "" && !Number.isNaN(Number(val))) {
      total += Number(val); count += 1; pointsList.push(getGradeInfo(val).points);
    }
  });
  const avg = count > 0 ? total / count : 0;
  const { division, pointsSum } = computeDivision(pointsList);
  return { avg, avgRounded: Math.round(avg), division, pointsSum, count };
}

function getStudentMarks(student, key = getContextKey()) {
  if (!student.marksByKey) student.marksByKey = {};
  if (!student.marksByKey[key]) student.marksByKey[key] = {};
  return student.marksByKey[key];
}
function getStudentMeta(student, key = getContextKey()) {
  if (!student.metaByKey) student.metaByKey = {};
  if (!student.metaByKey[key]) student.metaByKey[key] = { behavior: {}, overallBehavior: "", fees: {}, classTeacherName: "", classComment: "", headComment: "" };
  return student.metaByKey[key];
}

function populateYears() {
  const yearSelect = document.getElementById("yearSelect");
  if (!yearSelect) return;
  const endYear = new Date().getFullYear() + YEARS_AHEAD;
  const opts = [];
  for (let y = START_YEAR; y <= endYear; y++) opts.push(`<option value="${y}"${y === DEFAULT_YEAR ? " selected" : ""}>${y}</option>`);
  yearSelect.innerHTML = opts.join("");
}

function switchTab(tabId) {
  const role = getEffectiveRole();
  const allowedTabs = ROLE_ALLOWED_TABS[role] || ["reportSection", "newsSection"];
  const targetTab = allowedTabs.includes(tabId) ? tabId : allowedTabs[0];
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
  document.getElementById(targetTab)?.classList.remove("hidden");
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === targetTab));
  if (targetTab === "newsSection") renderNewsSection();
  if (targetTab === "reportSection") { renderFormulaConfigUI(); populateReportStudents(); }
  if (targetTab === "marksSection") renderMarksTable();
  if (targetTab === "analysisSection") renderAnalysis();
  if (targetTab === "timetableSection") renderTimetables();
  if (targetTab === "smsSection") renderSmsPanel();
}

function renderFormulaConfigUI() {
  const box = document.getElementById("academicReportConfigBox");
  if (box) box.classList.toggle("hidden", getEffectiveRole() !== "academic");
  document.querySelectorAll(".mazoezi-chk").forEach((c) => { c.checked = reportFormula.mazoeziExams.includes(c.value); });
  const termSel = document.getElementById("termFinalExamSelect");
  if (termSel) termSel.value = reportFormula.termExam || "ANNUAL EXAM";
  const st = document.getElementById("formulaStatusText");
  if (st) st.innerHTML = `<strong>Current Formula:</strong> MAZOEZI = <strong>${reportFormula.mazoeziExams.join(" + ") || "None"}</strong> | MTIHANI WA MUHULA = <strong>${reportFormula.termExam}</strong>`;
}

function saveReportFormulaConfig() {
  reportFormula = {
    mazoeziExams: Array.from(document.querySelectorAll(".mazoezi-chk:checked")).map((c) => c.value),
    termExam: document.getElementById("termFinalExamSelect")?.value || "ANNUAL EXAM"
  };
  localStorage.setItem(FORMULA_KEY, JSON.stringify(reportFormula));
  scheduleTasCloudSync();
  renderFormulaConfigUI();
  renderReport();
  showSystemAlert("Term report formula saved.", "Formula Saved");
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

function handleLogoUpload(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = (ev) => { schoolSettings.logoDataUrl = ev.target.result; localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings)); scheduleTasCloudSync(); applyLogoAndSettings(); };
  r.readAsDataURL(f);
}
function handleSigUpload(e, k) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = (ev) => { schoolSettings[k] = ev.target.result; localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings)); scheduleTasCloudSync(); renderReport(); };
  r.readAsDataURL(f);
}
function handleClassSigUpload(e) {
  const f = e.target.files[0]; const form = document.getElementById("cfgSigClassSelect").value; if (!f) return;
  const r = new FileReader();
  r.onload = (ev) => { schoolSettings.classSigs[form] = ev.target.result; localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings)); scheduleTasCloudSync(); renderReport(); };
  r.readAsDataURL(f);
}
function setupSignatureCanvas(id) {
  const c = document.getElementById(id); if (!c) return;
  const ctx = c.getContext("2d"); ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.strokeStyle = "#0f172a";
  let drawing = false;
  const pos = (e) => { const rect = c.getBoundingClientRect(); const cx = e.touches ? e.touches[0].clientX : e.clientX; const cy = e.touches ? e.touches[0].clientY : e.clientY; return { x: cx - rect.left, y: cy - rect.top }; };
  c.addEventListener("mousedown", (e) => { drawing = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); });
  c.addEventListener("mousemove", (e) => { if (!drawing) return; e.preventDefault(); const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
  window.addEventListener("mouseup", () => { drawing = false; });
  c.addEventListener("touchstart", (e) => { drawing = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); }, { passive: false });
  c.addEventListener("touchmove", (e) => { if (!drawing) return; e.preventDefault(); const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); }, { passive: false });
  c.addEventListener("touchend", () => { drawing = false; });
}
function saveCanvasSig(cid, k) { const c = document.getElementById(cid); if (!c) return; schoolSettings[k] = c.toDataURL("image/png"); localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings)); scheduleTasCloudSync(); renderReport(); }
function clearCanvasSig(cid, k) { const c = document.getElementById(cid); if (!c) return; c.getContext("2d").clearRect(0, 0, c.width, c.height); schoolSettings[k] = ""; localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings)); scheduleTasCloudSync(); renderReport(); }
function saveClassCanvasSig() { const c = document.getElementById("classSigCanvas"); const form = document.getElementById("cfgSigClassSelect").value; if (!c) return; schoolSettings.classSigs[form] = c.toDataURL("image/png"); localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings)); scheduleTasCloudSync(); renderReport(); }
function clearClassCanvasSig() { const c = document.getElementById("classSigCanvas"); const form = document.getElementById("cfgSigClassSelect").value; if (!c) return; c.getContext("2d").clearRect(0, 0, c.width, c.height); schoolSettings.classSigs[form] = ""; localStorage.setItem(SETTINGS_KEY, JSON.stringify(schoolSettings)); scheduleTasCloudSync(); renderReport(); }
function previewClassSigStatus() { const c = document.getElementById("classSigCanvas"); if (c) c.getContext("2d").clearRect(0, 0, c.width, c.height); }

function applyLogoAndSettings() {
  const logoSrc = schoolSettings.logoDataUrl || "logo.png";
  ["authLogo", "navLogo", "repLogoLeft", "nbLogoLeft", "ttLogoLeft", "invigLogoLeft"].forEach((id) => {
    const el = document.getElementById(id); if (el) el.src = logoSrc;
  });
  if (document.getElementById("cfgHeadName")) document.getElementById("cfgHeadName").value = schoolSettings.headName || "";
  if (document.getElementById("cfgReportDate")) document.getElementById("cfgReportDate").value = schoolSettings.reportDate || "";
  if (document.getElementById("cfgOfficePhones")) document.getElementById("cfgOfficePhones").value = schoolSettings.officePhones || "";
  if (document.getElementById("cfgClosingNotice")) document.getElementById("cfgClosingNotice").value = schoolSettings.closingNotice || "";
  const ct = schoolSettings.classTeachers || {};
  if (document.getElementById("cfgClassTeacherI")) document.getElementById("cfgClassTeacherI").value = ct.I || "";
  if (document.getElementById("cfgClassTeacherII")) document.getElementById("cfgClassTeacherII").value = ct.II || "";
  if (document.getElementById("cfgClassTeacherIII")) document.getElementById("cfgClassTeacherIII").value = ct.III || "";
  if (document.getElementById("cfgClassTeacherIV")) document.getElementById("cfgClassTeacherIV").value = ct.IV || "";
}

function populateReportStudents() {
  const formSel = document.getElementById("reportFormSelect");
  const stuSel = document.getElementById("reportStudentSelect");
  if (!formSel || !stuSel) return;
  const prev = stuSel.value;
  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formSel.value));
  stuSel.innerHTML = filtered.length ? filtered.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("") : `<option value="">-- No student --</option>`;
  if (prev && filtered.some((s) => String(s.id) === String(prev))) stuSel.value = prev;
  renderAccountantClassTable();
  renderClassTeacherMetaTable();
  renderReport();
}

function renderAccountantClassTable() {
  const box = document.getElementById("accountantFeesBox");
  const table = document.getElementById("accountantClassTable");
  if (!box || !table) return;
  if (getEffectiveRole() !== "accountant") { box.classList.add("hidden"); return; }
  box.classList.remove("hidden");
  const formVal = document.getElementById("accountantFormSelect")?.value || "I";
  const key = getContextKey();
  const list = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formVal));
  table.innerHTML = `<thead><tr><th>Student Name</th>${FEE_ITEMS.map((f) => `<th>${f}</th>`).join("")}</tr></thead><tbody>${
    list.map((stu) => {
      const meta = getStudentMeta(stu, key);
      return `<tr><td class="name-col">${escapeHtml(stu.name)}</td>${FEE_ITEMS.map((item) => `<td><input type="text" class="acc-fee-inp" data-stu-id="${stu.id}" data-fee-item="${item}" value="${escapeHtml(meta.fees[item] || "")}" style="width:75px; padding:4px;" /></td>`).join("")}</tr>`;
    }).join("")
  }</tbody>`;
}
function saveAccountantClassTable() {
  const key = getContextKey();
  document.querySelectorAll("#accountantClassTable .acc-fee-inp").forEach((inp) => {
    const stu = studentsData.find((s) => String(s.id) === inp.getAttribute("data-stu-id"));
    if (stu) getStudentMeta(stu, key).fees[inp.getAttribute("data-fee-item")] = inp.value.trim();
  });
  saveStudents(); renderReport(); showSystemAlert("Class contributions & debts saved!", "Saved");
}
function renderAccountantFeesPanel(stu) {
  const box = document.getElementById("accountantFeesBox");
  const wrap = document.getElementById("accountantFeesInputs");
  if (!box || !wrap || getEffectiveRole() !== "accountant") return;
  const meta = stu ? getStudentMeta(stu) : { fees: {} };
  wrap.innerHTML = FEE_ITEMS.map((item) => `<span><strong>${item}</strong></span><input type="text" data-acc-fee="${item}" value="${escapeHtml(meta.fees[item] || "")}" />`).join("");
}
function saveAccountantFees() {
  const stu = studentsData.find((s) => String(s.id) === (document.getElementById("reportStudentSelect")?.value || ""));
  if (!stu) return;
  const meta = getStudentMeta(stu);
  document.querySelectorAll("#accountantFeesInputs [data-acc-fee]").forEach((inp) => { meta.fees[inp.getAttribute("data-acc-fee")] = inp.value.trim(); });
  saveStudents(); renderAccountantClassTable(); renderReport();
}
function renderClassTeacherMetaTable() {
  const box = document.getElementById("classTeacherClassBox");
  const table = document.getElementById("classTeacherMetaTable");
  if (!box || !table) return;
  if (getEffectiveRole() !== "class_teacher") { box.classList.add("hidden"); return; }
  box.classList.remove("hidden");
  const formVal = currentUser?.assignedClass || document.getElementById("classMetaFormSelect")?.value || "I";
  const key = getContextKey();
  const list = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === formVal));
  table.innerHTML = `<thead><tr><th>Student Name</th><th>Tabia</th><th>Maoni</th><th>Jina/Sahihi</th></tr></thead><tbody>${
    list.map((stu) => {
      const meta = getStudentMeta(stu, key);
      return `<tr><td class="name-col">${escapeHtml(stu.name)}</td><td><input type="text" class="ct-beh-inp" data-stu-id="${stu.id}" value="${escapeHtml(meta.overallBehavior || "")}" /></td><td><input type="text" class="ct-com-inp" data-stu-id="${stu.id}" value="${escapeHtml(meta.classComment || "")}" /></td><td><input type="text" class="ct-sig-inp" data-stu-id="${stu.id}" value="${escapeHtml(meta.classTeacherName || "")}" /></td></tr>`;
    }).join("")
  }</tbody>`;
}
function saveClassTeacherMetaTable() {
  const key = getContextKey();
  document.querySelectorAll("#classTeacherMetaTable tbody tr").forEach((tr) => {
    const behInp = tr.querySelector(".ct-beh-inp"); if (!behInp) return;
    const stu = studentsData.find((s) => String(s.id) === behInp.getAttribute("data-stu-id"));
    if (stu) {
      const meta = getStudentMeta(stu, key);
      meta.overallBehavior = behInp.value.trim();
      meta.classComment = tr.querySelector(".ct-com-inp")?.value.trim() || "";
      meta.classTeacherName = tr.querySelector(".ct-sig-inp")?.value.trim() || "";
    }
  });
  saveStudents(); renderReport(); showSystemAlert("Saved!", "Saved");
}
function renderMetaEditor(stu) {
  const beh = document.getElementById("behaviorInputs");
  const fees = document.getElementById("feesInputs");
  if (!beh || !fees || !stu) return;
  const meta = getStudentMeta(stu);
  beh.innerHTML = BEHAVIOR_ITEMS.map((item) => `<span>${item}</span><input type="text" value="${escapeHtml(meta.behavior[item] || "")}" onchange="updateMetaField('behavior','${item}',this.value)" />`).join("");
  fees.innerHTML = FEE_ITEMS.map((item) => `<span>${item}</span><input type="text" value="${escapeHtml(meta.fees[item] || "")}" onchange="updateMetaField('fees','${item}',this.value)" />`).join("");
  document.getElementById("inpClassTeacherName").value = meta.classTeacherName || "";
  document.getElementById("inpClassComment").value = meta.classComment || "";
  document.getElementById("inpHeadComment").value = meta.headComment || "";
}
function updateMetaField(g, f, v) {
  const stu = studentsData.find((s) => String(s.id) === document.getElementById("reportStudentSelect").value);
  if (!stu) return;
  getStudentMeta(stu)[g][f] = v.trim();
  saveStudents(); renderReport();
}
function saveStudentMeta() {
  const stu = studentsData.find((s) => String(s.id) === document.getElementById("reportStudentSelect").value);
  if (!stu) return;
  const meta = getStudentMeta(stu);
  meta.classTeacherName = document.getElementById("inpClassTeacherName").value.trim();
  meta.classComment = document.getElementById("inpClassComment").value.trim();
  meta.headComment = document.getElementById("inpHeadComment").value.trim();
  saveStudents(); renderReport();
}

function renderReport() {
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const form = document.getElementById("reportFormSelect")?.value || "I";
  const stuId = document.getElementById("reportStudentSelect")?.value || "";
  const stu = studentsData.find((s) => String(s.id) === String(stuId)) || null;
  renderMetaEditor(stu);
  renderAccountantFeesPanel(stu);
  const sameForm = studentsData.filter((s) => s.form === form);
  const key = getContextKey();
  const ranked = [...sameForm].sort((a, b) => computeStudentSummary(b, key).avg - computeStudentSummary(a, key).avg);
  const singleSheet = document.getElementById("printableReport");
  if (!singleSheet) return;
  const logoSrc = schoolSettings.logoDataUrl || "logo.png";
  const subs = getAvailableSubjectsForForm(form, year);
  const meta = stu ? getStudentMeta(stu, key) : { behavior: {}, fees: {} };
  const summary = stu ? computeStudentSummary(stu, key) : { division: "", pointsSum: "", count: 0, avg: 0 };
  const pos = stu ? ranked.findIndex((s) => s.id === stu.id) + 1 : "";
  const marks = stu ? getApprovedMarksForStudent(stu, key) : {};

  if (document.getElementById("repLogoLeft")) document.getElementById("repLogoLeft").src = logoSrc;
  if (document.getElementById("repTermYear")) document.getElementById("repTermYear").textContent = `${term} YA MWAKA ${year}`;
  if (document.getElementById("repDateCell")) document.getElementById("repDateCell").textContent = schoolSettings.reportDate || "";
  if (document.getElementById("repStudentName")) document.getElementById("repStudentName").textContent = stu?.name || "";
  if (document.getElementById("repStudentForm")) document.getElementById("repStudentForm").textContent = form;
  if (document.getElementById("repPos")) document.getElementById("repPos").textContent = summary.count > 0 ? pos : "";
  if (document.getElementById("repOutOf")) document.getElementById("repOutOf").textContent = sameForm.length || "";
  if (document.getElementById("repDiv")) document.getElementById("repDiv").textContent = summary.count > 0 ? summary.division : "";
  if (document.getElementById("repPts")) document.getElementById("repPts").textContent = summary.count > 0 ? summary.pointsSum : "";
  if (document.getElementById("repClassComment")) document.getElementById("repClassComment").textContent = meta.classComment || "";
  if (document.getElementById("repClassTeacher")) document.getElementById("repClassTeacher").textContent = meta.classTeacherName || schoolSettings.classTeachers?.[form] || "";
  if (document.getElementById("repHeadComment")) document.getElementById("repHeadComment").textContent = meta.headComment || "";
  if (document.getElementById("repHeadMaster")) document.getElementById("repHeadMaster").textContent = schoolSettings.headName || "";
  if (document.getElementById("repPhonesText")) document.getElementById("repPhonesText").textContent = `Imetolewa na ofisi ya taaluma simu namba ${schoolSettings.officePhones || ""}`;
  if (document.getElementById("repClosingText")) document.getElementById("repClosingText").textContent = schoolSettings.closingNotice || "";

  const tbody = document.getElementById("repSubjectsBody");
  if (tbody) {
    tbody.innerHTML = subs.map((sub) => {
      const v = marks[sub];
      const hasVal = v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v));
      const info = hasVal ? getGradeInfo(Number(v), "sw") : { grade: "", remark: "--/--" };
      return `<tr><td>${sub}</td><td></td><td></td><td></td><td></td><td style="text-align:center;">${hasVal ? Number(v) : ""}</td><td style="text-align:center; font-weight:bold;">${info.grade}</td><td style="text-align:center;">${hasVal ? info.grade : "--/--"}</td><td>${info.remark}</td></tr>`;
    }).join("");
  }
  const behBody = document.getElementById("repBehaviorBody");
  if (behBody) behBody.innerHTML = `<tbody>${BEHAVIOR_ITEMS.map((b) => `<tr><td>${b}</td><td style="width:34px; text-align:center;">${escapeHtml(meta.behavior[b] || "")}</td></tr>`).join("")}</tbody>`;
  const feeBody = document.getElementById("repFeesBody");
  if (feeBody) feeBody.innerHTML = `<tbody>${FEE_ITEMS.map((f) => `<tr><td>${f}</td><td style="width:65px; text-align:right;">${escapeHtml(meta.fees[f] || "")}</td></tr>`).join("")}</tbody>`;
}

function printWholeClassReports() { window.print(); }

function getFilteredAnalysisStudents() {
  const role = getEffectiveRole();
  const formSel = document.getElementById("analysisFormSelect");
  const filterSel = document.getElementById("analysisFilterSelect");
  let selectedForm = formSel ? formSel.value : "ALL";
  if (role === "class_teacher" && currentUser?.assignedClass) { selectedForm = currentUser.assignedClass; if (formSel) formSel.value = selectedForm; }
  const selectedFilter = filterSel ? filterSel.value : "ALL";
  const key = getContextKey();
  const baseList = sortStudentsFemaleThenMaleAZ(selectedForm === "ALL" ? [...studentsData] : studentsData.filter((s) => s.form === selectedForm));
  const ranked = baseList.map((stu) => ({ student: stu, summary: computeStudentSummary(stu, key) })).sort((a, b) => b.summary.avg - a.summary.avg);
  const filtered = ranked.filter(({ summary }) => {
    if (selectedFilter === "PASSED") return ["I", "II", "III", "IV"].includes(summary.division);
    if (selectedFilter === "DIV_1_3") return ["I", "II", "III"].includes(summary.division);
    if (selectedFilter === "FAILED") return summary.count > 0 && summary.division === "0";
    return true;
  });
  return { selectedForm, baseList, ranked, filtered, key };
}

function pointsFromScore(score) {
  const s = Number(score);
  if (s >= 75) return 1; if (s >= 65) return 2; if (s >= 45) return 3; if (s >= 30) return 4; return 5;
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
  let sat = 0, passed = 0, totalGradePoints = 0, totalSubjectEntries = 0;
  const divCounts = { I: 0, II: 0, III: 0, IV: 0, "0": 0 };
  list.forEach((stu) => {
    const stuSubjects = getStudentSubjects(stu, stu.form, year);
    const marks = getApprovedMarksForStudent(stu, key);
    const sum = computeStudentSummary(stu, key);
    const satCount = stuSubjects.filter((sub) => marks[sub] !== null && marks[sub] !== undefined && marks[sub] !== "").length;
    if (satCount > 0) {
      sat += 1;
      if (divCounts[sum.division] !== undefined) divCounts[sum.division] += 1;
      if (["I", "II", "III", "IV"].includes(sum.division)) passed += 1;
      stuSubjects.forEach((sub) => {
        const v = marks[sub];
        if (v !== null && v !== undefined && v !== "") { totalGradePoints += pointsFromScore(v); totalSubjectEntries += 1; }
      });
    }
  });
  return { regist: list.length, absent: 0, sat, withheld: 0, noCa: 0, clean: sat, passed, divCounts, gpa: totalSubjectEntries > 0 ? totalGradePoints / totalSubjectEntries : null };
}

function renderNoticeboard(selectedForm, baseList, ranked, filtered, key) {
  const year = document.getElementById("yearSelect").value;
  const term = document.getElementById("termSelect").value;
  const exam = document.getElementById("examSelect").value;
  const activeForm = selectedForm === "ALL" ? (document.getElementById("marksFormSelect")?.value || "I") : selectedForm;
  if (document.getElementById("nbFormHeading")) document.getElementById("nbFormHeading").textContent = `FORM ${activeForm}`;
  if (document.getElementById("nbExamHeading")) document.getElementById("nbExamHeading").textContent = `${exam} — ${term} (${year})`;

  const mList = baseList.filter((s) => (s.gender || "M") === "M");
  const fList = baseList.filter((s) => s.gender === "F");
  const countDivs = (arr) => { const c = { I: 0, II: 0, III: 0, IV: 0, "0": 0 }; arr.forEach((stu) => { const d = computeStudentSummary(stu, key).division; if (c[d] !== undefined) c[d] += 1; }); return c; };
  const mDiv = countDivs(mList), fDiv = countDivs(fList);
  const tDiv = { I: mDiv.I + fDiv.I, II: mDiv.II + fDiv.II, III: mDiv.III + fDiv.III, IV: mDiv.IV + fDiv.IV, "0": mDiv["0"] + fDiv["0"] };

  const nbDivTable = document.getElementById("nbDivisionSummaryTable");
  if (nbDivTable) {
    nbDivTable.innerHTML = `
      <thead><tr><th>SEX</th><th>I</th><th>II</th><th>III</th><th>IV</th><th>0</th></tr></thead>
      <tbody>
        <tr><td><strong>M</strong></td><td>${mDiv.I}</td><td>${mDiv.II}</td><td>${mDiv.III}</td><td>${mDiv.IV}</td><td>${mDiv["0"]}</td></tr>
        <tr><td><strong>F</strong></td><td>${fDiv.I}</td><td>${fDiv.II}</td><td>${fDiv.III}</td><td>${fDiv.IV}</td><td>${fDiv["0"]}</td></tr>
        <tr class="nb-total-row"><td><strong>T</strong></td><td><strong>${tDiv.I}</strong></td><td><strong>${tDiv.II}</strong></td><td><strong>${tDiv.III}</strong></td><td><strong>${tDiv.IV}</strong></td><td><strong>${tDiv["0"]}</strong></td></tr>
      </tbody>
    `;
  }

  const nbStuTable = document.getElementById("nbStudentsTable");
  if (nbStuTable) {
    const rowsHtml = filtered.length === 0
      ? `<tr><td colspan="6" style="text-align:center;">No approved student results available for this selection.</td></tr>`
      : filtered.map(({ student, summary }) => {
        const pos = ranked.findIndex((x) => x.student.id === student.id) + 1;
        const marks = getApprovedMarksForStudent(student, key);
        const stuSubs = getStudentSubjects(student, student.form, year);
        const detailHtml = stuSubs.map((sub) => {
          const val = marks[sub];
          if (val === null || val === undefined || val === "") return `<span style="color:#0f172a;">${sub} - '-'</span>`;
          const g = getGradeInfo(Number(val)).grade;
          return `<span style="color:#0f172a;">${sub} -</span> <strong style="color:#1e3a8a;">'${g}'</strong>`;
        }).join(" ");
        return `
          <tr>
            <td class="nb-name-cell">${escapeHtml(student.name)}</td>
            <td style="text-align:center;"><strong>${escapeHtml(student.gender || "M")}</strong></td>
            <td style="text-align:center;"><strong>${summary.count > 0 ? summary.pointsSum : "-"}</strong></td>
            <td style="text-align:center;"><strong>${summary.count > 0 ? summary.division : "-"}</strong></td>
            <td style="text-align:center;"><strong>${summary.count > 0 ? `${pos}/${ranked.length}` : "-"}</strong></td>
            <td class="nb-detail-cell detailed-subjects-cell">${detailHtml}</td>
          </tr>
        `;
      }).join("");
    nbStuTable.innerHTML = `<thead><tr><th style="text-align:left;">NAME OF STUDENT</th><th>SEX</th><th>PTS</th><th>DIV</th><th>POSITION</th><th style="text-align:left;">DETAILED SUBJECTS</th></tr></thead><tbody>${rowsHtml}</tbody>`;
  }
}

function drawGradesChart(gradeTotals) {
  const canvas = document.getElementById("gradesChartCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const width = canvas.width, height = canvas.height;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, width, height);
  const labels = ["A", "B", "C", "D", "F"];
  const values = labels.map((g) => gradeTotals[g] || 0);
  const colors = ["#047857", "#059669", "#1d4ed8", "#d97706", "#dc2626"];
  const maxVal = Math.max(1, ...values);
  const padLeft = 56, padTop = 34, padBottom = 34, plotW = width - padLeft - 20, plotH = height - padTop - padBottom;
  ctx.fillStyle = "#0f172a"; ctx.font = "bold 11px Arial";
  ctx.fillText("Key: Grades A–F", width - 115, 16);
  ctx.fillText("Number of Students", 8, 16);
  ctx.strokeStyle = "#475569"; ctx.beginPath(); ctx.moveTo(padLeft, padTop); ctx.lineTo(padLeft, padTop + plotH); ctx.lineTo(padLeft + plotW, padTop + plotH); ctx.stroke();
  const barGap = 18, barWidth = Math.max(24, (plotW - barGap * (labels.length + 1)) / labels.length);
  labels.forEach((lbl, idx) => {
    const val = values[idx], barH = (val / maxVal) * (plotH - 10);
    const x = padLeft + barGap + idx * (barWidth + barGap), y = padTop + plotH - barH;
    ctx.fillStyle = colors[idx]; ctx.fillRect(x, y, barWidth, barH);
    ctx.fillStyle = "#0f172a"; ctx.textAlign = "center";
    ctx.fillText(String(val), x + barWidth / 2, y - 4);
    ctx.fillText(lbl, x + barWidth / 2, padTop + plotH + 16);
  });
  ctx.textAlign = "left";
}

function renderAnalysis() {
  const role = getEffectiveRole();
  const year = document.getElementById("yearSelect").value;
  const { selectedForm, baseList, ranked, filtered, key } = getFilteredAnalysisStudents();
  const btnSendHos = document.getElementById("btnSendAnalysisToHos");
  if (btnSendHos) btnSendHos.classList.toggle("hidden", role !== "academic");
  renderNoticeboard(selectedForm, baseList, ranked, filtered, key);

  const overall = computeGroupStats(baseList, key);
  const comp = getGpaCompetency(overall.gpa);
  if (document.getElementById("anaTotalPassed")) document.getElementById("anaTotalPassed").textContent = String(overall.passed);
  if (document.getElementById("anaClassGpa")) document.getElementById("anaClassGpa").innerHTML = overall.gpa !== null ? `${overall.gpa.toFixed(4)} <span class="${comp.cls}">${comp.label}</span>` : "0.0000";

  const divTable = document.getElementById("divisionTable");
  if (divTable) {
    divTable.innerHTML = `<thead><tr><th>REGIST</th><th>SAT</th><th>DIV I</th><th>DIV II</th><th>DIV III</th><th>DIV IV</th><th>DIV 0</th></tr></thead><tbody><tr><td><strong>${overall.regist}</strong></td><td><strong>${overall.sat}</strong></td><td>${overall.divCounts.I}</td><td>${overall.divCounts.II}</td><td>${overall.divCounts.III}</td><td>${overall.divCounts.IV}</td><td>${overall.divCounts["0"]}</td></tr></tbody>`;
  }

  const genderTable = document.getElementById("genderPerformanceTable");
  if (genderTable) {
    const mStats = computeGroupStats(baseList.filter((s) => (s.gender || "M") === "M"), key);
    const fStats = computeGroupStats(baseList.filter((s) => s.gender === "F"), key);
    genderTable.innerHTML = `<thead><tr><th>SEX</th><th>REGIST</th><th>SAT</th><th>PASSED</th><th>DIV I</th><th>DIV II</th><th>DIV III</th><th>DIV IV</th><th>DIV 0</th><th>GPA</th></tr></thead><tbody>
      <tr><td><strong>M</strong></td><td>${mStats.regist}</td><td>${mStats.sat}</td><td><strong>${mStats.passed}</strong></td><td>${mStats.divCounts.I}</td><td>${mStats.divCounts.II}</td><td>${mStats.divCounts.III}</td><td>${mStats.divCounts.IV}</td><td>${mStats.divCounts["0"]}</td><td>${mStats.gpa !== null ? mStats.gpa.toFixed(4) : "-"}</td></tr>
      <tr><td><strong>F</strong></td><td>${fStats.regist}</td><td>${fStats.sat}</td><td><strong>${fStats.passed}</strong></td><td>${fStats.divCounts.I}</td><td>${fStats.divCounts.II}</td><td>${fStats.divCounts.III}</td><td>${fStats.divCounts.IV}</td><td>${fStats.divCounts["0"]}</td><td>${fStats.gpa !== null ? fStats.gpa.toFixed(4) : "-"}</td></tr>
    </tbody>`;
  }

  const subTable = document.getElementById("subjectAnalysisTable");
  const allGradeTotals = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  if (subTable) {
    const registeredSubsSet = new Set();
    baseList.forEach((stu) => getStudentSubjects(stu, stu.form, year).forEach((s) => registeredSubsSet.add(s)));
    const analysisSubjects = selectedForm !== "ALL"
      ? getAvailableSubjectsForForm(selectedForm, year).filter((s) => registeredSubsSet.has(s))
      : Array.from(registeredSubsSet);

    subTable.innerHTML = `<thead><tr><th>CODE</th><th style="text-align:left;">SUBJECT NAME</th><th>REG</th><th>SAT</th><th>PASS</th><th>GPA</th></tr></thead><tbody>${
      analysisSubjects.map((sub, idx) => {
        let reg = 0, sat = 0, passSub = 0, ptsSum = 0;
        baseList.forEach((stu) => {
          if (!getStudentSubjects(stu, stu.form, year).includes(sub)) return;
          reg += 1;
          const v = getApprovedMarksForStudent(stu, key)[sub];
          if (v !== null && v !== undefined && v !== "") {
            const num = Number(v); const info = getGradeInfo(num); sat += 1; ptsSum += pointsFromScore(num);
            allGradeTotals[info.grade] = (allGradeTotals[info.grade] || 0) + 1;
            if (num >= 30) passSub += 1;
          }
        });
        return `<tr><td>${getSubjectCode(sub, idx)}</td><td class="name-col">${escapeHtml(sub)}</td><td>${reg}</td><td>${sat}</td><td><strong>${passSub}</strong></td><td><strong>${sat > 0 ? (ptsSum / sat).toFixed(4) : "-"}</strong></td></tr>`;
      }).join("")
    }</tbody>`;
  }
  drawGradesChart(allGradeTotals);
}

function exportAnalysisCSV() {
  const { filtered, ranked, key } = getFilteredAnalysisStudents();
  const rows = [["Position", "Student Name", "Sex", "Form", "Average", "Points", "Division"].join(",")];
  filtered.forEach(({ student, summary }) => {
    const pos = ranked.findIndex((x) => x.student.id === student.id) + 1;
    rows.push([pos, `"${student.name}"`, student.gender || "M", `Form ${student.form}`, summary.avg.toFixed(1), summary.pointsSum, summary.division].join(","));
  });
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "Tambarare_Analysis.csv"; a.click();
}

/* =========================================================================
   TIMETABLE & PDF EXPORT (EXAMINATION + INVIGILATION)
   ========================================================================= */
function switchTimetableMode(mode) {
  if (getEffectiveRole() !== "academic") return;
  activeTimetableMode = mode === "invigilation" ? "invigilation" : "exam";
  document.getElementById("examTimetablePanel")?.classList.toggle("hidden", activeTimetableMode !== "exam");
  document.getElementById("invigilationTimetablePanel")?.classList.toggle("hidden", activeTimetableMode !== "invigilation");
  renderTimetables();
}

function toggleWholeSchoolTimetable(checked) {
  document.querySelectorAll(".tt-class-chk").forEach((c) => { c.checked = checked; });
  syncExamTimetableHeader();
}

function getSelectedTimetableClasses() {
  const whole = document.getElementById("ttWholeSchoolChk")?.checked;
  if (whole) return ["I", "II", "III", "IV"];
  return Array.from(document.querySelectorAll(".tt-class-chk:checked")).map((c) => c.value);
}

function formatClassesHeading(classes) {
  if (!classes || classes.length === 0) return "FORM I";
  if (classes.length === 4) return "FORM I – IV";
  if (classes.length === 2) return `FORM ${classes[0]} & ${classes[1]}`;
  return `FORM ${classes.join(", ")}`;
}

function syncExamTimetableHeader() {
  const examType = document.getElementById("ttExamTypeSelect")?.value || "TERMINAL EXAM";
  const classes = getSelectedTimetableClasses();
  if (document.getElementById("ttExamHeading")) document.getElementById("ttExamHeading").textContent = `${examType} TIME TABLE`;
  if (document.getElementById("ttFormHeading")) document.getElementById("ttFormHeading").textContent = formatClassesHeading(classes);
}

function openAddExamTimetableSubject() {
  const morningOn = document.getElementById("ttMorningSessionChk")?.checked;
  const afternoonOn = document.getElementById("ttAfternoonSessionChk")?.checked;
  const sessionLabel = morningOn && !afternoonOn ? "Morning Session (08:00 – 11:00 AM)" : (!morningOn && afternoonOn ? "Afternoon Session (14:00 – 17:00 PM)" : "Choose Session");
  showSystemAlert(`Session: ${sessionLabel}. Tick subjects in the checklist below (1st ticked = Morning Session, 2nd ticked = Afternoon Session).`, "Choose Session & Subject");
}

function onTimetableDaySelected() {
  const dayVal = document.getElementById("ttDaySelect")?.value || "";
  const badge = document.getElementById("ttSelectedDayBadge");
  const checklist = document.getElementById("ttSubjectsChecklist");
  if (!dayVal) {
    if (badge) { badge.textContent = "Select Day First"; badge.className = "pending-pill"; }
    if (checklist) checklist.innerHTML = "";
    return;
  }
  if (badge) { badge.textContent = `${dayVal} (1st=Morning, 2nd=Afternoon)`; badge.className = "approved-pill"; }
  const subs = getAllKnownSubjects();
  if (checklist) {
    checklist.innerHTML = subs.map((sub) => `<label class="reg-sub-item"><input type="checkbox" class="tt-day-subject-chk" value="${escapeHtml(sub)}" onchange="handleTimetableSubjectCheck(this)" /><span>${escapeHtml(sub)}</span></label>`).join("");
  }
}

function handleTimetableSubjectCheck(chkEl) {
  const checked = Array.from(document.querySelectorAll(".tt-day-subject-chk:checked"));
  if (checked.length > 2) { chkEl.checked = false; showSystemAlert("Maximum 2 subjects per day.", "Limit Reached"); return; }
  const inp = document.getElementById("ttSubjectInput");
  if (inp) inp.value = checked.map((c) => c.value).join(", ");
}

function clearExamTimetableForm() {
  editingExamSlotIndex = -1;
  ["ttDaySelect", "ttDateInput", "ttVenueInput", "ttSubjectInput"].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
  onTimetableDaySelected();
}

function getActiveTimetableRecord(forceCreate = true) {
  const key = getContextKey();
  const [year, term, exam] = key.split("|");
  if (!timetableStore.byContext[key] && forceCreate) {
    timetableStore.byContext[key] = {
      examType: exam, term, year,
      classes: ["I", "II", "III", "IV"],
      examScheduleRows: [],
      invigilationRows: []
    };
    saveTimetableStore();
  }
  return timetableStore.byContext[key] || null;
}

function addOrUpdateExamTimetableSlot() {
  if (getEffectiveRole() !== "academic") return;
  const dayVal = (document.getElementById("ttDaySelect")?.value || "").toUpperCase();
  if (!dayVal) return;
  const checkedSubs = Array.from(document.querySelectorAll(".tt-day-subject-chk:checked")).map((c) => c.value);
  const typedSubs = (document.getElementById("ttSubjectInput")?.value || "").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
  const chosen = (checkedSubs.length > 0 ? checkedSubs : typedSubs).slice(0, 2);
  const morningSub = chosen[0] || "-";
  const afternoonSub = chosen[1] || "-";
  const morningEnabled = document.getElementById("ttMorningSessionChk")?.checked !== false;
  const afternoonEnabled = Boolean(document.getElementById("ttAfternoonSessionChk")?.checked);
  const dateVal = document.getElementById("ttDateInput")?.value || "";
  const classes = getSelectedTimetableClasses();
  const examType = document.getElementById("ttExamTypeSelect")?.value || "TERMINAL EXAM";

  const rec = getActiveTimetableRecord(true);
  rec.classes = classes;
  rec.examType = examType;
  const slot = {
    day: dayVal,
    date: dateVal,
    morning: morningEnabled ? morningSub : "-",
    afternoon: afternoonEnabled ? afternoonSub : "-"
  };
  const idx = rec.examScheduleRows.findIndex((r) => String(r.day).toUpperCase() === dayVal);
  if (idx >= 0) rec.examScheduleRows[idx] = slot;
  else rec.examScheduleRows.push(slot);
  saveTimetableStore();
  renderTimetables();
}

function saveExamTimetable() {
  if (getEffectiveRole() !== "academic") return;
  const rec = getActiveTimetableRecord(true);
  rec.classes = getSelectedTimetableClasses();
  rec.examType = document.getElementById("ttExamTypeSelect")?.value || rec.examType;
  saveTimetableStore();
  renderTimetables();
  showSystemAlert("Examination TimeTable saved!", "Saved");
}

function downloadTimetablePdf(title, subtitle, headers, rows) {
  const jsPDFCtor = window.jspdf?.jsPDF;
  if (jsPDFCtor) {
    const doc = new jsPDFCtor({ orientation: "landscape", unit: "pt", format: "a4" });
    doc.setFontSize(14);
    doc.text("TAMBARARE SECONDARY SCHOOL", 40, 38);
    doc.setFontSize(11);
    doc.text(`${title} — ${subtitle}`, 40, 56);
    let y = 84;
    const colW = (doc.internal.pageSize.getWidth() - 80) / headers.length;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    headers.forEach((h, i) => doc.text(String(h), 40 + i * colW, y));
    y += 18;
    doc.setFont("helvetica", "normal");
    rows.forEach((row) => {
      if (y > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); y = 44; }
      row.forEach((cell, i) => doc.text(String(cell ?? "").slice(0, 36), 40 + i * colW, y));
      y += 16;
    });
    doc.save(`${title.replace(/\s+/g, "_")}.pdf`);
    return;
  }
  window.print();
}

function downloadExamTimetable() {
  const rec = getActiveTimetableRecord(true);
  const classesLabel = formatClassesHeading(rec.classes || ["I", "II", "III", "IV"]);
  downloadTimetablePdf(
    "EXAMINATION TIMETABLE",
    `${rec.examType} (${classesLabel})`,
    ["DAY", "DATE", "MORNING SESSION", "AFTERNOON SESSION"],
    (rec.examScheduleRows || []).map((r) => [r.day, r.date || "-", r.morning || "-", r.afternoon || "-"])
  );
}

function getInvigilatorPool() {
  const set = new Set();
  (registeredInvigilators || []).forEach((n) => { if (n) set.add(String(n).trim().toUpperCase()); });
  (staffUsers || []).forEach((u) => { if (u?.fullName) set.add(String(u.fullName).trim().toUpperCase()); });
  return Array.from(set);
}

function registerInvigilator() {
  if (getEffectiveRole() !== "academic") return;
  const inp = document.getElementById("invigilatorNameInput");
  const name = (inp?.value || "").trim().toUpperCase();
  if (!name) return;
  if (!registeredInvigilators.includes(name)) { registeredInvigilators.push(name); saveRegisteredInvigilators(); }
  if (inp) inp.value = "";
  renderRegisteredInvigilatorsList();
}

function deleteSelectedInvigilator() {
  if (getEffectiveRole() !== "academic") return;
  const inp = document.getElementById("invigilatorNameInput");
  const name = (inp?.value || "").trim().toUpperCase();
  if (!name) { showSystemAlert("Enter or type the teacher's name to delete.", "Delete Teacher"); return; }
  registeredInvigilators = registeredInvigilators.filter((n) => n !== name);
  saveRegisteredInvigilators();
  if (inp) inp.value = "";
  renderRegisteredInvigilatorsList();
  renderTimetables();
}

function renderRegisteredInvigilatorsList() {
  const box = document.getElementById("registeredInvigilatorsList");
  if (!box) return;
  const pool = getInvigilatorPool();
  box.innerHTML = pool.length ? pool.map((t) => `<span class="approved-pill" style="cursor:pointer;" onclick="document.getElementById('invigilatorNameInput').value='${escapeJsSingleQuote(t)}'">${escapeHtml(t)}</span>`).join("") : `<span class="muted">No invigilators registered yet.</span>`;
}

function handleInvigExamTimetableUpload(e) { /* preserved */ }

function generateInvigilationTimeTable() {
  if (getEffectiveRole() !== "academic") return;
  const rec = getActiveTimetableRecord(true);
  const pool = getInvigilatorPool();
  if (!pool.length) { showSystemAlert("Please register at least one teacher first.", "No Teachers"); return; }
  const classes = rec.classes && rec.classes.length ? rec.classes : ["I", "II", "III", "IV"];
  const slotsPerSession = Math.max(1, Number(document.getElementById("invigSlotsPerSessionInput")?.value || 1));
  const counts = {};
  pool.forEach((t) => { counts[t] = 0; });
  let ptr = 0;

  const rows = (rec.examScheduleRows || []).map((slot) => {
    const usedToday = new Set();
    const pick = (count) => {
      const chosen = [];
      for (let k = 0; k < count; k++) {
        let found = null;
        for (let step = 0; step < pool.length; step++) {
          const cand = pool[(ptr + step) % pool.length];
          if (!usedToday.has(cand)) { found = cand; break; }
        }
        if (!found) found = pool[ptr % pool.length];
        chosen.push(found);
        usedToday.add(found);
        counts[found] = (counts[found] || 0) + 1;
        ptr += 1;
      }
      return chosen.join(", ");
    };
    const morningInv = (slot.morning && slot.morning !== "-") ? classes.map((c) => `F${c}: ${pick(slotsPerSession)}`).join(" | ") : "-";
    const afternoonInv = (slot.afternoon && slot.afternoon !== "-") ? classes.map((c) => `F${c}: ${pick(slotsPerSession)}`).join(" | ") : "-";
    return { day: String(slot.day).toUpperCase(), date: slot.date || "-", morning: morningInv, afternoon: afternoonInv };
  });

  rec.invigilationRows = rows;
  saveTimetableStore();
  renderTimetables();
}

function toggleEditInvigilationTimeTable() { isInvigEditingActive = !isInvigEditingActive; renderTimetables(); }
function saveInvigilationTimeTable() { isInvigEditingActive = false; saveTimetableStore(); renderTimetables(); showSystemAlert("Invigilation Time Table saved!", "Saved"); }

function downloadInvigilationTimeTable() {
  const rec = getActiveTimetableRecord(true);
  downloadTimetablePdf(
    "INVIGILATION_TIME_TABLE",
    rec.examType || "EXAMINATION SUPERVISION",
    ["DAY", "DATE", "MORNING SESSION", "AFTERNOON SESSION"],
    (rec.invigilationRows || []).map((r) => [String(r.day).toUpperCase(), r.date || "-", r.morning || "-", r.afternoon || "-"])
  );
}

function renderTimetables() {
  const rec = getActiveTimetableRecord(true);
  syncExamTimetableHeader();
  renderRegisteredInvigilatorsList();

  const examTable = document.getElementById("examTimetableTable");
  if (examTable) {
    examTable.innerHTML = `
      <thead><tr><th>DAY</th><th>DATE</th><th>MORNING SESSION</th><th>AFTERNOON SESSION</th></tr></thead>
      <tbody>${(rec.examScheduleRows || []).map((r) => `
        <tr>
          <td><strong>${escapeHtml(String(r.day).toUpperCase())}</strong></td>
          <td>${escapeHtml(r.date || "-")}</td>
          <td>${escapeHtml(r.morning || "-")}</td>
          <td>${escapeHtml(r.afternoon || "-")}</td>
        </tr>
      `).join("")}</tbody>
    `;
  }

  const invTable = document.getElementById("invigilationTimetableTable");
  if (invTable) {
    invTable.innerHTML = `
      <thead><tr><th>DAY</th><th>DATE</th><th style="text-align:left;">MORNING SESSION</th><th style="text-align:left;">AFTERNOON SESSION</th></tr></thead>
      <tbody>${(rec.invigilationRows || []).map((r) => `
        <tr>
          <td><strong>${escapeHtml(String(r.day).toUpperCase())}</strong></td>
          <td>${escapeHtml(r.date || "-")}</td>
          <td style="text-align:left;">${escapeHtml(r.morning || "-")}</td>
          <td style="text-align:left;">${escapeHtml(r.afternoon || "-")}</td>
        </tr>
      `).join("")}</tbody>
    `;
  }

  const sumTable = document.getElementById("invigilationWorkloadSummaryTable");
  if (sumTable) {
    const counts = {};
    (rec.invigilationRows || []).forEach((r) => {
      [r.morning, r.afternoon].forEach((txt) => {
        String(txt || "").split("|").forEach((part) => {
          const namesPart = part.includes(":") ? part.split(":")[1] : part;
          namesPart.split(",").map((n) => n.trim()).filter(Boolean).forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
        });
      });
    });
    const entries = Object.entries(counts);
    sumTable.innerHTML = `
      <thead><tr><th style="text-align:left;">INVIGILATOR</th><th>MORNING SESSION</th><th>AFTERNOON SESSION</th><th>TOTAL DUTIES</th></tr></thead>
      <tbody>${entries.map(([t, total]) => `<tr><td style="text-align:left;"><strong>${escapeHtml(t)}</strong></td><td>${Math.ceil(total / 2)}</td><td>${Math.floor(total / 2)}</td><td><strong>${total}</strong></td></tr>`).join("")}</tbody>
    `;
  }
}

/* =========================================================================
   SMS, APP SHELL & BACKUP
   ========================================================================= */
function recordSmsDispatch(stu, msgType, text) {
  const key = getContextKey();
  smsTrackingLogs.unshift({ id: `${stu.id}_${msgType}_${Date.now()}`, studentId: stu.id, studentName: stu.name, form: stu.form, phone: stu.phone || "-", msgType, contextKey: key, sentAt: new Date().toLocaleString(), opened: false, messageText: text });
  saveSmsTracking();
}
function recordSmsDispatchById(id, msgType, text) { const s = studentsData.find((x) => String(x.id) === String(id)); if (s) { recordSmsDispatch(s, msgType, text); renderSmsReadReportTable(); } }
function toggleSmsOpenedStatus(logId) { const item = smsTrackingLogs.find((x) => String(x.id) === String(logId)); if (item) { item.opened = !item.opened; item.openedAt = item.opened ? new Date().toLocaleString() : ""; saveSmsTracking(); renderSmsReadReportTable(); } }
function buildResultSms(stu, rank, total) {
  const sum = computeStudentSummary(stu, getContextKey());
  return `SHULE YA SEKONDARI TAMBARARE: Matokeo ya ${stu.name} (Kidato cha ${stu.form}) - Wastani: ${sum.avg.toFixed(1)}%, Divisheni: ${sum.division} (Pointi ${sum.pointsSum}), Nafasi: ${rank}/${total}.`;
}
function copyText(text) { navigator.clipboard.writeText(text).then(() => showSystemAlert("Copied!", "Copied")); }
function populateSmsStudentDropdown(filtered) {
  const sel = document.getElementById("smsStudentSelect"); if (!sel) return;
  sel.innerHTML = filtered.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
}
function renderPreparedSms() {
  const form = document.getElementById("smsFormSelect")?.value || "I";
  const stuId = document.getElementById("smsStudentSelect")?.value || "";
  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === form));
  const stu = filtered.find((s) => String(s.id) === String(stuId)) || filtered[0];
  const box = document.getElementById("preparedSmsBox");
  if (box) box.value = stu ? buildResultSms(stu, 1, filtered.length) : "";
}
function sendAllResultsToParents() {
  const form = document.getElementById("smsFormSelect")?.value || "I";
  const filtered = studentsData.filter((s) => s.form === form);
  filtered.forEach((s, i) => recordSmsDispatch(s, "RESULT", buildResultSms(s, i + 1, filtered.length)));
  renderSmsReadReportTable();
  showSystemAlert(`Recorded SMS for ${filtered.length} parents.`, "Dispatched");
}
function copyPreparedSms() { copyText(document.getElementById("preparedSmsBox")?.value || ""); }
function saveMeetingNotice() {
  meetingNoticeData = {
    date: document.getElementById("meetingDateInput")?.value.trim() || "",
    time: document.getElementById("meetingTimeInput")?.value.trim() || "",
    venue: document.getElementById("meetingVenueInput")?.value.trim() || "",
    agenda: document.getElementById("meetingAgendaInput")?.value.trim() || "",
    message: document.getElementById("meetingSmsBox")?.value.trim() || ""
  };
  saveMeetingStorage(); renderSmsPanel();
}
function copyMeetingSms() { copyText(document.getElementById("meetingSmsBox")?.value || ""); }
function sendMeetingNoticeToAllParents() {
  const form = document.getElementById("smsFormSelect")?.value || "I";
  const msg = document.getElementById("meetingSmsBox")?.value.trim() || "";
  if (!msg) return;
  studentsData.filter((s) => s.form === form).forEach((s) => recordSmsDispatch(s, "MEETING", msg));
  renderSmsReadReportTable();
}
function renderSmsReadReportTable() {
  const table = document.getElementById("smsReadReportTable"); if (!table) return;
  table.innerHTML = `<thead><tr><th>Student</th><th>Type</th><th>Sent</th><th>Status</th><th>Action</th></tr></thead><tbody>${
    smsTrackingLogs.map((item) => `<tr><td>${escapeHtml(item.studentName)}</td><td>${item.msgType}</td><td>${escapeHtml(item.sentAt)}</td><td>${item.opened ? "OPENED" : "NOT OPENED"}</td><td><button type="button" class="btn-sm btn-copy" onclick="toggleSmsOpenedStatus('${item.id}')">Toggle</button></td></tr>`).join("")
  }</tbody>`;
}
function renderSmsPanel() {
  const form = document.getElementById("smsFormSelect")?.value || "I";
  const filtered = sortStudentsFemaleThenMaleAZ(studentsData.filter((s) => s.form === form));
  populateSmsStudentDropdown(filtered);
  renderPreparedSms();
  const table = document.getElementById("smsTable");
  if (table) {
    table.innerHTML = `<thead><tr><th>Student</th><th>Phone</th><th>SMS</th></tr></thead><tbody>${
      filtered.map((s, i) => `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.phone)}</td><td>${escapeHtml(buildResultSms(s, i + 1, filtered.length))}</td></tr>`).join("")
    }</tbody>`;
  }
  renderSmsReadReportTable();
}

function refreshState() {
  const year = document.getElementById("yearSelect")?.value || String(DEFAULT_YEAR);
  const term = document.getElementById("termSelect")?.value || "MUHULA WA PILI";
  const exam = document.getElementById("examSelect")?.value || "WEEKLY TEST";
  const role = getEffectiveRole();
  const banner = document.getElementById("contextBanner");
  if (banner) banner.innerHTML = `${currentUser ? `<strong>User:</strong> ${escapeHtml(currentUser.fullName)} • ` : ""}<strong>Active Session:</strong> ${escapeHtml(term)} (${escapeHtml(year)}) • <strong>Exam:</strong> ${escapeHtml(exam)} • <strong>Role:</strong> ${escapeHtml(ROLE_LABELS[role])}`;
  if (role === "academic" && masterSheetMode === "open") syncMasterExamSubTypeOptions();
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
  if (currentUser) activateSession(currentUser);
  else {
    clearAuthInputsForSecurity();
    document.getElementById("authGate").classList.remove("hidden");
    document.getElementById("appShell").classList.add("hidden");
    switchAuthMode("login");
  }
  hydrateTasStateFromSupabase();
});

function saveFullBackup() {
  if (!canAccessBackupControls()) return;
  const backupData = { exportedAt: new Date().toISOString(), system: "tambarare-academic-system", storage: {} };
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); backupData.storage[k] = localStorage.getItem(k); }
  const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `tambarare-full-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
}
function triggerRestoreBackup() { if (!canAccessBackupControls()) return; const inp = document.getElementById("restoreBackupInput"); if (inp) { inp.value = ""; inp.click(); } }
function restoreFullBackup(e) {
  const f = e?.target?.files?.[0]; if (!f) return;
  const r = new FileReader();
  r.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (parsed?.system !== "tambarare-academic-system" || !parsed.storage) return;
      localStorage.clear();
      Object.keys(parsed.storage).forEach((k) => localStorage.setItem(k, String(parsed.storage[k])));
      scheduleTasCloudSync();
      window.location.reload();
    } catch (err) { showSystemAlert(err.message, "Restore Error"); }
  };
  r.readAsText(f);
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
let deferredPrompt;
const btnInstallApp = document.getElementById("btnInstallApp");
const iosInstallHint = document.getElementById("iosInstallHint");
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; if (btnInstallApp) btnInstallApp.style.display = "inline-block"; });
if (btnInstallApp) btnInstallApp.addEventListener("click", async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; btnInstallApp.style.display = "none"; deferredPrompt = null; });
window.addEventListener("appinstalled", () => { if (btnInstallApp) btnInstallApp.style.display = "none"; deferredPrompt = null; });
const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
const isInStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
if (isIos && !isInStandalone && iosInstallHint) iosInstallHint.style.display = "block";
