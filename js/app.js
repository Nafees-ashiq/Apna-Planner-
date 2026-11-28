/**
 * ============================================================================
 * Apna Planner — University Student Task Management Application
 * File: js/app.js
 * Tech Stack: Vanilla JavaScript (ES6+), Bootstrap 5, Local Storage + Cloud DB
 * Suitable for: BS Software Engineering Semester Project & Viva
 * ============================================================================
 */

import * as d3 from 'd3';

export const STORAGE_KEY = 'apna_planner_tasks_v1';
export const PROFILE_STORAGE_KEY = 'apna_planner_profile_v1';
export const TICKETS_STORAGE_KEY = 'apna_planner_support_tickets_v1';
export const CHAT_STORAGE_KEY = 'apna_planner_chat_history_v1';
export const THEME_STORAGE_KEY = 'apna_planner_theme_v1';
export const USERS_STORAGE_KEY = 'apna_planner_users_v1';
export const SESSION_STORAGE_KEY = 'apna_planner_auth_session_v1';

export const PUBLIC_PAGES = ['landing', 'about', 'features', 'support', 'login', 'signup'];
export const PROTECTED_PAGES = [
  'workspace',
  'dashboard',
  'tasks',
  'today',
  'upcoming',
  'calendar',
  'completed',
  'profile',
  'settings',
  'report',
];
export const TASK_VIEWS = ['dashboard', 'all', 'today', 'upcoming', 'completed', 'calendar'];

export const THEMES = ['default', 'light', 'dark'];
export const CATEGORIES = ['University', 'Assignments', 'Projects', 'Exams', 'Personal'];
export const PRIORITIES = ['High', 'Medium', 'Low'];
export const SUPPORT_TOPICS = [
  'Account & Profile',
  'Task Sync & Storage',
  'Academic Categories',
  'Bug Report',
  'Feature Request',
];

/**
 * Resolves and validates a workspace appearance theme ('default' | 'light' | 'dark')
 * along with its display label and D3.js chart color tokens.
 * @param {string} [themeId]
 */
export function resolveThemeConfig(themeId) {
  const normalized =
    typeof themeId === 'string' && THEMES.includes(themeId.trim().toLowerCase())
      ? themeId.trim().toLowerCase()
      : 'default';

  const configs = {
    default: {
      id: 'default',
      label: 'Default (Academic Blue & Slate)',
      bsTheme: 'light',
      donutStroke: '#ffffff',
      emptyRingStroke: '#e2e8f0',
      centerValueFill: '#0f172a',
      centerLabelFill: '#64748b',
      gridStroke: '#e2e8f0',
      axisDomainStroke: '#cbd5e1',
      yAxisTextFill: '#64748b',
      xAxisTextFill: '#334155',
      barValueFill: '#475569',
    },
    light: {
      id: 'light',
      label: 'Light (Crisp Daylight Paper)',
      bsTheme: 'light',
      donutStroke: '#fcfcfd',
      emptyRingStroke: '#d1d5db',
      centerValueFill: '#111827',
      centerLabelFill: '#6b7280',
      gridStroke: '#e5e7eb',
      axisDomainStroke: '#9ca3af',
      yAxisTextFill: '#4b5563',
      xAxisTextFill: '#111827',
      barValueFill: '#374151',
    },
    dark: {
      id: 'dark',
      label: 'Dark (Midnight Slate)',
      bsTheme: 'dark',
      donutStroke: '#1e293b',
      emptyRingStroke: '#334155',
      centerValueFill: '#f8fafc',
      centerLabelFill: '#94a3b8',
      gridStroke: '#334155',
      axisDomainStroke: '#475569',
      yAxisTextFill: '#94a3b8',
      xAxisTextFill: '#cbd5e1',
      barValueFill: '#cbd5e1',
    },
  };

  return configs[normalized] || configs.default;
}

const PRIORITY_WEIGHT = {
  High: 3,
  Medium: 2,
  Low: 1,
};

/**
 * Returns a YYYY-MM-DD formatted local date string offset by `daysOffset` days from baseDate.
 * @param {number} daysOffset
 * @param {Date} [baseDate]
 * @returns {string}
 */
export function getLocalDateString(daysOffset = 0, baseDate = new Date()) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Determines whether a task is overdue relative to `todayStr` (YYYY-MM-DD).
 * A task is overdue if it is NOT completed and its dueDate is strictly before today.
 * @param {Object} task
 * @param {string} todayStr
 * @returns {boolean}
 */
export function isTaskOverdue(task, todayStr = getLocalDateString(0)) {
  if (!task || task.completed || !task.dueDate) return false;
  return task.dueDate < todayStr;
}

/**
 * Evaluates whether adding, editing, or reopening a task should trigger an urgent
 * toast notification for a 'High' priority task or a task that is/becomes overdue.
 * @param {{id?: string, title?: string, category?: string, priority?: string, dueDate?: string, completed?: boolean}} task
 * @param {{id?: string, title?: string, category?: string, priority?: string, dueDate?: string, completed?: boolean} | null} [previousTask]
 * @param {string} [todayStr]
 * @returns {{triggered: boolean, reason: string, type: string, title: string, message: string}}
 */
export function evaluateTaskDeadlineNotification(
  task,
  previousTask = null,
  todayStr = getLocalDateString(0)
) {
  const noAlert = {
    triggered: false,
    reason: 'none',
    type: 'primary',
    title: '',
    message: '',
  };

  if (!task || task.completed) {
    return noAlert;
  }

  const isNewTask = !previousTask;
  const nowOverdue = isTaskOverdue(task, todayStr);
  const wasOverdue = previousTask ? isTaskOverdue(previousTask, todayStr) : false;
  const becameOverdue = nowOverdue && (isNewTask || !wasOverdue);

  const isHighPriority = task.priority === 'High';
  const wasHighPriority = previousTask ? previousTask.priority === 'High' && !previousTask.completed : false;
  const becameHighPriority = isHighPriority && (isNewTask || !wasHighPriority);

  const taskTitle = (task.title || 'Untitled Task').trim();
  const categoryLabel = task.category ? ` (${task.category})` : '';
  const dueLabel = task.dueDate || todayStr;

  if (becameHighPriority && nowOverdue) {
    return {
      triggered: true,
      reason: 'high_priority_overdue',
      type: 'danger',
      title: 'High Priority & Overdue Alert',
      message: `High-priority task "${taskTitle}"${categoryLabel} is overdue (deadline: ${dueLabel}). Immediate attention required!`,
    };
  }

  if (becameOverdue) {
    return {
      triggered: true,
      reason: 'overdue',
      type: 'danger',
      title: 'Overdue Deadline Alert',
      message: `Task "${taskTitle}"${categoryLabel} has become overdue (deadline: ${dueLabel}). Please review and complete it soon!`,
    };
  }

  if (becameHighPriority) {
    const dueTiming =
      dueLabel === todayStr ? `is due today (${dueLabel})` : `is due on ${dueLabel}`;
    return {
      triggered: true,
      reason: 'high_priority',
      type: 'warning',
      title: 'High Priority Deadline Alert',
      message: `High-priority task "${taskTitle}"${categoryLabel} added — ${dueTiming}. Stay ahead of this immediate deadline!`,
    };
  }

  return noAlert;
}

/**
 * Detects any uncompleted tasks that have become overdue and have not yet triggered an overdue toast.
 * @param {Array<any>} tasks
 * @param {Array<string>} [notifiedOverdueIds]
 * @param {string} [todayStr]
 * @returns {{newlyOverdueTasks: Array<any>, activeOverdueIds: Array<string>}}
 */
export function detectNewlyOverdueTasks(
  tasks,
  notifiedOverdueIds = [],
  todayStr = getLocalDateString(0)
) {
  const list = Array.isArray(tasks) ? tasks : [];
  const notifiedSet = new Set(Array.isArray(notifiedOverdueIds) ? notifiedOverdueIds : []);

  const currentOverdueTasks = list.filter((t) => isTaskOverdue(t, todayStr));
  const newlyOverdueTasks = currentOverdueTasks.filter((t) => t.id && !notifiedSet.has(t.id));
  const activeOverdueIds = currentOverdueTasks.map((t) => t.id).filter(Boolean);

  return {
    newlyOverdueTasks,
    activeOverdueIds,
  };
}

/**
 * Computes dashboard statistics from the tasks array.
 * @param {Array<any>} tasks
 * @param {string} [todayStr]
 * @returns {{total: number, completed: number, pending: number, overdue: number, completionRate: number, byCategory: Record<string, {total: number, completed: number, pending: number}>, byPriority: Record<string, {total: number, completed: number, pending: number}>, viewCounts: {dashboard: number, all: number, today: number, upcoming: number, completed: number}}}
 */
export function calculateStatistics(tasks, todayStr = getLocalDateString(0)) {
  const list = Array.isArray(tasks) ? tasks : [];
  const total = list.length;
  const completed = list.filter((t) => Boolean(t.completed)).length;
  const pending = total - completed;
  const overdue = list.filter((t) => isTaskOverdue(t, todayStr)).length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  const byCategory = {};
  for (const cat of CATEGORIES) {
    const catTasks = list.filter((t) => t.category === cat);
    const catCompleted = catTasks.filter((t) => t.completed).length;
    byCategory[cat] = {
      total: catTasks.length,
      completed: catCompleted,
      pending: catTasks.length - catCompleted,
    };
  }

  const byPriority = {};
  for (const prio of PRIORITIES) {
    const prioTasks = list.filter((t) => t.priority === prio);
    const prioCompleted = prioTasks.filter((t) => t.completed).length;
    byPriority[prio] = {
      total: prioTasks.length,
      completed: prioCompleted,
      pending: prioTasks.length - prioCompleted,
    };
  }

  const todayCount = list.filter((t) => t.dueDate === todayStr).length;
  const upcomingCount = list.filter((t) => !t.completed && t.dueDate > todayStr).length;

  return {
    total,
    completed,
    pending,
    overdue,
    completionRate,
    byCategory,
    byPriority,
    viewCounts: {
      dashboard: total,
      all: total,
      today: todayCount,
      upcoming: upcomingCount,
      completed: completed,
    },
  };
}

/**
 * Validates task input fields before creating or updating a task.
 * @param {{title?: string, category?: string, priority?: string, dueDate?: string}} input
 * @returns {{valid: boolean, errors: {title?: string, category?: string, priority?: string, dueDate?: string}}}
 */
export function validateTaskInput(input) {
  const errors = {};
  const trimmedTitle = typeof input?.title === 'string' ? input.title.trim() : '';

  if (trimmedTitle.length < 3) {
    errors.title = 'Task title must be at least 3 characters long.';
  }
  if (!CATEGORIES.includes(input?.category)) {
    errors.category = 'Please choose a valid academic category.';
  }
  if (!PRIORITIES.includes(input?.priority)) {
    errors.priority = 'Please choose a valid priority level.';
  }
  if (!input?.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) {
    errors.dueDate = 'Please select a valid due date.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates student Sign Up form inputs.
 * @param {{name?: string, email?: string, password?: string, confirmPassword?: string}} input
 * @returns {{valid: boolean, errors: {name?: string, email?: string, password?: string, confirmPassword?: string}}}
 */
export function validateSignupInput(input) {
  const errors = {};
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const email = typeof input?.email === 'string' ? input.email.trim() : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  const confirmPassword = typeof input?.confirmPassword === 'string' ? input.confirmPassword : '';

  if (name.length < 2 || name.length > 80) {
    errors.name = 'Please enter your full name (2 to 80 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    errors.email = 'Please enter a valid university email address.';
  }
  if (password.length < 6 || password.length > 128) {
    errors.password = 'Password must be at least 6 characters long.';
  }
  if (!confirmPassword || password !== confirmPassword) {
    errors.confirmPassword = 'Confirm password does not match your password.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates Login form inputs.
 * @param {{email?: string, password?: string}} input
 * @returns {{valid: boolean, errors: {email?: string, password?: string}}}
 */
export function validateLoginInput(input) {
  const errors = {};
  const email = typeof input?.email === 'string' ? input.email.trim() : '';
  const password = typeof input?.password === 'string' ? input.password : '';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!password || password.length < 1) {
    errors.password = 'Please enter your password.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates User Profile update fields.
 * @param {{name?: string, email?: string, university?: string, department?: string}} input
 * @returns {{valid: boolean, errors: {name?: string, email?: string, university?: string, department?: string}}}
 */
export function validateProfileInput(input) {
  const errors = {};
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const email = typeof input?.email === 'string' ? input.email.trim() : '';
  const university = typeof input?.university === 'string' ? input.university.trim() : '';
  const department = typeof input?.department === 'string' ? input.department.trim() : '';

  if (name.length < 2 || name.length > 80) {
    errors.name = 'Full name must be at least 2 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    errors.email = 'Please provide a valid email address.';
  }
  if (university.length < 2 || university.length > 120) {
    errors.university = 'Please enter your university name.';
  }
  if (department.length < 2 || department.length > 100) {
    errors.department = 'Please enter your degree or department.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates Customer Support ticket feedback form fields.
 * @param {{name?: string, topic?: string, subject?: string, message?: string}} input
 * @returns {{valid: boolean, errors: {name?: string, topic?: string, subject?: string, message?: string}}}
 */
export function validateSupportInput(input) {
  const errors = {};
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const topic = typeof input?.topic === 'string' ? input.topic : '';
  const subject = typeof input?.subject === 'string' ? input.subject.trim() : '';
  const message = typeof input?.message === 'string' ? input.message.trim() : '';

  if (name.length < 2 || name.length > 80) {
    errors.name = 'Please enter your name.';
  }
  if (!SUPPORT_TOPICS.includes(topic)) {
    errors.topic = 'Please select a valid support category.';
  }
  if (subject.length < 3 || subject.length > 120) {
    errors.subject = 'Subject must be at least 3 characters long.';
  }
  if (message.length < 10 || message.length > 1000) {
    errors.message = 'Message must be between 10 and 1000 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Filters and sorts tasks according to active view, search query, category filter, priority filter, and sort order.
 * @param {Array<any>} tasks
 * @param {{view?: string, search?: string, category?: string, priority?: string, sortBy?: string}} [criteria]
 * @param {string} [todayStr]
 * @returns {Array<any>}
 */
export function filterAndSortTasks(tasks, criteria = {}, todayStr = getLocalDateString(0)) {
  const {
    view = 'dashboard',
    search = '',
    category = 'All',
    priority = 'All',
    sortBy = 'dueDateAsc',
  } = criteria;

  const query = search.trim().toLowerCase();

  const filtered = (Array.isArray(tasks) ? tasks : []).filter((task) => {
    // 1. View filtering
    if (view === 'today' && task.dueDate !== todayStr) {
      return false;
    }
    if (view === 'upcoming' && (task.completed || task.dueDate <= todayStr)) {
      return false;
    }
    if (view === 'completed' && !task.completed) {
      return false;
    }

    // 2. Category filter
    if (category !== 'All' && task.category !== category) {
      return false;
    }

    // 3. Priority filter
    if (priority !== 'All' && task.priority !== priority) {
      return false;
    }

    // 4. Search query filter (matches title, description, or category)
    if (query) {
      const haystack = `${task.title || ''} ${task.description || ''} ${task.category || ''}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  // Sort filtered copy (place active pending tasks before completed tasks)
  return [...filtered].sort((a, b) => {
    if (Boolean(a.completed) !== Boolean(b.completed)) {
      return a.completed ? 1 : -1;
    }
    if (sortBy === 'dueDateAsc') {
      if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
    }
    if (sortBy === 'dueDateDesc') {
      if (a.dueDate !== b.dueDate) return b.dueDate.localeCompare(a.dueDate);
      return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
    }
    if (sortBy === 'priorityDesc') {
      const diff = (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
      return diff !== 0 ? diff : a.dueDate.localeCompare(b.dueDate);
    }
    if (sortBy === 'priorityAsc') {
      const diff = (PRIORITY_WEIGHT[a.priority] || 0) - (PRIORITY_WEIGHT[b.priority] || 0);
      return diff !== 0 ? diff : a.dueDate.localeCompare(b.dueDate);
    }
    if (sortBy === 'titleAsc') {
      return (a.title || '').localeCompare(b.title || '');
    }
    if (sortBy === 'newest') {
      return (b.createdAt || 0) - (a.createdAt || 0);
    }
    return 0;
  });
}

/**
 * Generates realistic BS Software Engineering sample tasks for first-time visitors.
 * @param {string} [todayStr]
 * @returns {Array<any>}
 */
export function getSampleTasks(todayStr = getLocalDateString(0)) {
  const parts = todayStr.split('-').map(Number);
  const baseDate = new Date(parts[0], parts[1] - 1, parts[2]);

  return [
    {
      id: 'task-sample-1',
      title: 'Submit Software Requirements Specification (SRS) Document',
      description: 'Finalize IEEE-830 standard SRS document with Use Case diagrams and functional requirements for semester project.',
      category: 'Projects',
      priority: 'High',
      dueDate: getLocalDateString(0, baseDate), // Due Today
      completed: false,
      createdAt: Date.now() - 86400000 * 5,
    },
    {
      id: 'task-sample-2',
      title: 'Operating Systems Lab 08 — Process Synchronization Report',
      description: 'Implement Producer-Consumer problem using POSIX semaphores and upload C source code to university LMS.',
      category: 'Assignments',
      priority: 'High',
      dueDate: getLocalDateString(-2, baseDate), // Overdue
      completed: false,
      createdAt: Date.now() - 86400000 * 6,
    },
    {
      id: 'task-sample-3',
      title: 'Database Systems Mid-Semester Exam Preparation',
      description: 'Review relational algebra, B+ Tree indexing, 3NF/BCNF normalization, and SQL join optimization chapters.',
      category: 'Exams',
      priority: 'High',
      dueDate: getLocalDateString(3, baseDate), // Upcoming
      completed: false,
      createdAt: Date.now() - 86400000 * 4,
    },
    {
      id: 'task-sample-4',
      title: 'Meet FYP Supervisor for Sprint 2 Architecture Review',
      description: 'Bring ER diagram and class diagram printouts to Department of Software Engineering Room 204.',
      category: 'University',
      priority: 'Medium',
      dueDate: getLocalDateString(0, baseDate), // Due Today
      completed: false,
      createdAt: Date.now() - 86400000 * 3,
    },
    {
      id: 'task-sample-5',
      title: 'Design Responsive UI Wireframes for Apna Planner',
      description: 'Complete Bootstrap 5 grid layout, color contrast check, and sidebar navigation specification.',
      category: 'Projects',
      priority: 'Medium',
      dueDate: getLocalDateString(-4, baseDate),
      completed: true,
      createdAt: Date.now() - 86400000 * 7,
    },
    {
      id: 'task-sample-6',
      title: 'Computer Networks Quiz — TCP/IP & Subnetting Practice',
      description: 'Solve VLSM subnetting worksheet problems and review Wireshark packet capture exercises.',
      category: 'Exams',
      priority: 'Medium',
      dueDate: getLocalDateString(5, baseDate), // Upcoming
      completed: false,
      createdAt: Date.now() - 86400000 * 2,
    },
    {
      id: 'task-sample-7',
      title: 'Renew University Library Borrowing Card & Return Reference Books',
      description: 'Return Pressman Software Engineering 8th Edition to Main Campus Library before late fee applies.',
      category: 'Personal',
      priority: 'Low',
      dueDate: getLocalDateString(2, baseDate), // Upcoming
      completed: false,
      createdAt: Date.now() - 86400000 * 1,
    },
    {
      id: 'task-sample-8',
      title: 'Data Structures & Algorithms Assignment 3 — Graph Traversal',
      description: 'Submitted BFS, DFS, and Dijkstra shortest path implementation with time complexity analysis.',
      category: 'Assignments',
      priority: 'High',
      dueDate: getLocalDateString(-5, baseDate),
      completed: true,
      createdAt: Date.now() - 86400000 * 8,
    },
  ];
}

export const DEFAULT_PROFILE_AVATAR =
  '/src/assets/images/avatar_student_profile_1795778676565.jpg';

/**
 * Validates a profile avatar URL or base64 image Data URL.
 * @param {string | null | undefined} avatarValue
 * @returns {{valid: boolean, avatarUrl: string, error: string | null}}
 */
export function validateProfileAvatarDataUrl(avatarValue) {
  if (!avatarValue || typeof avatarValue !== 'string' || !avatarValue.trim()) {
    return {
      valid: true,
      avatarUrl: DEFAULT_PROFILE_AVATAR,
      error: null,
    };
  }
  const trimmed = avatarValue.trim();
  if (trimmed === DEFAULT_PROFILE_AVATAR || trimmed.startsWith('/src/assets/images/')) {
    return { valid: true, avatarUrl: trimmed, error: null };
  }
  const isImageDataUrl = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
  if (!isImageDataUrl) {
    return {
      valid: false,
      avatarUrl: DEFAULT_PROFILE_AVATAR,
      error: 'Please upload a valid JPG, PNG, WebP, or GIF image file.',
    };
  }
  if (trimmed.length > 2_500_000) {
    return {
      valid: false,
      avatarUrl: DEFAULT_PROFILE_AVATAR,
      error: 'Profile picture exceeds the maximum storage size. Please choose a smaller image.',
    };
  }
  return { valid: true, avatarUrl: trimmed, error: null };
}

/**
 * Default Demo Student Profile stored in Local Storage.
 */
export function getDefaultProfile() {
  return {
    id: 'user-demo-student',
    name: 'Ayesha Khan',
    email: 'student@apnaplanner.edu.pk',
    university: 'COMSATS University Islamabad',
    department: 'BS Software Engineering',
    semester: '6th Semester',
    rollNumber: 'FA23-BSE-042',
    bio: 'Final-year Software Engineering student focused on full-stack web architecture and clean UI systems.',
    avatarUrl: DEFAULT_PROFILE_AVATAR,
    emailReminders: true,
    weeklyDigest: true,
  };
}

/**
 * Returns the user-scoped Local Storage key for tasks.
 * Each user's tasks are stored separately using their unique user ID.
 * @param {string | null | undefined} userId
 * @returns {string}
 */
export function getUserTasksStorageKey(userId) {
  const cleanId =
    typeof userId === 'string' && userId.trim()
      ? userId.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
      : 'guest';
  return `${STORAGE_KEY}_${cleanId}`;
}

/**
 * Returns the user-scoped Local Storage key for profile details.
 * @param {string | null | undefined} userId
 * @returns {string}
 */
export function getUserProfileStorageKey(userId) {
  const cleanId =
    typeof userId === 'string' && userId.trim()
      ? userId.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
      : 'guest';
  return `${PROFILE_STORAGE_KEY}_${cleanId}`;
}

/**
 * Checks whether a page name requires an authenticated session.
 * Public pages: 'landing', 'about', 'support', 'login', 'signup'.
 * Protected pages: 'workspace' (Dashboard & task views), 'profile', 'report'.
 * @param {string} pageName
 * @returns {boolean}
 */
export function isProtectedPage(pageName) {
  if (!pageName || typeof pageName !== 'string') return false;
  return PROTECTED_PAGES.includes(pageName.trim().toLowerCase());
}

/**
 * Evaluates navigation access control based on authentication state.
 * - Logged-out users visiting protected pages ('workspace', 'profile', 'report') are redirected to 'login'.
 * - Logged-out users can freely browse 'landing', 'about', 'support', 'login', 'signup'.
 * - Logged-in users visiting 'login' or 'signup' are redirected to 'workspace' ('dashboard').
 * @param {string} targetPage
 * @param {string | null} targetView
 * @param {boolean} isAuthenticated
 * @returns {{allowed: boolean, page: string, view: string | null, redirectReason: string | null}}
 */
export function resolveNavigationAccess(targetPage, targetView = null, isAuthenticated = false) {
  const normalizedPage =
    typeof targetPage === 'string' && targetPage.trim()
      ? targetPage.trim().toLowerCase()
      : isAuthenticated
      ? 'workspace'
      : 'landing';

  const validPage =
    PUBLIC_PAGES.includes(normalizedPage) || PROTECTED_PAGES.includes(normalizedPage)
      ? normalizedPage
      : isAuthenticated
      ? 'workspace'
      : 'landing';

  if (!isAuthenticated && isProtectedPage(validPage)) {
    return {
      allowed: false,
      page: 'login',
      view: null,
      redirectReason: 'auth_required',
    };
  }

  if (isAuthenticated && (validPage === 'login' || validPage === 'signup')) {
    return {
      allowed: true,
      page: 'workspace',
      view: 'dashboard',
      redirectReason: 'already_authenticated',
    };
  }

  const resolvedView =
    validPage === 'workspace'
      ? TASK_VIEWS.includes(targetView)
        ? targetView
        : 'dashboard'
      : null;

  return {
    allowed: true,
    page: validPage,
    view: resolvedView,
    redirectReason: null,
  };
}

/**
 * Evaluates whether a user is allowed to perform a task-related action
 * (creating, viewing, editing, deleting, completing, saving, searching, or managing tasks).
 * If logged out, redirects to 'signup' when no user account exists yet, or 'login' otherwise.
 * @param {boolean} isAuthenticated
 * @param {boolean} [hasRegisteredAccount]
 * @returns {{allowed: boolean, redirectPage: 'login' | 'signup' | null, message: string}}
 */
export function resolveTaskActionAccess(isAuthenticated, hasRegisteredAccount = true) {
  if (isAuthenticated) {
    return {
      allowed: true,
      redirectPage: null,
      message: '',
    };
  }
  const target = hasRegisteredAccount ? 'login' : 'signup';
  return {
    allowed: false,
    redirectPage: target,
    message:
      target === 'signup'
        ? 'Please create an account and log in to manage your tasks.'
        : 'Please log in to create, view, or manage tasks.',
  };
}

/**
 * Parses a URL hash or query string into a requested page and optional workspace view.
 * @param {string} [hashStr]
 * @param {string} [searchStr]
 * @returns {{page: string | null, view: string | null}}
 */
export function parseRouteFromLocation(hashStr = '', searchStr = '') {
  const cleanHash = String(hashStr || '')
    .replace(/^#\/?/, '')
    .trim()
    .toLowerCase();

  if (cleanHash) {
    if (cleanHash === 'dashboard' || cleanHash === 'workspace') {
      return { page: 'workspace', view: 'dashboard' };
    }
    if (TASK_VIEWS.includes(cleanHash)) {
      return { page: 'workspace', view: cleanHash };
    }
    if (cleanHash.startsWith('workspace/')) {
      const subView = cleanHash.split('/')[1];
      return {
        page: 'workspace',
        view: TASK_VIEWS.includes(subView) ? subView : 'dashboard',
      };
    }
    if (PUBLIC_PAGES.includes(cleanHash) || PROTECTED_PAGES.includes(cleanHash)) {
      return { page: cleanHash, view: null };
    }
  }

  if (searchStr) {
    try {
      const params = new URLSearchParams(searchStr);
      const qPage = (params.get('page') || '').trim().toLowerCase();
      const qView = (params.get('view') || '').trim().toLowerCase();
      if (qPage === 'dashboard' || qPage === 'workspace') {
        return {
          page: 'workspace',
          view: TASK_VIEWS.includes(qView) ? qView : 'dashboard',
        };
      }
      if (PUBLIC_PAGES.includes(qPage) || PROTECTED_PAGES.includes(qPage)) {
        return { page: qPage, view: null };
      }
    } catch {
      // Ignore malformed query string
    }
  }

  return { page: null, view: null };
}

/**
 * Maps a logical page name and optional task view to its dedicated multi-page HTML filename.
 * @param {string} pageName
 * @param {string | null} [viewName]
 * @returns {string}
 */
export function resolveMultiPageFile(pageName, viewName = null) {
  const normPage = typeof pageName === 'string' ? pageName.trim().toLowerCase() : 'landing';
  const normView = typeof viewName === 'string' ? viewName.trim().toLowerCase() : '';

  if (normPage === 'landing' || normPage === 'index' || normPage === 'home') return 'index.html';
  if (normPage === 'about') return 'about.html';
  if (normPage === 'features') return 'features.html';
  if (normPage === 'support') return 'support.html';
  if (normPage === 'login') return 'login.html';
  if (normPage === 'signup') return 'signup.html';
  if (normPage === 'profile') return 'profile.html';
  if (normPage === 'settings') return 'settings.html';
  if (normPage === 'calendar') return 'calendar.html';
  if (normPage === 'report') return 'dashboard.html#report';
  if (normPage === 'tasks' || normPage === 'all') return 'tasks.html';
  if (normPage === 'today') return 'today.html';
  if (normPage === 'upcoming') return 'upcoming.html';
  if (normPage === 'completed') return 'completed.html';

  if (normPage === 'workspace' || normPage === 'dashboard') {
    if (normView === 'all' || normView === 'tasks') return 'tasks.html';
    if (normView === 'today') return 'today.html';
    if (normView === 'upcoming') return 'upcoming.html';
    if (normView === 'calendar') return 'calendar.html';
    if (normView === 'completed') return 'completed.html';
    return 'dashboard.html';
  }

  return 'index.html';
}

/**
 * Detects the active multi-page HTML file, logical page, and workspace view from window.location.pathname
 * or document.body.dataset.page.
 * @param {string} [pathname]
 * @param {string} [datasetPage]
 * @param {string} [hashStr]
 * @returns {{htmlFile: string, page: string, view: string | null, isProtected: boolean}}
 */
export function detectMultiPageRoute(pathname = '', datasetPage = '', hashStr = '') {
  const rawFile = String(pathname || '')
    .split('/')
    .pop()
    ?.trim()
    .toLowerCase() || '';
  const cleanSlug = (datasetPage || rawFile.replace(/\.html$/, '') || 'index')
    .trim()
    .toLowerCase();
  const cleanHash = String(hashStr || '')
    .replace(/^#\/?/, '')
    .trim()
    .toLowerCase();

  switch (cleanSlug) {
    case 'about':
      return { htmlFile: 'about.html', page: 'about', view: null, isProtected: false };
    case 'features':
      return { htmlFile: 'features.html', page: 'features', view: null, isProtected: false };
    case 'support':
      return { htmlFile: 'support.html', page: 'support', view: null, isProtected: false };
    case 'login':
      return { htmlFile: 'login.html', page: 'login', view: null, isProtected: false };
    case 'signup':
      return { htmlFile: 'signup.html', page: 'signup', view: null, isProtected: false };
    case 'dashboard':
      return {
        htmlFile: 'dashboard.html',
        page: cleanHash === 'report' ? 'report' : 'workspace',
        view: 'dashboard',
        isProtected: true,
      };
    case 'tasks':
    case 'all':
      return { htmlFile: 'tasks.html', page: 'workspace', view: 'all', isProtected: true };
    case 'today':
      return { htmlFile: 'today.html', page: 'workspace', view: 'today', isProtected: true };
    case 'upcoming':
      return { htmlFile: 'upcoming.html', page: 'workspace', view: 'upcoming', isProtected: true };
    case 'calendar':
      return { htmlFile: 'calendar.html', page: 'calendar', view: 'calendar', isProtected: true };
    case 'completed':
      return { htmlFile: 'completed.html', page: 'workspace', view: 'completed', isProtected: true };
    case 'profile':
      return { htmlFile: 'profile.html', page: 'profile', view: null, isProtected: true };
    case 'settings':
      return { htmlFile: 'settings.html', page: 'settings', view: null, isProtected: true };
    case 'index':
    case 'landing':
    default:
      return { htmlFile: 'index.html', page: 'landing', view: null, isProtected: false };
  }
}

/**
 * Determines whether the Academic AI Assistant is allowed on a given page or filename.
 * Returns false on Sign Up and Login pages.
 * @param {string} [pageOrFile]
 * @returns {boolean}
 */
export function shouldShowAiAssistantOnPage(pageOrFile = '') {
  const clean = String(pageOrFile || '')
    .trim()
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/\.html$/, '');
  return clean !== 'login' && clean !== 'signup';
}

/**
 * Pure helper that builds a 42-cell (6 weeks x 7 days) monthly academic calendar grid
 * with tasks grouped by YYYY-MM-DD due date for calendar.html.
 * @param {Array<any>} tasks
 * @param {number} year
 * @param {number} monthZeroIndexed (0 = January, 11 = December)
 * @param {string} [todayStr]
 * @returns {{year: number, month: number, monthLabel: string, cells: Array<{dateStr: string, dayNumber: number, isCurrentMonth: boolean, isToday: boolean, tasks: Array<any>, totalCount: number, completedCount: number, pendingCount: number, highPriorityCount: number}>, monthStats: {totalInMonth: number, completedInMonth: number, pendingInMonth: number, highPriorityInMonth: number}}}
 */
export function buildCalendarMonthGrid(
  tasks,
  year,
  monthZeroIndexed,
  todayStr = getLocalDateString(0)
) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const firstOfMonth = new Date(year, monthZeroIndexed, 1);
  const resolvedYear = firstOfMonth.getFullYear();
  const resolvedMonth = firstOfMonth.getMonth();

  const monthLabel = firstOfMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const startDayOfWeek = firstOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
  const gridStartDate = new Date(resolvedYear, resolvedMonth, 1 - startDayOfWeek);

  const tasksByDate = new Map();
  safeTasks.forEach((t) => {
    if (!t || typeof t.dueDate !== 'string') return;
    const key = t.dueDate.trim();
    if (!tasksByDate.has(key)) {
      tasksByDate.set(key, []);
    }
    tasksByDate.get(key).push(t);
  });

  const cells = [];
  let totalInMonth = 0;
  let completedInMonth = 0;
  let pendingInMonth = 0;
  let highPriorityInMonth = 0;

  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(
      gridStartDate.getFullYear(),
      gridStartDate.getMonth(),
      gridStartDate.getDate() + i
    );
    const y = cellDate.getFullYear();
    const m = String(cellDate.getMonth() + 1).padStart(2, '0');
    const d = String(cellDate.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    const isCurrentMonth = cellDate.getMonth() === resolvedMonth;
    const isToday = dateStr === todayStr;

    const dayTasks = (tasksByDate.get(dateStr) || []).slice().sort((a, b) => {
      if (Boolean(a.completed) !== Boolean(b.completed)) {
        return a.completed ? 1 : -1;
      }
      return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
    });

    const completedCount = dayTasks.filter((t) => t.completed).length;
    const pendingCount = dayTasks.length - completedCount;
    const highPriorityCount = dayTasks.filter((t) => !t.completed && t.priority === 'High').length;

    if (isCurrentMonth) {
      totalInMonth += dayTasks.length;
      completedInMonth += completedCount;
      pendingInMonth += pendingCount;
      highPriorityInMonth += highPriorityCount;
    }

    cells.push({
      dateStr,
      dayNumber: cellDate.getDate(),
      isCurrentMonth,
      isToday,
      tasks: dayTasks,
      totalCount: dayTasks.length,
      completedCount,
      pendingCount,
      highPriorityCount,
    });
  }

  return {
    year: resolvedYear,
    month: resolvedMonth,
    monthLabel,
    cells,
    monthStats: {
      totalInMonth,
      completedInMonth,
      pendingInMonth,
      highPriorityInMonth,
    },
  };
}

/**
 * Registers a new user account in the users list with a unique user ID.
 * Does NOT log the user in automatically (registration must redirect to Login).
 * @param {Array<any>} existingUsers
 * @param {{name: string, email: string, password: string, confirmPassword?: string, department?: string, semester?: string, university?: string, rollNumber?: string}} input
 * @returns {{ok: boolean, error?: string, user?: any, users: Array<any>}}
 */
export function registerUserRecord(existingUsers, input) {
  const users = Array.isArray(existingUsers) ? [...existingUsers] : [];
  const validation = validateSignupInput({
    name: input?.name,
    email: input?.email,
    password: input?.password,
    confirmPassword: input?.confirmPassword ?? input?.password,
  });

  if (!validation.valid) {
    const firstErr = Object.values(validation.errors)[0] || 'Invalid registration details.';
    return { ok: false, error: firstErr, users };
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const duplicate = users.find(
    (u) => typeof u?.email === 'string' && u.email.trim().toLowerCase() === normalizedEmail
  );
  if (duplicate) {
    return {
      ok: false,
      error: 'An account with this university email already exists. Please log in.',
      users,
    };
  }

  const uniqueId = `user-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  const newUser = {
    id: uniqueId,
    name: input.name.trim(),
    email: normalizedEmail,
    password: input.password,
    university: (input.university || 'COMSATS University Islamabad').trim(),
    department: (input.department || 'BS Software Engineering').trim(),
    semester: (input.semester || '6th Semester').trim(),
    rollNumber: (input.rollNumber || 'FA23-BSE-042').trim(),
    bio: 'Software Engineering student using Apna Planner to organize academic milestones.',
    emailReminders: true,
    weeklyDigest: true,
    createdAt: Date.now(),
  };

  const updatedUsers = [...users, newUser];
  const { password: _omitted, ...publicUser } = newUser;
  return {
    ok: true,
    user: publicUser,
    users: updatedUsers,
  };
}

/**
 * Authenticates a user against the stored users directory (plus built-in demo student account).
 * @param {Array<any>} existingUsers
 * @param {{email: string, password: string}} credentials
 * @returns {{ok: boolean, error?: string, errorField?: 'email' | 'password', noAccount?: boolean, user?: any}}
 */
export function authenticateUserRecord(existingUsers, credentials) {
  const validation = validateLoginInput(credentials);
  if (!validation.valid) {
    const firstErr = Object.values(validation.errors)[0] || 'Invalid login credentials.';
    return { ok: false, error: firstErr };
  }

  const users = Array.isArray(existingUsers) ? existingUsers : [];
  const normalizedEmail = credentials.email.trim().toLowerCase();
  const rawPassword = credentials.password;

  const matchedUser = users.find(
    (u) => typeof u?.email === 'string' && u.email.trim().toLowerCase() === normalizedEmail
  );

  if (!matchedUser) {
    // Support demo student account if user explicitly enters demo credentials
    if (normalizedEmail === 'student@apnaplanner.edu.pk' && rawPassword === 'Student@123') {
      return {
        ok: true,
        user: getDefaultProfile(),
      };
    }
    return {
      ok: false,
      noAccount: true,
      errorField: 'email',
      error: 'No account found with this email address. Please Sign Up first.',
    };
  }

  if (matchedUser.password !== rawPassword) {
    return {
      ok: false,
      noAccount: false,
      errorField: 'password',
      error: 'Incorrect password. Please try again.',
    };
  }

  const { password: _omitted, ...publicUser } = matchedUser;
  return {
    ok: true,
    user: publicUser,
  };
}

/**
 * Configuration for Gemini Academic Assistant chatbot roles and models.
 * @type {Record<string, {id: string, label: string, model: string, description: string, welcomeMessage: string}>}
 */
export const CHAT_ROLES_CONFIG = {
  study_planner: {
    id: 'study_planner',
    label: 'Semester Study Coach',
    model: 'gemini-4-hydrogen',
    description:
      'Helps organize university coursework, prioritize high-priority and overdue tasks, and build study schedules.',
    welcomeMessage:
      'Assalam-o-Alaikum! I am your Apna Planner Semester Study Coach. Ask me how to prioritize your high-priority or overdue tasks, structure your SRS/project milestones, or plan today’s study block.',
  },
  viva_mentor: {
    id: 'viva_mentor',
    label: 'SE Viva & Exam Mentor',
    model: 'gemini-4-hydrogen',
    description:
      'Prepares you for BS Software Engineering viva questions, architecture explanations, and semester exams.',
    welcomeMessage:
      'Hello! I am your BS Software Engineering Viva & Exam Mentor. Ask me for viva practice questions on Apna Planner, Local Storage vs. Firestore, REST APIs, or exam revision topics.',
  },
  quick_triage: {
    id: 'quick_triage',
    label: 'Fast Deadline Triage',
    model: 'gemini-3.1-flash-lite',
    description:
      'Fast, lightweight assistant delivering immediate 3-step action plans for urgent deadlines and overdue labs.',
    welcomeMessage:
      'Ready for rapid deadline triage! Tell me which overdue lab report or high-priority assignment you need to finish first, and I will give you a fast 3-step action plan.',
  },
};

/**
 * Builds a concise summary of the student's current tasks and profile to pass as context to Gemini.
 * @param {Array<any>} tasks
 * @param {{name?: string, department?: string, semester?: string}} [userProfile]
 * @param {string} [todayStr]
 * @returns {string}
 */
export function buildPlannerChatContext(
  tasks,
  userProfile = {},
  todayStr = getLocalDateString(0)
) {
  const stats = calculateStatistics(tasks, todayStr);
  const list = Array.isArray(tasks) ? tasks : [];
  const urgentPending = list
    .filter((t) => !t.completed && (t.priority === 'High' || isTaskOverdue(t, todayStr)))
    .slice(0, 6)
    .map(
      (t) =>
        `- [${isTaskOverdue(t, todayStr) ? 'OVERDUE' : 'PENDING'}] "${t.title}" (${t.category}, ${t.priority} Priority, due ${t.dueDate})`
    )
    .join('\n');

  const studentLine = `Student: ${userProfile?.name || 'Student'} (${userProfile?.department || 'BS Software Engineering'}, ${userProfile?.semester || '6th Semester'})`;
  const summaryLine = `Date: ${todayStr} | Total: ${stats.total}, Completed: ${stats.completed}, Pending: ${stats.pending}, Overdue: ${stats.overdue}, Completion Rate: ${stats.completionRate}%`;

  return `${studentLine}\n${summaryLine}\nUrgent/High-Priority Pending Tasks:\n${urgentPending || '- None'}`;
}

/**
 * Pure helper that appends a new turn to the multi-turn conversation history.
 * @param {Array<{id: string, role: 'user' | 'model', text: string, roleLabel?: string, model?: string, isError?: boolean, createdAt: number}>} history
 * @param {'user' | 'model'} role
 * @param {string} text
 * @param {{roleLabel?: string, model?: string, isError?: boolean}} [meta]
 * @returns {Array<{id: string, role: 'user' | 'model', text: string, roleLabel?: string, model?: string, isError?: boolean, createdAt: number}>}
 */
export function appendChatMessage(history, role, text, meta = {}) {
  const current = Array.isArray(history) ? history : [];
  const nextItem = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    role,
    text: String(text || '').trim(),
    roleLabel: meta.roleLabel || (role === 'user' ? 'You' : 'Gemini Assistant'),
    model: meta.model || '',
    isError: Boolean(meta.isError),
    createdAt: Date.now(),
  };
  return [...current, nextItem].slice(-40);
}

/**
 * Generates a context-aware academic assistant response from the student's live planner tasks
 * when running in static mode (e.g., VS Code Live Server) or if an upstream gateway returns HTML.
 * @param {string} message
 * @param {string} roleId
 * @param {Array<any>} tasks
 * @param {{name?: string, department?: string, semester?: string}} [userProfile]
 * @param {string} [todayStr]
 * @returns {string}
 */
export function generateLocalAcademicAssistantReply(
  message,
  roleId,
  tasks,
  userProfile = {},
  todayStr = getLocalDateString(0)
) {
  const query = String(message || '').trim().toLowerCase();
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const stats = calculateStatistics(safeTasks, todayStr);
  const studentName = userProfile?.name || 'Student';
  const dept = userProfile?.department || 'BS Software Engineering';

  const overdueTasks = safeTasks.filter((t) => isTaskOverdue(t, todayStr));
  const highPending = safeTasks.filter((t) => !t.completed && t.priority === 'High');
  const todayTasks = safeTasks.filter((t) => !t.completed && t.dueDate === todayStr);

  if (roleId === 'viva_mentor' || query.includes('viva') || query.includes('question')) {
    return [
      `Hello ${studentName}! Here are 3 key ${dept} viva questions & answers for your Apna Planner project:`,
      `1. How does Apna Planner persist data? — Tasks, profile settings, and support tickets are stored immediately in browser Local Storage (JSON serialization) and synchronized with Cloud Firestore when authenticated.`,
      `2. How are overdue tasks detected? — The pure function isTaskOverdue(task, todayStr) checks that !task.completed && task.dueDate < todayStr in YYYY-MM-DD format, triggering real-time toast alerts.`,
      `3. How are visual analytics rendered? — D3.js (v7) dynamically computes SVG donut arcs for Priority distribution and grouped bar charts for Category workload (${stats.completed}/${stats.total} tasks completed, ${stats.completionRate}% rate).`,
    ].join('\n\n');
  }

  if (roleId === 'quick_triage' || query.includes('urgent') || query.includes('prioritize')) {
    const topItems = [...overdueTasks, ...highPending.filter((t) => !isTaskOverdue(t, todayStr))].slice(0, 3);
    const listText =
      topItems.length > 0
        ? topItems
            .map(
              (t, idx) =>
                `${idx + 1}. [${isTaskOverdue(t, todayStr) ? 'OVERDUE' : 'HIGH PRIORITY'}] ${t.title} (${t.category} — due ${t.dueDate})`
            )
            .join('\n')
        : 'All high-priority and overdue tasks are currently cleared!';
    return [
      `Here is your rapid 3-step deadline triage for ${studentName} (${stats.pending} pending, ${stats.overdue} overdue):`,
      listText,
      `Recommended Action: Start a focused 45-minute study sprint on item #1 first, then mark it completed on your dashboard to boost your ${stats.completionRate}% completion rate.`,
    ].join('\n\n');
  }

  const nextFocus =
    overdueTasks[0] || todayTasks[0] || highPending[0] || safeTasks.find((t) => !t.completed);
  const focusLine = nextFocus
    ? `Top Priority Focus: "${nextFocus.title}" (${nextFocus.category}, ${nextFocus.priority} Priority, due ${nextFocus.dueDate}).`
    : 'You have completed all scheduled tasks in your planner!';

  return [
    `Wa-Alaikum-Salaam ${studentName}! I have reviewed your ${dept} planner for ${todayStr}:`,
    `• Overall Progress: ${stats.completed} of ${stats.total} tasks completed (${stats.completionRate}%) | ${stats.pending} pending | ${stats.overdue} overdue.`,
    `• ${focusLine}`,
    `• Study Plan Suggestion: Block 50 minutes for your highest-priority pending deliverable, take a 10-minute review break, and export a JSON backup or Printable Schedule Report once done. Ask me to "Prioritize my urgent tasks" or "Practice SE viva questions" anytime!`,
  ].join('\n');
}

/**
 * Serializes the tasks list into a formatted JSON backup payload string.
 * @param {Array<any>} tasks
 * @param {string} [todayStr]
 * @returns {string}
 */
export function serializeTasksToBackupJson(tasks, todayStr = getLocalDateString(0)) {
  const list = Array.isArray(tasks) ? tasks : [];
  const cleanTasks = list.map((t, idx) => ({
    id:
      typeof t?.id === 'string' && t.id.trim()
        ? t.id.trim().slice(0, 80)
        : `task-export-${idx + 1}`,
    title: typeof t?.title === 'string' ? t.title.trim().slice(0, 120) : 'Untitled Task',
    description: typeof t?.description === 'string' ? t.description.trim().slice(0, 500) : '',
    category: CATEGORIES.includes(t?.category) ? t.category : 'University',
    priority: PRIORITIES.includes(t?.priority) ? t.priority : 'Medium',
    dueDate:
      typeof t?.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate)
        ? t.dueDate
        : todayStr,
    completed: Boolean(t?.completed),
    createdAt: typeof t?.createdAt === 'number' && Number.isFinite(t.createdAt) ? t.createdAt : Date.now(),
  }));

  const payload = {
    app: 'Apna Planner',
    version: '1.0',
    exportedAt: todayStr,
    taskCount: cleanTasks.length,
    tasks: cleanTasks,
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Parses and validates an imported JSON backup string (supports both { tasks: [...] } and raw [...] array formats).
 * @param {string} jsonString
 * @param {string} [todayStr]
 * @returns {{valid: boolean, error: string, tasks: Array<any>, skippedCount: number}}
 */
export function parseAndValidateImportedTasks(jsonString, todayStr = getLocalDateString(0)) {
  if (typeof jsonString !== 'string' || jsonString.trim().length === 0) {
    return {
      valid: false,
      error: 'The selected JSON backup file is empty.',
      tasks: [],
      skippedCount: 0,
    };
  }

  let parsed = null;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return {
      valid: false,
      error: 'Invalid JSON file format. Please select a valid Apna Planner JSON backup file.',
      tasks: [],
      skippedCount: 0,
    };
  }

  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray(parsed.tasks)
    ? parsed.tasks
    : null;

  if (!rawList) {
    return {
      valid: false,
      error: 'No tasks array found in the JSON backup file.',
      tasks: [],
      skippedCount: 0,
    };
  }

  if (rawList.length === 0) {
    return {
      valid: false,
      error: 'The JSON backup file contains 0 tasks to import.',
      tasks: [],
      skippedCount: 0,
    };
  }

  const seenIds = new Set();
  const validatedTasks = [];
  let skippedCount = 0;

  rawList.slice(0, 500).forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      skippedCount += 1;
      return;
    }

    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : '';
    const category = typeof item.category === 'string' ? item.category.trim() : '';
    const priority = typeof item.priority === 'string' ? item.priority.trim() : '';
    const dueDate = typeof item.dueDate === 'string' ? item.dueDate.trim() : '';

    const check = validateTaskInput({ title, category, priority, dueDate });
    if (!check.valid) {
      skippedCount += 1;
      return;
    }

    let safeId =
      typeof item.id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(item.id.trim())
        ? item.id.trim()
        : `task-import-${Date.now()}-${idx}`;
    if (seenIds.has(safeId)) {
      safeId = `${safeId}-${idx}`;
    }
    seenIds.add(safeId);

    validatedTasks.push({
      id: safeId,
      title,
      description: typeof item.description === 'string' ? item.description.trim().slice(0, 500) : '',
      category,
      priority,
      dueDate,
      completed: Boolean(item.completed),
      createdAt:
        typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
          ? item.createdAt
          : Date.now() - idx * 1000,
    });
  });

  if (validatedTasks.length === 0) {
    return {
      valid: false,
      error:
        'None of the records in the JSON file matched valid Apna Planner task fields (title, category, priority, and YYYY-MM-DD due date).',
      tasks: [],
      skippedCount,
    };
  }

  return {
    valid: true,
    error: '',
    tasks: validatedTasks,
    skippedCount,
  };
}

/**
 * Builds structured data for the Printable Semester Schedule & Academic Progress Report.
 * @param {Array<any>} tasks
 * @param {{name?: string, rollNumber?: string, department?: string, semester?: string, university?: string}} [userProfile]
 * @param {{scope?: 'all' | 'pending' | 'high' | 'completed'}} [options]
 * @param {string} [todayStr]
 */
export function buildSemesterScheduleReport(
  tasks,
  userProfile = {},
  options = {},
  todayStr = getLocalDateString(0)
) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const scope = options.scope || 'all';
  const stats = calculateStatistics(safeTasks, todayStr);

  const scopeLabels = {
    all: 'All Semester Tasks',
    pending: 'Pending & Overdue Only',
    high: 'High Priority Deadlines',
    completed: 'Completed Deliverables',
  };

  const filteredTasks = safeTasks.filter((t) => {
    if (scope === 'pending') return !t.completed;
    if (scope === 'high') return t.priority === 'High';
    if (scope === 'completed') return Boolean(t.completed);
    return true;
  });

  // Sort chronologically by dueDate ascending, then by priority weight descending
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    const dateA = a.dueDate || '9999-12-31';
    const dateB = b.dueDate || '9999-12-31';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
  });

  const scheduleRows = sortedTasks.map((t, index) => {
    const overdue = isTaskOverdue(t, todayStr);
    const dueToday = !t.completed && t.dueDate === todayStr;
    const statusText = t.completed
      ? 'Completed'
      : overdue
      ? 'Overdue'
      : dueToday
      ? 'Due Today'
      : 'Pending';

    return {
      index: index + 1,
      id: t.id,
      title: t.title || 'Untitled Task',
      description: t.description || '',
      category: t.category || 'University',
      priority: t.priority || 'Medium',
      dueDate: t.dueDate || todayStr,
      completed: Boolean(t.completed),
      overdue,
      dueToday,
      statusText,
    };
  });

  const categoryRows = CATEGORIES.map((cat) => {
    const info = stats.byCategory[cat] || { total: 0, completed: 0, pending: 0 };
    const completionPct = info.total > 0 ? Math.round((info.completed / info.total) * 100) : 0;
    return {
      category: cat,
      total: info.total,
      completed: info.completed,
      pending: info.pending,
      completionPct,
    };
  });

  return {
    generatedDate: todayStr,
    scope,
    scopeLabel: scopeLabels[scope] || scopeLabels.all,
    student: {
      name: userProfile?.name || 'Ayesha Khan',
      rollNumber: userProfile?.rollNumber || 'FA23-BSE-042',
      department: userProfile?.department || 'BS Software Engineering',
      semester: userProfile?.semester || '6th Semester',
      university: userProfile?.university || 'COMSATS University Islamabad',
    },
    kpis: {
      total: stats.total,
      completed: stats.completed,
      pending: stats.pending,
      overdue: stats.overdue,
      completionRate: stats.completionRate,
    },
    categoryRows,
    scheduleRows,
  };
}

/* ============================================================================
   Browser DOM Controller (Runs only when document is available)
   ============================================================================ */
if (typeof document !== 'undefined') {
  const nowDate = new Date();
  const appState = {
    tasks: [],
    theme: 'default', // 'default' | 'light' | 'dark'
    currentPage: 'landing', // 'landing' | 'workspace' | 'signup' | 'login' | 'profile' | 'about' | 'features' | 'support' | 'report' | 'calendar' | 'settings'
    currentView: 'dashboard', // 'dashboard' | 'all' | 'today' | 'upcoming' | 'completed' | 'calendar'
    reportScope: 'all', // 'all' | 'pending' | 'high' | 'completed'
    calendarYear: nowDate.getFullYear(),
    calendarMonth: nowDate.getMonth(),
    selectedCalendarDate: getLocalDateString(0, nowDate),
    searchQuery: '',
    categoryFilter: 'All',
    priorityFilter: 'All',
    sortBy: 'dueDateAsc',
    taskIdPendingDelete: null,
    isAuthenticated: false,
    currentUser: null,
    registeredUsers: [],
    userProfile: getDefaultProfile(),
    supportTickets: [],
    authTokenMemory: null, // Held strictly in JS memory
    firebaseUid: null,
    notifiedOverdueTaskIds: new Set(),
    chatHistory: [],
    activeChatRole: 'study_planner',
    chatOpen: false,
    chatLoading: false,
  };

  let taskFormModalInstance = null;
  let deleteConfirmModalInstance = null;
  let firebaseModule = null;
  let unsubscribeCloudTasks = null;
  let isHandlingPopState = false;

  /**
   * Escapes user strings to prevent XSS injection when rendering template literals.
   */
  function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Formats a YYYY-MM-DD date string into a readable label.
   */
  function formatDueDateLabel(dueDateStr, completed) {
    const todayStr = getLocalDateString(0);
    const tomorrowStr = getLocalDateString(1);

    const [y, m, d] = (dueDateStr || '').split('-').map(Number);
    if (!y || !m || !d) return { text: 'No date', className: '' };

    const dateObj = new Date(y, m - 1, d);
    const formattedShort = dateObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: y !== new Date().getFullYear() ? 'numeric' : undefined,
    });

    if (completed) {
      return { text: `Due ${formattedShort}`, className: '' };
    }
    if (dueDateStr < todayStr) {
      return { text: `Overdue (${formattedShort})`, className: 'meta-due-overdue' };
    }
    if (dueDateStr === todayStr) {
      return { text: `Due Today (${formattedShort})`, className: 'meta-due-today' };
    }
    if (dueDateStr === tomorrowStr) {
      return { text: `Due Tomorrow (${formattedShort})`, className: '' };
    }
    return { text: `Due ${formattedShort}`, className: '' };
  }

  /**
   * Loads registered users directory from Local Storage.
   */
  function loadRegisteredUsersFromStorage() {
    try {
      const rawUsers = window.localStorage.getItem(USERS_STORAGE_KEY);
      if (rawUsers) {
        const parsed = JSON.parse(rawUsers);
        if (Array.isArray(parsed)) {
          appState.registeredUsers = parsed;
          return;
        }
      }
    } catch (err) {
      console.error('Error reading registered users from Local Storage:', err);
    }
    appState.registeredUsers = [];
  }

  /**
   * Saves registered users directory to Local Storage.
   */
  function saveRegisteredUsersToStorage() {
    try {
      window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(appState.registeredUsers));
    } catch (err) {
      console.error('Error saving registered users to Local Storage:', err);
    }
  }

  /**
   * Loads active authentication session from Local Storage.
   * Preserves login after page refresh, but NEVER automatically logs in a new visitor.
   */
  function loadAuthSessionFromStorage() {
    try {
      const rawSession = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (!rawSession) {
        appState.isAuthenticated = false;
        appState.currentUser = null;
        return;
      }
      const parsedSession = JSON.parse(rawSession);
      if (
        parsedSession &&
        typeof parsedSession === 'object' &&
        typeof parsedSession.userId === 'string' &&
        parsedSession.userId.trim() &&
        typeof parsedSession.email === 'string' &&
        parsedSession.email.trim()
      ) {
        appState.isAuthenticated = true;
        appState.currentUser = {
          id: parsedSession.userId.trim(),
          name: parsedSession.name || 'Student',
          email: parsedSession.email.trim().toLowerCase(),
          university: parsedSession.university || 'COMSATS University Islamabad',
          department: parsedSession.department || 'BS Software Engineering',
          semester: parsedSession.semester || '6th Semester',
          rollNumber: parsedSession.rollNumber || 'FA23-BSE-042',
          bio:
            parsedSession.bio ||
            'Final-year Software Engineering student focused on full-stack web architecture and clean UI systems.',
          emailReminders: parsedSession.emailReminders ?? true,
          weeklyDigest: parsedSession.weeklyDigest ?? true,
        };
      } else {
        appState.isAuthenticated = false;
        appState.currentUser = null;
      }
    } catch (err) {
      console.error('Error reading auth session from Local Storage:', err);
      appState.isAuthenticated = false;
      appState.currentUser = null;
    }
  }

  /**
   * Persists the authenticated user session to Local Storage so refresh preserves login.
   * @param {any} userObj
   */
  function saveAuthSessionToStorage(userObj) {
    if (!userObj || !userObj.id) return;
    try {
      const sessionPayload = {
        userId: String(userObj.id),
        name: userObj.name || 'Student',
        email: (userObj.email || '').toLowerCase(),
        university: userObj.university || 'COMSATS University Islamabad',
        department: userObj.department || 'BS Software Engineering',
        semester: userObj.semester || '6th Semester',
        rollNumber: userObj.rollNumber || 'FA23-BSE-042',
        bio: userObj.bio || '',
        emailReminders: Boolean(userObj.emailReminders ?? true),
        weeklyDigest: Boolean(userObj.weeklyDigest ?? true),
        loggedInAt: Date.now(),
      };
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionPayload));
    } catch (err) {
      console.error('Error saving auth session to Local Storage:', err);
    }
  }

  /**
   * Clears the active authentication session from Local Storage and memory.
   */
  function clearAuthSessionFromStorage() {
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (err) {
      console.error('Error clearing auth session from Local Storage:', err);
    }
    appState.isAuthenticated = false;
    appState.currentUser = null;
    appState.authTokenMemory = null;
    appState.tasks = [];
    appState.notifiedOverdueTaskIds = new Set();
  }

  /**
   * Loads tasks and profile scoped to the currently logged-in user's unique ID.
   * If logged out, tasks list remains empty and no user tasks are exposed.
   */
  function loadCurrentUserWorkspaceFromStorage() {
    if (!appState.isAuthenticated || !appState.currentUser?.id) {
      appState.tasks = [];
      appState.userProfile = getDefaultProfile();
      return;
    }

    const userId = appState.currentUser.id;
    const userTasksKey = getUserTasksStorageKey(userId);
    const userProfileKey = getUserProfileStorageKey(userId);

    // 1. Load user-specific Profile
    let loadedProfile = {
      ...getDefaultProfile(),
      ...appState.currentUser,
      id: userId,
    };
    try {
      const rawUserProfile = window.localStorage.getItem(userProfileKey);
      if (rawUserProfile) {
        const parsedProfile = JSON.parse(rawUserProfile);
        if (parsedProfile && typeof parsedProfile === 'object') {
          loadedProfile = { ...loadedProfile, ...parsedProfile, id: userId };
        }
      }
    } catch (err) {
      console.error('Error reading user profile from Local Storage:', err);
    }
    appState.userProfile = loadedProfile;
    saveProfileToStorage();

    // 2. Load user-specific Tasks using unique user ID
    let loadedTasks = null;
    try {
      const rawUserTasks = window.localStorage.getItem(userTasksKey);
      if (rawUserTasks !== null) {
        const parsedTasks = JSON.parse(rawUserTasks);
        if (Array.isArray(parsedTasks)) {
          loadedTasks = parsedTasks;
        }
      }
    } catch (err) {
      console.error('Error reading user tasks from Local Storage:', err);
    }

    if (Array.isArray(loadedTasks)) {
      appState.tasks = loadedTasks;
    } else if (userId === 'user-demo-student') {
      // Seed demo tasks only for the demo student account on its first login
      appState.tasks = getSampleTasks().map((t) => ({ ...t, userId }));
      saveTasksToStorage();
    } else {
      // Brand-new registered student starts with their own isolated task list
      appState.tasks = [];
      saveTasksToStorage();
    }
  }

  /**
   * Loads users, active session, user-scoped tasks/profile, support tickets, chat, and theme from Local Storage.
   */
  function loadStateFromStorage() {
    loadRegisteredUsersFromStorage();
    loadAuthSessionFromStorage();
    loadCurrentUserWorkspaceFromStorage();

    // 3. Load Support Tickets
    try {
      const rawTickets = window.localStorage.getItem(TICKETS_STORAGE_KEY);
      if (rawTickets) {
        const parsedTickets = JSON.parse(rawTickets);
        if (Array.isArray(parsedTickets)) {
          appState.supportTickets = parsedTickets;
        }
      }
    } catch (err) {
      console.error('Error reading tickets from Local Storage:', err);
    }

    if (appState.supportTickets.length === 0) {
      appState.supportTickets = [
        {
          id: 'ticket-sample-1',
          name: appState.userProfile.name,
          topic: 'Academic Categories',
          subject: 'Customizing BS Software Engineering Viva Checklist',
          message:
            'Verified that the Project & Viva Guide modal explains Local Storage and database sync clearly.',
          status: 'resolved',
          createdAt: Date.now() - 86400000 * 2,
        },
      ];
      saveTicketsToStorage();
    }

    // 4. Load Multi-Turn Gemini Chat History
    try {
      const rawChat = window.localStorage.getItem(CHAT_STORAGE_KEY);
      if (rawChat) {
        const parsedChat = JSON.parse(rawChat);
        if (parsedChat && Array.isArray(parsedChat.history)) {
          appState.chatHistory = parsedChat.history.filter(
            (item) =>
              !(
                item &&
                item.isError &&
                typeof item.text === 'string' &&
                item.text.includes("Unexpected token '<'")
              )
          );
        }
        if (parsedChat && CHAT_ROLES_CONFIG[parsedChat.activeChatRole]) {
          appState.activeChatRole = parsedChat.activeChatRole;
        }
      }
    } catch (err) {
      console.error('Error reading chat history from Local Storage:', err);
    }

    if (!Array.isArray(appState.chatHistory) || appState.chatHistory.length === 0) {
      const initialRole = CHAT_ROLES_CONFIG[appState.activeChatRole] || CHAT_ROLES_CONFIG.study_planner;
      appState.chatHistory = appendChatMessage([], 'model', initialRole.welcomeMessage, {
        roleLabel: initialRole.label,
        model: initialRole.model,
      });
      saveChatToStorage();
    }

    // 5. Load Workspace Appearance Theme ('default' | 'light' | 'dark')
    try {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      const resolved = resolveThemeConfig(savedTheme || 'default');
      appState.theme = resolved.id;
    } catch (err) {
      console.error('Error reading theme from Local Storage:', err);
    }
    applyTheme(appState.theme, false);
  }

  /**
   * Applies the selected theme ('default' | 'light' | 'dark') to <html>, updates switcher buttons,
   * persists to Local Storage, and refreshes D3 chart colors.
   * @param {string} themeId
   * @param {boolean} [notify]
   */
  function applyTheme(themeId, notify = false) {
    const cfg = resolveThemeConfig(themeId);
    appState.theme = cfg.id;

    document.documentElement.setAttribute('data-theme', cfg.id);
    document.documentElement.setAttribute('data-bs-theme', cfg.bsTheme);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, cfg.id);
    } catch (err) {
      console.error('Error saving theme to Local Storage:', err);
    }

    // Sync top header segmented buttons
    document.querySelectorAll('[data-theme-option]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-theme-option') === cfg.id;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    });

    // Sync profile dropdown if present
    const profileThemeSelect = document.getElementById('profileThemeSelect');
    if (profileThemeSelect && profileThemeSelect.value !== cfg.id) {
      profileThemeSelect.value = cfg.id;
    }

    // Re-render D3 charts so SVG text/grid colors match the active theme
    const todayStr = getLocalDateString(0);
    const stats = calculateStatistics(appState.tasks, todayStr);
    renderD3DashboardCharts(stats);

    if (notify) {
      showNotification(`Switched appearance to ${cfg.label}.`, 'primary');
    }
  }

  function saveTasksToStorage() {
    if (!appState.isAuthenticated || !appState.currentUser?.id) return;
    try {
      const userId = appState.currentUser.id;
      const userTasksKey = getUserTasksStorageKey(userId);
      const taggedTasks = (Array.isArray(appState.tasks) ? appState.tasks : []).map((t) => ({
        ...t,
        userId,
      }));
      appState.tasks = taggedTasks;
      window.localStorage.setItem(userTasksKey, JSON.stringify(taggedTasks));
    } catch (err) {
      console.error('Error saving user tasks to Local Storage:', err);
    }
  }

  function saveProfileToStorage() {
    if (!appState.isAuthenticated || !appState.currentUser?.id) return;
    try {
      const userId = appState.currentUser.id;
      const avatarCheck = validateProfileAvatarDataUrl(appState.userProfile.avatarUrl);
      const safeProfile = {
        id: userId,
        name: appState.userProfile.name,
        email: appState.userProfile.email,
        university: appState.userProfile.university,
        department: appState.userProfile.department,
        semester: appState.userProfile.semester,
        rollNumber: appState.userProfile.rollNumber,
        bio: appState.userProfile.bio,
        avatarUrl: avatarCheck.valid ? avatarCheck.avatarUrl : DEFAULT_PROFILE_AVATAR,
        emailReminders: Boolean(appState.userProfile.emailReminders),
        weeklyDigest: Boolean(appState.userProfile.weeklyDigest),
      };
      window.localStorage.setItem(getUserProfileStorageKey(userId), JSON.stringify(safeProfile));
      appState.currentUser = { ...appState.currentUser, ...safeProfile };
      saveAuthSessionToStorage(appState.currentUser);

      // Also update in registeredUsers directory if present
      const idx = appState.registeredUsers.findIndex((u) => u.id === userId);
      if (idx !== -1) {
        appState.registeredUsers[idx] = {
          ...appState.registeredUsers[idx],
          ...safeProfile,
        };
        saveRegisteredUsersToStorage();
      }
    } catch (err) {
      console.error('Error saving profile to Local Storage:', err);
    }
  }

  function saveTicketsToStorage() {
    try {
      window.localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(appState.supportTickets));
    } catch (err) {
      console.error('Error saving tickets to Local Storage:', err);
    }
  }

  function saveChatToStorage() {
    try {
      window.localStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify({
          activeChatRole: appState.activeChatRole,
          history: appState.chatHistory,
        })
      );
    } catch (err) {
      console.error('Error saving chat history to Local Storage:', err);
    }
  }

  /**
   * Renders the multi-turn Gemini conversation thread and role metadata.
   */
  function renderGeminiChatThread() {
    const roleConfig = CHAT_ROLES_CONFIG[appState.activeChatRole] || CHAT_ROLES_CONFIG.study_planner;
    const roleSelect = document.getElementById('geminiRoleSelect');
    if (roleSelect && roleSelect.value !== roleConfig.id) {
      roleSelect.value = roleConfig.id;
    }

    const badgeEl = document.getElementById('geminiActiveModelBadge');
    if (badgeEl) {
      badgeEl.textContent = `${roleConfig.label} · ${roleConfig.model}`;
    }

    const descEl = document.getElementById('geminiRoleDescription');
    if (descEl) {
      descEl.textContent = roleConfig.description;
    }

    const container = document.getElementById('geminiChatMessages');
    if (!container) return;

    const messagesHtml = appState.chatHistory
      .map((item) => {
        const isUser = item.role === 'user';
        const alignClass = isUser ? 'gemini-msg-user' : 'gemini-msg-model';
        const errorClass = item.isError ? 'gemini-msg-error' : '';
        const metaLabel = isUser
          ? 'You'
          : `${item.roleLabel || roleConfig.label}${item.model ? ` (${item.model})` : ''}`;

        return `
          <div class="gemini-msg ${alignClass} ${errorClass}" data-chat-role="${escapeHtml(item.role)}">
            <span class="gemini-msg-meta">${escapeHtml(metaLabel)}</span>
            <div class="gemini-msg-bubble">${escapeHtml(item.text)}</div>
          </div>
        `;
      })
      .join('');

    const loadingHtml = appState.chatLoading
      ? `
        <div class="gemini-msg gemini-msg-model" id="geminiLoadingIndicator">
          <span class="gemini-msg-meta">${escapeHtml(roleConfig.label)} · Thinking...</span>
          <div class="gemini-msg-bubble text-secondary">Analyzing your academic tasks and generating a response...</div>
        </div>
      `
      : '';

    container.innerHTML = messagesHtml + loadingHtml;
    container.scrollTop = container.scrollHeight;
  }

  /**
   * Opens or closes the Gemini Academic Assistant drawer.
   * @param {boolean} [forceState]
   */
  function toggleGeminiChatPanel(forceState) {
    const isAuthPage = appState.currentPage === 'login' || appState.currentPage === 'signup';
    if (!appState.isAuthenticated || isAuthPage) {
      appState.chatOpen = false;
      document.getElementById('geminiChatPanel')?.classList.add('d-none');
      document.getElementById('geminiChatToggleBtn')?.classList.add('d-none');
      if (forceState === true) {
        requireAuthForTaskAction('use the Academic AI Assistant');
      }
      return;
    }

    const panel = document.getElementById('geminiChatPanel');
    const toggleBtn = document.getElementById('geminiChatToggleBtn');
    if (!panel) return;

    const nextOpen = typeof forceState === 'boolean' ? forceState : !appState.chatOpen;
    appState.chatOpen = nextOpen;
    panel.classList.toggle('d-none', !nextOpen);
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(nextOpen));
    }
    if (nextOpen) {
      renderGeminiChatThread();
      document.getElementById('geminiChatInput')?.focus();
    }
  }

  /**
   * Sends a user message to the server-side Gemini multi-turn /api/chat route and updates history.
   * @param {string} rawMessage
   */
  async function sendGeminiChatMessage(rawMessage) {
    if (
      !appState.isAuthenticated ||
      appState.currentPage === 'login' ||
      appState.currentPage === 'signup'
    ) {
      requireAuthForTaskAction('use the Academic AI Assistant');
      return;
    }
    const text = typeof rawMessage === 'string' ? rawMessage.trim() : '';
    if (!text || appState.chatLoading) return;

    const roleConfig = CHAT_ROLES_CONFIG[appState.activeChatRole] || CHAT_ROLES_CONFIG.study_planner;

    // 1. Snapshot prior turns (excluding error bubbles) for multi-turn context
    const priorHistory = appState.chatHistory
      .filter((m) => !m.isError)
      .map((m) => ({ role: m.role, text: m.text }));

    // 2. Append user turn to thread immediately
    appState.chatHistory = appendChatMessage(appState.chatHistory, 'user', text, {
      roleLabel: 'You',
    });
    saveChatToStorage();

    const inputEl = document.getElementById('geminiChatInput');
    if (inputEl) inputEl.value = '';

    appState.chatLoading = true;
    const sendBtn = document.getElementById('geminiChatSendBtn');
    if (sendBtn) sendBtn.setAttribute('disabled', 'true');
    renderGeminiChatThread();

    try {
      const todayStr = getLocalDateString(0);
      const taskContext = buildPlannerChatContext(
        appState.tasks,
        appState.userProfile,
        todayStr
      );

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: priorHistory,
          roleId: roleConfig.id,
          taskContext,
        }),
      });

      const rawBody = await response.text();
      let data = null;
      try {
        data = rawBody ? JSON.parse(rawBody) : null;
      } catch {
        // Non-JSON response (e.g. <!doctype html> from static Live Server or proxy timeout)
        data = null;
      }

      if (!data || typeof data !== 'object') {
        const fallbackReply = generateLocalAcademicAssistantReply(
          text,
          roleConfig.id,
          appState.tasks,
          appState.userProfile,
          todayStr
        );
        appState.chatHistory = appendChatMessage(appState.chatHistory, 'model', fallbackReply, {
          roleLabel: roleConfig.label,
          model: roleConfig.model,
        });
        saveChatToStorage();
        return;
      }

      if (!response.ok) {
        throw new Error(data?.error || 'Could not reach Gemini Academic Assistant.');
      }

      appState.chatHistory = appendChatMessage(appState.chatHistory, 'model', data.reply, {
        roleLabel: data.roleLabel || roleConfig.label,
        model: data.model || roleConfig.model,
      });
      saveChatToStorage();
    } catch (_err) {
      const todayStr = getLocalDateString(0);
      const fallbackReply = generateLocalAcademicAssistantReply(
        text,
        roleConfig.id,
        appState.tasks,
        appState.userProfile,
        todayStr
      );
      appState.chatHistory = appendChatMessage(appState.chatHistory, 'model', fallbackReply, {
        roleLabel: roleConfig.label,
        model: roleConfig.model,
      });
      saveChatToStorage();
    } finally {
      appState.chatLoading = false;
      if (sendBtn) sendBtn.removeAttribute('disabled');
      renderGeminiChatThread();
    }
  }

  /**
   * Displays a clean Bootstrap 5 Toast notification in the bottom-right corner.
   * Supports enriched deadline alert headers for High Priority and Overdue tasks.
   * @param {string} message
   * @param {string} [type]
   * @param {{title?: string, urgentReason?: string, delay?: number}} [options]
   */
  function showNotification(message, type = 'primary', options = {}) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const iconMap = {
      primary: 'bi-info-circle-fill text-primary',
      success: 'bi-check-circle-fill text-success',
      danger: 'bi-exclamation-triangle-fill text-danger',
      warning: 'bi-bell-fill text-warning',
    };

    const isUrgent = Boolean(options.urgentReason && options.urgentReason !== 'none');
    const urgentClass =
      options.urgentReason === 'overdue' || options.urgentReason === 'high_priority_overdue'
        ? 'toast-deadline-alert toast-urgent-overdue'
        : options.urgentReason === 'high_priority'
        ? 'toast-deadline-alert toast-urgent-high'
        : '';

    const toastEl = document.createElement('div');
    toastEl.className = `toast bg-white border shadow-sm ${urgentClass}`.trim();
    toastEl.setAttribute('role', isUrgent ? 'alert' : 'status');
    toastEl.setAttribute('aria-live', isUrgent ? 'assertive' : 'polite');
    toastEl.setAttribute('aria-atomic', 'true');
    if (options.urgentReason) {
      toastEl.setAttribute('data-toast-reason', options.urgentReason);
    }

    if (options.title) {
      toastEl.innerHTML = `
        <div class="toast-alert-header">
          <span class="d-inline-flex align-items-center gap-1">
            <i class="bi ${iconMap[type] || iconMap.primary}"></i>
            <span>${escapeHtml(options.title)}</span>
          </span>
          <button type="button" class="btn-close btn-close-sm" data-bs-dismiss="toast" aria-label="Close notification"></button>
        </div>
        <div class="toast-body pt-1 pb-2 px-3 small fw-medium text-dark">
          <span>${escapeHtml(message)}</span>
        </div>
      `;
    } else {
      toastEl.classList.add('align-items-center');
      toastEl.innerHTML = `
        <div class="d-flex">
          <div class="toast-body d-flex align-items-center gap-2 small fw-medium text-dark">
            <i class="bi ${iconMap[type] || iconMap.primary}"></i>
            <span>${escapeHtml(message)}</span>
          </div>
          <button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Close notification"></button>
        </div>
      `;
    }

    container.appendChild(toastEl);

    const delayMs = options.delay || (isUrgent ? 5500 : 3200);
    if (window.bootstrap && window.bootstrap.Toast) {
      const toast = new window.bootstrap.Toast(toastEl, { delay: delayMs });
      toast.show();
      toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    } else {
      toastEl.classList.add('show');
      setTimeout(() => toastEl.remove(), delayMs);
    }
  }

  /**
   * Checks current tasks for any task that has become overdue and triggers a toast notification.
   */
  function checkAndNotifyOverdueTasks() {
    if (!appState.isAuthenticated) return;
    const todayStr = getLocalDateString(0);
    const { newlyOverdueTasks, activeOverdueIds } = detectNewlyOverdueTasks(
      appState.tasks,
      Array.from(appState.notifiedOverdueTaskIds),
      todayStr
    );

    appState.notifiedOverdueTaskIds = new Set(activeOverdueIds);

    newlyOverdueTasks.forEach((task) => {
      const alertInfo = evaluateTaskDeadlineNotification(task, { ...task, dueDate: todayStr }, todayStr);
      showNotification(alertInfo.message, alertInfo.type, {
        title: alertInfo.title,
        urgentReason: alertInfo.reason,
        delay: 5500,
      });
    });
  }

  /**
   * Dynamically updates top navigation, sidebar links, and task action buttons
   * based on whether the user is logged in or logged out.
   * - Logged out: show Login & Sign Up; hide Dashboard, Profile, Logout, and sidebar task sections.
   * - Logged in: show Dashboard, Profile, Logout, and sidebar task sections; hide Login & Sign Up.
   */
  function updateNavigationForAuthState() {
    const loggedIn = Boolean(appState.isAuthenticated);

    document.querySelectorAll('[data-auth-visible="logged-in"]').forEach((el) => {
      el.classList.toggle('d-none', !loggedIn);
    });

    document.querySelectorAll('[data-auth-visible="logged-out"]').forEach((el) => {
      el.classList.toggle('d-none', loggedIn);
    });

    const sidebarCategories = document.getElementById('sidebarCategoriesSection');
    if (sidebarCategories) {
      sidebarCategories.classList.toggle('d-none', !loggedIn);
    }

    const sidebarFooter = document.getElementById('sidebarFooterSection');
    if (sidebarFooter) {
      sidebarFooter.classList.toggle('d-none', !loggedIn);
    }

    const addTaskBtn = document.getElementById('openAddTaskModalBtn');
    if (addTaskBtn) {
      addTaskBtn.classList.toggle('d-none', !loggedIn);
    }

    const hideAiAccess =
      !loggedIn ||
      appState.currentPage === 'login' ||
      appState.currentPage === 'signup' ||
      !isProtectedPage(appState.currentPage);
    const aiToggleBtn = document.getElementById('geminiChatToggleBtn');
    const aiPanel = document.getElementById('geminiChatPanel');
    if (aiToggleBtn) {
      aiToggleBtn.classList.toggle('d-none', hideAiAccess);
    }
    if (aiPanel && hideAiAccess) {
      appState.chatOpen = false;
      aiPanel.classList.add('d-none');
    }
  }

  /**
   * Enforces authentication before allowing ANY task-related action
   * (creating, viewing, editing, deleting, completing, saving, searching, or managing tasks).
   * If visitor has no registered account, redirects to Sign Up; otherwise redirects to Login.
   * @param {string} [actionDescription]
   * @returns {boolean} true if authenticated and allowed; false if blocked and redirected.
   */
  function requireAuthForTaskAction(actionDescription = 'manage tasks') {
    const hasAccounts = Array.isArray(appState.registeredUsers) && appState.registeredUsers.length > 0;
    const access = resolveTaskActionAccess(appState.isAuthenticated, hasAccounts);
    if (access.allowed) {
      return true;
    }

    taskFormModalInstance?.hide();
    deleteConfirmModalInstance?.hide();

    const targetPage = access.redirectPage || 'login';
    navigateToPage(targetPage, null, { skipAuthNotice: true });
    showNotification(
      targetPage === 'signup'
        ? `Please Sign Up to create an account before you can ${actionDescription}.`
        : `Please Login to your account to ${actionDescription}.`,
      'warning'
    );
    return false;
  }

  /**
   * Switches between workspace task views ('dashboard', 'all', 'today', 'upcoming', 'completed', 'calendar')
   * and dedicated multi-page HTML files ('index.html', 'about.html', 'features.html', 'support.html',
   * 'login.html', 'signup.html', 'dashboard.html', 'tasks.html', 'today.html', 'upcoming.html',
   * 'calendar.html', 'completed.html', 'profile.html', 'settings.html').
   * Enforces strict route protection across separate HTML files and in-page views.
   */
  function navigateToPage(pageName, taskView = null, options = {}) {
    const access = resolveNavigationAccess(pageName, taskView, appState.isAuthenticated);
    const activeRoute = detectMultiPageRoute(
      window.location.pathname,
      document.body?.dataset?.page || '',
      window.location.hash
    );

    const desiredPage = access.allowed ? access.page : 'login';
    const desiredView = access.allowed ? access.view || taskView : null;
    const targetFileWithHash = resolveMultiPageFile(desiredPage, desiredView);
    const [targetFileOnly, targetHashPart] = targetFileWithHash.split('#');

    // Check if we need to perform an actual multi-page HTML navigation
    const isSameHtmlFile = activeRoute.htmlFile === targetFileOnly;

    if (!isSameHtmlFile && !options.stayInDocument) {
      let targetUrl = targetFileWithHash;
      if (!access.allowed && targetFileOnly === 'login.html') {
        targetUrl = 'login.html?auth_required=1';
      } else if (options.queryParams) {
        targetUrl = `${targetFileOnly}?${options.queryParams}`;
      }
      if (options.replaceHistory || !access.allowed) {
        window.location.replace(targetUrl);
      } else {
        window.location.href = targetUrl;
      }
      return;
    }

    if (!access.allowed) {
      appState.currentPage = 'login';
      if (!options.skipAuthNotice) {
        showNotification('Please log in to access your Dashboard, Profile, and tasks.', 'warning');
      }
    } else {
      appState.currentPage = desiredPage;
      if (desiredView) {
        appState.currentView = desiredView;
      }
      if (targetHashPart === 'report') {
        appState.currentPage = 'report';
      }
    }

    updateNavigationForAuthState();

    const pageMap = {
      workspace: 'pageWorkspace',
      landing: 'pageLanding',
      signup: 'pageSignup',
      login: 'pageLogin',
      profile: 'pageProfile',
      about: 'pageAbout',
      features: 'pageFeatures',
      support: 'pageSupport',
      report: 'pageReport',
      calendar: 'pageCalendar',
      settings: 'pageSettings',
    };

    // Only toggle in-page containers if multiple page-view containers exist in the current document
    const existingContainers = Object.values(pageMap)
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (existingContainers.length > 1) {
      Object.entries(pageMap).forEach(([key, domId]) => {
        const el = document.getElementById(domId);
        if (el) {
          el.classList.toggle('d-none', key !== appState.currentPage);
        }
      });
    }

    // Update Sidebar & Top Navbar active states
    document.querySelectorAll('.sidebar-link[data-view]').forEach((btn) => {
      const isMatch =
        appState.currentPage === 'workspace' &&
        btn.getAttribute('data-view') === appState.currentView;
      btn.classList.toggle('active', isMatch);
    });

    document.querySelectorAll('.sidebar-link[data-nav-page]').forEach((btn) => {
      const navTarget = btn.getAttribute('data-nav-page');
      const isMatch =
        (appState.currentPage !== 'workspace' && navTarget === appState.currentPage) ||
        (appState.currentPage === 'workspace' && navTarget === appState.currentView);
      btn.classList.toggle('active', isMatch);
    });

    document.querySelectorAll('.top-nav-link, .public-nav-link').forEach((btn) => {
      const navPage = btn.getAttribute('data-nav-page');
      const navView = btn.getAttribute('data-view');
      const isActive =
        (navPage && appState.currentPage === navPage) ||
        (navView && appState.currentPage === 'workspace' && appState.currentView === navView);
      if (navPage || navView) {
        btn.classList.toggle('active', Boolean(isActive));
      }
    });

    // Update Top Header Title
    const pageTitles = {
      landing: 'Home',
      signup: 'Sign Up',
      login: 'Login',
      profile: 'User Profile',
      about: 'About Us',
      features: 'Features',
      support: 'Customer Support',
      report: 'Schedule Report',
      calendar: 'Semester Calendar',
      settings: 'Workspace Settings',
    };

    const viewTitles = {
      dashboard: 'Dashboard',
      all: 'All Tasks',
      today: "Today's Tasks",
      upcoming: 'Upcoming Tasks',
      completed: 'Completed Tasks',
      calendar: 'Semester Calendar',
    };

    const titleEl = document.getElementById('currentViewTitle');
    if (titleEl) {
      if (appState.currentPage === 'workspace') {
        titleEl.textContent = viewTitles[appState.currentView] || 'Dashboard';
      } else {
        titleEl.textContent = pageTitles[appState.currentPage] || 'Apna Planner';
      }
    }

    closeMobileSidebar();
    renderApp();
  }

  /**
   * Updates all statistic counters, sidebar counts, and Dashboard overview cards (null-safe across pages).
   */
  function renderStatisticsAndInsights() {
    const todayStr = getLocalDateString(0);
    const stats = calculateStatistics(appState.tasks, todayStr);

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    // Top 4 Stat Cards
    setText('statTotalCount', stats.total);
    setText('statCompletedCount', stats.completed);
    setText('statPendingCount', stats.pending);
    setText('statOverdueCount', stats.overdue);

    // Sidebar view counts
    setText('navCountDashboard', stats.viewCounts.dashboard);
    setText('navCountAll', stats.viewCounts.all);
    setText('navCountToday', stats.viewCounts.today);
    setText('navCountUpcoming', stats.viewCounts.upcoming);
    setText('navCountCompleted', stats.viewCounts.completed);
    setText('navCountCalendar', stats.total);

    // Sidebar category counts
    for (const cat of CATEGORIES) {
      setText(`catCount${cat}`, stats.byCategory[cat]?.total ?? 0);
    }

    // Sidebar Completion Progress Bar
    const rateEl = document.getElementById('sidebarCompletionRate');
    const barEl = document.getElementById('sidebarProgressBar');
    const wrapperEl = document.getElementById('sidebarProgressBarWrapper');
    if (rateEl && barEl && wrapperEl) {
      rateEl.textContent = `${stats.completionRate}%`;
      barEl.style.width = `${stats.completionRate}%`;
      wrapperEl.setAttribute('aria-valuenow', String(stats.completionRate));
    }

    // Update Profile Page completed count
    const profStatsEl = document.getElementById('profileDisplayCompletedStats');
    if (profStatsEl) {
      profStatsEl.textContent = `${stats.completed} / ${stats.total} (${stats.completionRate}%)`;
    }

    // Render D3.js Priority & Category Visualizations if containers exist on this page
    renderD3DashboardCharts(stats);

    // Show or hide Dashboard Insights Section based on active view
    const insightsSection = document.getElementById('dashboardInsightsSection');
    if (insightsSection) {
      if (appState.currentView === 'dashboard') {
        insightsSection.classList.remove('d-none');
        renderDashboardInsights(stats, todayStr);
      } else {
        insightsSection.classList.add('d-none');
      }
    }
  }

  /**
   * Renders D3.js visualizations for Task Distribution by Priority (Donut Chart)
   * and Task Distribution by Category (Grouped Bar Chart) in the statistics section.
   */
  function renderD3DashboardCharts(stats) {
    renderD3PriorityDonutChart(stats);
    renderD3CategoryBarChart(stats);
  }

  /**
   * Renders a D3.js Donut Chart visualizing task counts across High, Medium, and Low priorities.
   */
  function renderD3PriorityDonutChart(stats) {
    const container = document.getElementById('d3PriorityChartContainer');
    const legendContainer = document.getElementById('d3PriorityLegendContainer');
    if (!container || !legendContainer) return;

    const priorityData = [
      { label: 'High', count: stats.byPriority?.High?.total ?? 0, color: '#dc2626' },
      { label: 'Medium', count: stats.byPriority?.Medium?.total ?? 0, color: '#d97706' },
      { label: 'Low', count: stats.byPriority?.Low?.total ?? 0, color: '#2563eb' },
    ];

    const totalTasks = stats.total || 0;

    // Render clean tabular legend alongside the D3 donut
    legendContainer.innerHTML = priorityData
      .map((item) => {
        const pct = totalTasks > 0 ? Math.round((item.count / totalTasks) * 100) : 0;
        return `
          <div class="d3-legend-row">
            <span class="d3-legend-label-wrap">
              <span class="d3-legend-swatch" style="background-color: ${item.color}"></span>
              <span>${escapeHtml(item.label)} Priority</span>
            </span>
            <span class="tabular-nums text-secondary fw-semibold">${item.count} (${pct}%)</span>
          </div>
        `;
      })
      .join('');

    container.innerHTML = '';

    const width = 180;
    const height = 180;
    const radius = Math.min(width, height) / 2 - 6;
    const innerRadius = radius * 0.62;

    const svg = d3
      .select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-label', 'D3 Donut Chart of Tasks by Priority');

    const g = svg.append('g').attr('transform', `translate(${width / 2}, ${height / 2})`);

    const themeCfg = resolveThemeConfig(appState.theme);

    if (totalTasks === 0) {
      g.append('circle')
        .attr('r', (radius + innerRadius) / 2)
        .attr('fill', 'none')
        .attr('stroke', themeCfg.emptyRingStroke)
        .attr('stroke-width', radius - innerRadius);
    } else {
      const pie = d3
        .pie()
        .value((d) => d.count)
        .sort(null)
        .padAngle(0.03);

      const arc = d3.arc().innerRadius(innerRadius).outerRadius(radius).cornerRadius(4);

      const activeSlices = priorityData.filter((d) => d.count > 0);

      g.selectAll('path')
        .data(pie(activeSlices))
        .join('path')
        .attr('d', arc)
        .attr('fill', (d) => d.data.color)
        .attr('stroke', themeCfg.donutStroke)
        .attr('stroke-width', 1.5);
    }

    // Center KPI metric text
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.15em')
      .attr('fill', themeCfg.centerValueFill)
      .attr('font-family', "'JetBrains Mono', monospace")
      .attr('font-size', '22px')
      .attr('font-weight', '700')
      .text(String(totalTasks));

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.25em')
      .attr('fill', themeCfg.centerLabelFill)
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .text(totalTasks === 1 ? 'Total Task' : 'Total Tasks');
  }

  /**
   * Renders a D3.js Grouped Vertical Bar Chart comparing Completed vs Pending tasks across all 5 categories.
   */
  function renderD3CategoryBarChart(stats) {
    const container = document.getElementById('d3CategoryChartContainer');
    if (!container) return;

    container.innerHTML = '';
    const themeCfg = resolveThemeConfig(appState.theme);

    const dataset = CATEGORIES.map((cat) => ({
      category: cat,
      completed: stats.byCategory?.[cat]?.completed ?? 0,
      pending: stats.byCategory?.[cat]?.pending ?? 0,
      total: stats.byCategory?.[cat]?.total ?? 0,
    }));

    const width = 520;
    const height = 210;
    const margin = { top: 20, right: 16, bottom: 34, left: 32 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3
      .select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-label', 'D3 Bar Chart of Tasks by Category');

    const g = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

    const x0 = d3
      .scaleBand()
      .domain(CATEGORIES)
      .range([0, innerWidth])
      .paddingInner(0.28)
      .paddingOuter(0.12);

    const subgroups = ['completed', 'pending'];
    const x1 = d3.scaleBand().domain(subgroups).range([0, x0.bandwidth()]).padding(0.14);

    const maxVal = Math.max(4, d3.max(dataset, (d) => Math.max(d.completed, d.pending)) || 4);
    const y = d3.scaleLinear().domain([0, maxVal]).nice().range([innerHeight, 0]);

    // Horizontal dashed gridlines
    const yTicks = y.ticks(4).filter((t) => Number.isInteger(t));
    g.append('g')
      .selectAll('line')
      .data(yTicks)
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke', themeCfg.gridStroke)
      .attr('stroke-dasharray', '3,3');

    // Y-axis integer labels
    const yAxis = d3.axisLeft(y).tickValues(yTicks).tickFormat(d3.format('d')).tickSize(0);
    const yAxisGroup = g.append('g').call(yAxis);
    yAxisGroup.select('.domain').remove();
    yAxisGroup
      .selectAll('text')
      .attr('fill', themeCfg.yAxisTextFill)
      .attr('font-family', "'JetBrains Mono', monospace")
      .attr('font-size', '11px')
      .attr('dx', '-4px');

    // X-axis category labels
    const xAxis = d3.axisBottom(x0).tickSize(0);
    const xAxisGroup = g
      .append('g')
      .attr('transform', `translate(0, ${innerHeight})`)
      .call(xAxis);
    xAxisGroup.select('.domain').attr('stroke', themeCfg.axisDomainStroke);
    xAxisGroup
      .selectAll('text')
      .attr('fill', themeCfg.xAxisTextFill)
      .attr('font-family', "'Plus Jakarta Sans', sans-serif")
      .attr('font-size', '11.5px')
      .attr('font-weight', '600')
      .attr('dy', '1.25em');

    const colorScale = {
      completed: '#2563eb',
      pending: '#93c5fd',
    };

    // Draw grouped bars for each category
    const categoryGroups = g
      .selectAll('.cat-bar-group')
      .data(dataset)
      .join('g')
      .attr('class', 'cat-bar-group')
      .attr('transform', (d) => `translate(${x0(d.category)}, 0)`);

    categoryGroups
      .selectAll('rect')
      .data((d) =>
        subgroups.map((key) => ({
          key,
          value: d[key],
          category: d.category,
        }))
      )
      .join('rect')
      .attr('x', (d) => x1(d.key))
      .attr('y', (d) => y(d.value))
      .attr('width', x1.bandwidth())
      .attr('height', (d) => Math.max(0, innerHeight - y(d.value)))
      .attr('rx', 3)
      .attr('fill', (d) => colorScale[d.key]);

    // Numeric value labels above non-zero bars
    categoryGroups
      .selectAll('text.bar-val')
      .data((d) =>
        subgroups
          .map((key) => ({
            key,
            value: d[key],
          }))
          .filter((item) => item.value > 0)
      )
      .join('text')
      .attr('class', 'bar-val')
      .attr('x', (d) => (x1(d.key) || 0) + x1.bandwidth() / 2)
      .attr('y', (d) => y(d.value) - 5)
      .attr('text-anchor', 'middle')
      .attr('fill', themeCfg.barValueFill)
      .attr('font-family', "'JetBrains Mono', monospace")
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .text((d) => String(d.value));
  }

  /**
   * Renders the Category Workload and Urgent Deadlines panels on the Dashboard view.
   */
  function renderDashboardInsights(stats, todayStr) {
    const breakdownContainer = document.getElementById('categoryBreakdownList');
    if (breakdownContainer) {
      breakdownContainer.innerHTML = CATEGORIES.map((cat) => {
        const info = stats.byCategory[cat] || { total: 0, completed: 0, pending: 0 };
        const pct = info.total > 0 ? Math.round((info.completed / info.total) * 100) : 0;
        return `
          <div class="cat-row">
            <div class="cat-row-top">
              <span class="cat-row-name">${escapeHtml(cat)}</span>
              <span class="cat-row-stats tabular-nums">${info.completed}/${info.total} completed (${pct}%)</span>
            </div>
            <div class="progress custom-progress" role="progressbar" aria-label="${escapeHtml(cat)} completion" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    const urgentContainer = document.getElementById('urgentFocusList');
    if (urgentContainer) {
      const urgentTasks = filterAndSortTasks(
        appState.tasks.filter((t) => !t.completed),
        { view: 'all', sortBy: 'dueDateAsc' },
        todayStr
      ).slice(0, 4);

      if (urgentTasks.length === 0) {
        urgentContainer.innerHTML = `
          <div class="text-center py-4 text-muted small">
            <i class="bi bi-check2-circle d-block fs-4 text-success mb-1"></i>
            All pending tasks are cleared! Great job keeping up with your semester.
          </div>
        `;
      } else {
        urgentContainer.innerHTML = urgentTasks
          .map((t) => {
            const dueInfo = formatDueDateLabel(t.dueDate, t.completed);
            return `
              <div class="urgent-item">
                <div class="urgent-item-main">
                  <p class="urgent-item-title">${escapeHtml(t.title)}</p>
                  <p class="urgent-item-meta">
                    <span>${escapeHtml(t.category)}</span>
                    <span class="meta-sep">·</span>
                    <span>${escapeHtml(t.priority)} Priority</span>
                  </p>
                </div>
                <span class="urgent-item-due tabular-nums ${dueInfo.className}">${escapeHtml(dueInfo.text)}</span>
              </div>
            `;
          })
          .join('');
      }
    }
  }

  /**
   * Renders the filtered and sorted task cards into #tasksContainer.
   */
  function renderTasksList() {
    const todayStr = getLocalDateString(0);
    const visibleTasks = filterAndSortTasks(
      appState.tasks,
      {
        view: appState.currentView,
        search: appState.searchQuery,
        category: appState.categoryFilter,
        priority: appState.priorityFilter,
        sortBy: appState.sortBy,
      },
      todayStr
    );

    const headingMap = {
      dashboard: 'All Academic & Personal Tasks',
      all: 'All Tasks Directory',
      today: 'Tasks Due Today',
      upcoming: 'Upcoming Deadlines',
      completed: 'Completed & Submitted Tasks',
    };

    const headingEl = document.getElementById('taskListHeading');
    if (headingEl) {
      headingEl.textContent = headingMap[appState.currentView] || 'Tasks';
    }

    const countLabel = `${visibleTasks.length} ${visibleTasks.length === 1 ? 'task' : 'tasks'}`;
    const resultCountEl = document.getElementById('taskResultCount');
    if (resultCountEl) {
      resultCountEl.textContent = countLabel;
    }

    // Show/hide "Clear Completed" button if there are any completed tasks
    const clearCompletedBtn = document.getElementById('clearCompletedBtn');
    const hasCompleted = appState.tasks.some((t) => t.completed);
    if (clearCompletedBtn) {
      clearCompletedBtn.classList.toggle('d-none', !hasCompleted);
    }

    // Active filter indicator bar
    const hasFilters =
      appState.searchQuery.trim() !== '' ||
      appState.categoryFilter !== 'All' ||
      appState.priorityFilter !== 'All';
    const activeFiltersBar = document.getElementById('activeFiltersBar');
    const clearSidebarCatBtn = document.getElementById('clearSidebarCatBtn');

    if (activeFiltersBar) {
      activeFiltersBar.classList.toggle('d-none', !hasFilters);
      if (hasFilters) {
        const parts = [];
        if (appState.categoryFilter !== 'All') parts.push(`Category: ${appState.categoryFilter}`);
        if (appState.priorityFilter !== 'All') parts.push(`Priority: ${appState.priorityFilter}`);
        if (appState.searchQuery.trim() !== '') parts.push(`Search: "${appState.searchQuery.trim()}"`);
        const activeFiltersTextEl = document.getElementById('activeFiltersText');
        if (activeFiltersTextEl) {
          activeFiltersTextEl.textContent = `Active filters — ${parts.join(' · ')}`;
        }
      }
    }

    if (clearSidebarCatBtn) {
      clearSidebarCatBtn.classList.toggle('d-none', appState.categoryFilter === 'All');
    }

    document.querySelectorAll('.category-nav-btn').forEach((btn) => {
      btn.classList.toggle(
        'active',
        btn.getAttribute('data-category') === appState.categoryFilter
      );
    });

    const tasksContainer = document.getElementById('tasksContainer');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const emptyResetBtn = document.getElementById('emptyStateResetFilterBtn');
    if (!tasksContainer || !emptyStateContainer) return;

    if (visibleTasks.length === 0) {
      tasksContainer.innerHTML = '';
      tasksContainer.classList.add('d-none');
      emptyStateContainer.classList.remove('d-none');
      if (emptyResetBtn) {
        emptyResetBtn.classList.toggle('d-none', !hasFilters);
      }
      return;
    }

    tasksContainer.classList.remove('d-none');
    emptyStateContainer.classList.add('d-none');

    tasksContainer.innerHTML = visibleTasks
      .map((task) => {
        const dueInfo = formatDueDateLabel(task.dueDate, task.completed);
        const priorityClass =
          task.priority === 'High'
            ? 'meta-priority-high'
            : task.priority === 'Medium'
            ? 'meta-priority-medium'
            : 'meta-priority-low';

        const statusLabel = task.completed
          ? '<span class="meta-status-completed">Completed</span>'
          : isTaskOverdue(task, todayStr)
          ? '<span class="meta-due-overdue">Overdue</span>'
          : '<span>Pending</span>';

        return `
          <article class="task-card ${task.completed ? 'is-completed' : ''}" role="listitem" data-task-id="${escapeHtml(task.id)}">
            <div class="task-card-left">
              <button
                type="button"
                class="task-checkbox-btn ${task.completed ? 'checked' : ''}"
                data-action="toggle"
                data-task-id="${escapeHtml(task.id)}"
                aria-label="${task.completed ? `Mark '${escapeHtml(task.title)}' as pending` : `Mark '${escapeHtml(task.title)}' as completed`}"
              >
                ${task.completed ? '<i class="bi bi-check-lg"></i>' : ''}
              </button>

              <div class="task-body">
                <div class="task-title-row">
                  <h3 class="task-title">${escapeHtml(task.title)}</h3>
                </div>
                ${
                  task.description
                    ? `<p class="task-desc">${escapeHtml(task.description)}</p>`
                    : ''
                }
                <div class="task-meta-line">
                  <span class="meta-category">${escapeHtml(task.category)}</span>
                  <span class="meta-sep" aria-hidden="true">·</span>
                  <span class="${priorityClass}">${escapeHtml(task.priority)} Priority</span>
                  <span class="meta-sep" aria-hidden="true">·</span>
                  <span class="tabular-nums ${dueInfo.className}">${escapeHtml(dueInfo.text)}</span>
                  <span class="meta-sep" aria-hidden="true">·</span>
                  ${statusLabel}
                </div>
              </div>
            </div>

            <div class="task-actions">
              <button
                type="button"
                class="btn-task-action"
                data-action="edit"
                data-task-id="${escapeHtml(task.id)}"
                aria-label="Edit '${escapeHtml(task.title)}'"
                title="Edit Task"
              >
                <i class="bi bi-pencil"></i>
              </button>
              <button
                type="button"
                class="btn-task-action btn-delete"
                data-action="delete"
                data-task-id="${escapeHtml(task.id)}"
                aria-label="Delete '${escapeHtml(task.title)}'"
                title="Delete Task"
              >
                <i class="bi bi-trash3"></i>
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  /**
   * Renders the User Profile page with current student details.
   */
  function renderProfilePage() {
    const p = appState.userProfile;
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText('profileDisplayName', p.name);
    setText('profileDisplayEmail', p.email);
    setText('profileDisplayDept', p.department);
    setText('profileDisplaySem', p.semester);
    setText('profileDisplayUni', p.university);
    setText('profileDisplayRoll', p.rollNumber);
    setText('profileDisplayBio', p.bio);
    setText('headerSubLabel', p.department || 'BS Software Engineering');

    // Sync form inputs
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = val ?? '';
    };
    setVal('profileNameInput', p.name);
    setVal('profileEmailInput', p.email);
    setVal('profileUniversityInput', p.university);
    setVal('profileDepartmentInput', p.department);
    setVal('profileSemesterInput', p.semester);
    setVal('profileRollInput', p.rollNumber);
    setVal('profileBioInput', p.bio);
    setVal('supportNameInput', p.name);
    setVal('profileThemeSelect', appState.theme);

    const remEl = document.getElementById('profileEmailRemindersSwitch');
    if (remEl) remEl.checked = Boolean(p.emailReminders);
    const digEl = document.getElementById('profileWeeklyDigestSwitch');
    if (digEl) digEl.checked = Boolean(p.weeklyDigest);

    const avatarImgEl = document.getElementById('profileAvatarImg');
    const resolvedAvatar =
      p.avatarUrl && typeof p.avatarUrl === 'string' && p.avatarUrl.trim()
        ? p.avatarUrl.trim()
        : DEFAULT_PROFILE_AVATAR;
    if (avatarImgEl) {
      avatarImgEl.src = resolvedAvatar;
    }
    const resetAvatarBtn = document.getElementById('resetProfileAvatarBtn');
    if (resetAvatarBtn) {
      const isDefaultAvatar = resolvedAvatar === DEFAULT_PROFILE_AVATAR;
      resetAvatarBtn.disabled = isDefaultAvatar;
    }
  }

  /**
   * Renders the Customer Support submitted tickets history.
   */
  function renderSupportTicketsHistory() {
    const listEl = document.getElementById('supportTicketsHistoryList');
    if (!listEl) return;

    if (appState.supportTickets.length === 0) {
      listEl.innerHTML = `<p class="text-muted small mb-0">No support requests submitted yet.</p>`;
      return;
    }

    listEl.innerHTML = appState.supportTickets
      .slice(0, 4)
      .map((t) => {
        const statusClass = t.status === 'resolved' ? 'meta-status-completed' : 'meta-due-today';
        const statusText = t.status === 'resolved' ? 'Resolved' : 'Open Ticket';
        return `
          <div class="urgent-item">
            <div class="urgent-item-main">
              <p class="urgent-item-title">${escapeHtml(t.subject)}</p>
              <p class="urgent-item-meta">
                <span class="meta-category">${escapeHtml(t.topic)}</span>
                <span class="meta-sep">·</span>
                <span>${escapeHtml(t.message)}</span>
              </p>
            </div>
            <span class="urgent-item-due ${statusClass}">${statusText}</span>
          </div>
        `;
      })
      .join('');
  }

  /**
   * Renders the Printable Semester Schedule & Academic Progress Report page (#pageReport).
   */
  function renderScheduleReportPage() {
    const todayStr = getLocalDateString(0);
    const report = buildSemesterScheduleReport(
      appState.tasks,
      appState.userProfile,
      { scope: appState.reportScope },
      todayStr
    );

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    setText('reportUniversityHeader', report.student.university);
    setText('reportGeneratedDate', report.generatedDate);
    setText('reportScopeLabel', report.scopeLabel);
    setText('reportStudentName', report.student.name);
    setText('reportStudentRoll', report.student.rollNumber);
    setText('reportStudentDept', report.student.department);
    setText('reportStudentSem', report.student.semester);

    setText('reportStatTotal', report.kpis.total);
    setText('reportStatCompleted', report.kpis.completed);
    setText('reportStatPending', report.kpis.pending);
    setText('reportStatOverdue', report.kpis.overdue);
    setText('reportStatRate', `${report.kpis.completionRate}%`);

    const scopeSelect = document.getElementById('reportFilterScopeSelect');
    if (scopeSelect && scopeSelect.value !== report.scope) {
      scopeSelect.value = report.scope;
    }

    const catTbody = document.getElementById('reportCategoryTableBody');
    if (catTbody) {
      catTbody.innerHTML = report.categoryRows
        .map(
          (row) => `
            <tr>
              <td class="fw-semibold">${escapeHtml(row.category)}</td>
              <td class="text-center tabular-nums">${row.total}</td>
              <td class="text-center tabular-nums text-success fw-semibold">${row.completed}</td>
              <td class="text-center tabular-nums">${row.pending}</td>
              <td class="text-end tabular-nums fw-bold">${row.completionPct}%</td>
            </tr>
          `
        )
        .join('');
    }

    const schedTbody = document.getElementById('reportScheduleTableBody');
    if (schedTbody) {
      if (report.scheduleRows.length === 0) {
        schedTbody.innerHTML = `
          <tr>
            <td colspan="6" class="text-center py-4 text-muted">
              No tasks match the selected report filter scope (${escapeHtml(report.scopeLabel)}).
            </td>
          </tr>
        `;
      } else {
        schedTbody.innerHTML = report.scheduleRows
          .map((row) => {
            const prioClass =
              row.priority === 'High'
                ? 'meta-priority-high'
                : row.priority === 'Medium'
                ? 'meta-priority-medium'
                : 'meta-priority-low';
            const statusClass = row.completed
              ? 'meta-status-completed'
              : row.overdue
              ? 'meta-due-overdue'
              : row.dueToday
              ? 'meta-due-today'
              : 'text-secondary fw-semibold';

            return `
              <tr>
                <td class="tabular-nums text-muted">${row.index}</td>
                <td>
                  <div class="report-task-title">${escapeHtml(row.title)}</div>
                  ${
                    row.description
                      ? `<p class="report-task-desc">${escapeHtml(row.description)}</p>`
                      : ''
                  }
                </td>
                <td><span class="meta-category">${escapeHtml(row.category)}</span></td>
                <td><span class="${prioClass}">${escapeHtml(row.priority)}</span></td>
                <td class="tabular-nums fw-medium">${escapeHtml(row.dueDate)}</td>
                <td class="text-end"><span class="${statusClass}">${escapeHtml(row.statusText)}</span></td>
              </tr>
            `;
          })
          .join('');
      }
    }
  }

  /**
   * Builds a standalone, print-ready HTML document for downloading offline as a semester schedule report.
   */
  function buildStandaloneReportHtml(report) {
    const categoryRowsHtml = report.categoryRows
      .map(
        (r) => `
          <tr>
            <td><strong>${escapeHtml(r.category)}</strong></td>
            <td style="text-align:center;">${r.total}</td>
            <td style="text-align:center;color:#059669;font-weight:600;">${r.completed}</td>
            <td style="text-align:center;">${r.pending}</td>
            <td style="text-align:right;font-weight:700;">${r.completionPct}%</td>
          </tr>
        `
      )
      .join('');

    const scheduleRowsHtml =
      report.scheduleRows.length === 0
        ? `<tr><td colspan="6" style="text-align:center;padding:16px;color:#64748b;">No tasks in selected scope.</td></tr>`
        : report.scheduleRows
            .map(
              (r) => `
                <tr>
                  <td>${r.index}</td>
                  <td>
                    <strong>${escapeHtml(r.title)}</strong>
                    ${r.description ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(r.description)}</div>` : ''}
                  </td>
                  <td>${escapeHtml(r.category)}</td>
                  <td>${escapeHtml(r.priority)}</td>
                  <td style="font-family:monospace;">${escapeHtml(r.dueDate)}</td>
                  <td style="text-align:right;font-weight:700;color:${
                    r.completed ? '#059669' : r.overdue ? '#dc2626' : '#2563eb'
                  };">${escapeHtml(r.statusText)}</td>
                </tr>
              `
            )
            .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Apna Planner — Semester Schedule Report (${escapeHtml(report.generatedDate)})</title>
  <style>
    body { font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 24px; line-height: 1.45; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #2563eb; padding-bottom: 14px; margin-bottom: 16px; }
    .kicker { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #2563eb; }
    h1 { font-size: 22px; margin: 4px 0; }
    .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; margin-bottom: 16px; }
    .meta-label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; display: block; }
    .meta-val { font-size: 14px; font-weight: 700; color: #0f172a; }
    .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 20px; }
    .kpi-box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; }
    .kpi-num { font-size: 20px; font-weight: 800; display: block; margin-top: 2px; }
    h2 { font-size: 15px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin: 18px 0 10px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 18px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; color: #475569; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px dashed #94a3b8; display: flex; justify-content: space-between; font-size: 12px; color: #64748b; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="kicker">${escapeHtml(report.student.university)}</div>
      <h1>Semester Task &amp; Deadline Schedule Report</h1>
      <div style="font-size:13px;color:#475569;">Apna Planner Academic Workspace · Scope: ${escapeHtml(report.scopeLabel)}</div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <div><strong>Generated Date:</strong> ${escapeHtml(report.generatedDate)}</div>
      <div><strong>Completion Rate:</strong> ${report.kpis.completionRate}%</div>
    </div>
  </div>
  <div class="meta-grid">
    <div><span class="meta-label">Student Name</span><span class="meta-val">${escapeHtml(report.student.name)}</span></div>
    <div><span class="meta-label">Roll / Reg No.</span><span class="meta-val">${escapeHtml(report.student.rollNumber)}</span></div>
    <div><span class="meta-label">Degree / Department</span><span class="meta-val">${escapeHtml(report.student.department)}</span></div>
    <div><span class="meta-label">Semester</span><span class="meta-val">${escapeHtml(report.student.semester)}</span></div>
  </div>
  <div class="kpi-grid">
    <div class="kpi-box"><span class="meta-label">Total Tasks</span><span class="kpi-num">${report.kpis.total}</span></div>
    <div class="kpi-box"><span class="meta-label">Completed</span><span class="kpi-num" style="color:#059669;">${report.kpis.completed}</span></div>
    <div class="kpi-box"><span class="meta-label">Pending</span><span class="kpi-num" style="color:#d97706;">${report.kpis.pending}</span></div>
    <div class="kpi-box"><span class="meta-label">Overdue</span><span class="kpi-num" style="color:#dc2626;">${report.kpis.overdue}</span></div>
    <div class="kpi-box"><span class="meta-label">Completion Rate</span><span class="kpi-num" style="color:#2563eb;">${report.kpis.completionRate}%</span></div>
  </div>
  <h2>1. Academic Category Workload Summary</h2>
  <table>
    <thead>
      <tr><th>Category</th><th style="text-align:center;">Total</th><th style="text-align:center;">Completed</th><th style="text-align:center;">Pending</th><th style="text-align:right;">Progress</th></tr>
    </thead>
    <tbody>${categoryRowsHtml}</tbody>
  </table>
  <h2>2. Chronological Semester Task &amp; Deadline Schedule</h2>
  <table>
    <thead>
      <tr><th>#</th><th>Task Title &amp; Deliverable Notes</th><th>Category</th><th>Priority</th><th>Due Date</th><th style="text-align:right;">Status</th></tr>
    </thead>
    <tbody>${scheduleRowsHtml}</tbody>
  </table>
  <div class="footer">
    <div>Generated by Apna Planner — BS Software Engineering Semester Project</div>
    <div>Student Signature: ______________________ &nbsp;&nbsp; Supervisor Signature: ______________________</div>
  </div>
</body>
</html>`;
  }

  /**
   * Renders the interactive Monthly Academic Calendar grid & selected day agenda on calendar.html.
   */
  function renderCalendarPage() {
    const gridEl = document.getElementById('calendarDaysGrid');
    if (!gridEl) return;

    const todayStr = getLocalDateString(0);
    const calData = buildCalendarMonthGrid(
      appState.tasks,
      appState.calendarYear,
      appState.calendarMonth,
      todayStr
    );

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    setText('calendarMonthTitle', calData.monthLabel);
    setText('calStatMonthTotal', calData.monthStats.totalInMonth);
    setText('calStatMonthCompleted', calData.monthStats.completedInMonth);
    setText('calStatMonthPending', calData.monthStats.pendingInMonth);
    setText('calStatMonthHigh', calData.monthStats.highPriorityInMonth);

    gridEl.innerHTML = calData.cells
      .map((cell) => {
        const classes = ['calendar-day-cell'];
        if (!cell.isCurrentMonth) classes.push('is-outside-month');
        if (cell.isToday) classes.push('is-today');
        if (cell.dateStr === appState.selectedCalendarDate) classes.push('is-selected');

        const tasksPreviewHtml = cell.tasks
          .slice(0, 3)
          .map((t) => {
            const pClass = t.priority === 'High' && !t.completed ? 'priority-high' : '';
            const cClass = t.completed ? 'is-completed' : '';
            return `<div class="calendar-task-item ${pClass} ${cClass}">${escapeHtml(t.title)}</div>`;
          })
          .join('');

        const moreHtml =
          cell.tasks.length > 3
            ? `<div class="calendar-day-count">+${cell.tasks.length - 3} more</div>`
            : '';

        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-calendar-date="${escapeHtml(cell.dateStr)}"
            aria-label="Select date ${escapeHtml(cell.dateStr)} (${cell.totalCount} tasks)"
          >
            <div class="calendar-day-header">
              <span class="calendar-day-number">${cell.dayNumber}</span>
              ${
                cell.totalCount > 0
                  ? `<span class="calendar-day-count">${cell.totalCount} ${cell.totalCount === 1 ? 'task' : 'tasks'}</span>`
                  : ''
              }
            </div>
            <div class="calendar-day-tasks">
              ${tasksPreviewHtml}
              ${moreHtml}
            </div>
          </button>
        `;
      })
      .join('');

    // Render Selected Day Tasks Panel
    const selectedDateStr = appState.selectedCalendarDate || todayStr;
    setText('selectedCalendarDateHeading', `Tasks Scheduled for ${selectedDateStr}`);

    const selectedDayListEl = document.getElementById('selectedDayTasksList');
    if (selectedDayListEl) {
      const dayTasks = appState.tasks.filter((t) => t.dueDate === selectedDateStr);
      if (dayTasks.length === 0) {
        selectedDayListEl.innerHTML = `
          <div class="text-center py-4 text-muted small">
            <i class="bi bi-calendar2-check d-block fs-4 mb-1 text-secondary"></i>
            No academic tasks due on <strong class="tabular-nums">${escapeHtml(selectedDateStr)}</strong>.
          </div>
        `;
      } else {
        selectedDayListEl.innerHTML = dayTasks
          .map((task) => {
            const priorityClass =
              task.priority === 'High'
                ? 'meta-priority-high'
                : task.priority === 'Medium'
                ? 'meta-priority-medium'
                : 'meta-priority-low';
            const statusLabel = task.completed
              ? '<span class="meta-status-completed">Completed</span>'
              : isTaskOverdue(task, todayStr)
              ? '<span class="meta-due-overdue">Overdue</span>'
              : '<span>Pending</span>';

            return `
              <article class="task-card ${task.completed ? 'is-completed' : ''}" data-task-id="${escapeHtml(task.id)}">
                <div class="task-card-left">
                  <button
                    type="button"
                    class="task-checkbox-btn ${task.completed ? 'checked' : ''}"
                    data-action="toggle"
                    data-task-id="${escapeHtml(task.id)}"
                    aria-label="Toggle task completion"
                  >
                    ${task.completed ? '<i class="bi bi-check-lg"></i>' : ''}
                  </button>
                  <div class="task-body">
                    <div class="task-title-row">
                      <h3 class="task-title">${escapeHtml(task.title)}</h3>
                    </div>
                    ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
                    <div class="task-meta-line">
                      <span class="meta-category">${escapeHtml(task.category)}</span>
                      <span class="meta-sep">·</span>
                      <span class="${priorityClass}">${escapeHtml(task.priority)} Priority</span>
                      <span class="meta-sep">·</span>
                      ${statusLabel}
                    </div>
                  </div>
                </div>
                <div class="task-actions">
                  <button type="button" class="btn-task-action" data-action="edit" data-task-id="${escapeHtml(task.id)}" title="Edit Task">
                    <i class="bi bi-pencil"></i>
                  </button>
                  <button type="button" class="btn-task-action btn-delete" data-action="delete" data-task-id="${escapeHtml(task.id)}" title="Delete Task">
                    <i class="bi bi-trash3"></i>
                  </button>
                </div>
              </article>
            `;
          })
          .join('');
      }
    }
  }

  /**
   * Renders Workspace Settings Page controls on settings.html.
   */
  function renderSettingsPage() {
    const settingsUserEl = document.getElementById('settingsAccountEmail');
    if (settingsUserEl) {
      settingsUserEl.textContent = appState.userProfile.email || 'student@apnaplanner.edu.pk';
    }
    const settingsNameEl = document.getElementById('settingsAccountName');
    if (settingsNameEl) {
      settingsNameEl.textContent = appState.userProfile.name || 'Ayesha Khan';
    }
    const settingsUserIdEl = document.getElementById('settingsAccountUserId');
    if (settingsUserIdEl) {
      settingsUserIdEl.textContent = appState.currentUser?.id || 'user-demo-student';
    }
    const settingsTaskCountEl = document.getElementById('settingsStoredTaskCount');
    if (settingsTaskCountEl) {
      settingsTaskCountEl.textContent = `${appState.tasks.length} tasks stored`;
    }

    document.querySelectorAll('.theme-choice-card[data-theme-option]').forEach((card) => {
      const isMatch = card.getAttribute('data-theme-option') === appState.theme;
      card.classList.toggle('active', isMatch);
    });
  }

  /**
   * Master render function that updates statistics, dashboard insights, task list, profile, support history, calendar, settings, and printable schedule report.
   */
  function renderApp() {
    renderStatisticsAndInsights();
    renderTasksList();
    renderProfilePage();
    renderSupportTicketsHistory();
    renderScheduleReportPage();
    renderCalendarPage();
    renderSettingsPage();
  }

  /**
   * Opens the Add/Edit Task Modal for creating a new task.
   */
  function openAddTaskModal() {
    if (!requireAuthForTaskAction('create a task')) return;
    const form = document.getElementById('taskForm');
    form.reset();
    document.getElementById('taskIdInput').value = '';
    document.getElementById('taskFormModalLabel').textContent = 'Add New Task';
    document.getElementById('saveTaskBtnText').textContent = 'Save Task';

    document.getElementById('taskDueDateInput').value = getLocalDateString(0);

    if (appState.categoryFilter !== 'All') {
      document.getElementById('taskCategoryInput').value = appState.categoryFilter;
    } else {
      document.getElementById('taskCategoryInput').value = 'University';
    }
    document.getElementById('taskPriorityInput').value = 'Medium';

    clearValidationErrors();
    taskFormModalInstance?.show();
  }

  /**
   * Opens the Add/Edit Task Modal populated with an existing task's details.
   */
  function openEditTaskModal(taskId) {
    if (!requireAuthForTaskAction('edit a task')) return;
    const task = appState.tasks.find((t) => t.id === taskId);
    if (!task) return;

    document.getElementById('taskIdInput').value = task.id;
    document.getElementById('taskTitleInput').value = task.title;
    document.getElementById('taskDescInput').value = task.description || '';
    document.getElementById('taskCategoryInput').value = task.category;
    document.getElementById('taskPriorityInput').value = task.priority;
    document.getElementById('taskDueDateInput').value = task.dueDate;

    document.getElementById('taskFormModalLabel').textContent = 'Edit Task';
    document.getElementById('saveTaskBtnText').textContent = 'Update Task';

    clearValidationErrors();
    taskFormModalInstance?.show();
  }

  function clearValidationErrors() {
    ['taskTitleInput', 'taskCategoryInput', 'taskPriorityInput', 'taskDueDateInput'].forEach(
      (id) => {
        document.getElementById(id)?.classList.remove('is-invalid');
      }
    );
  }

  /**
   * Handles Task Form submission (Create or Update) with Local Storage + Cloud Firestore persistence.
   */
  async function handleTaskFormSubmit(event) {
    event.preventDefault();
    if (!requireAuthForTaskAction('save a task')) return;
    clearValidationErrors();

    const taskId = document.getElementById('taskIdInput').value.trim();
    const title = document.getElementById('taskTitleInput').value;
    const description = document.getElementById('taskDescInput').value.trim();
    const category = document.getElementById('taskCategoryInput').value;
    const priority = document.getElementById('taskPriorityInput').value;
    const dueDate = document.getElementById('taskDueDateInput').value;

    const validation = validateTaskInput({ title, category, priority, dueDate });

    if (!validation.valid) {
      if (validation.errors.title) {
        const titleEl = document.getElementById('taskTitleInput');
        titleEl.classList.add('is-invalid');
        document.getElementById('titleErrorFeedback').textContent = validation.errors.title;
      }
      if (validation.errors.category) {
        document.getElementById('taskCategoryInput').classList.add('is-invalid');
      }
      if (validation.errors.priority) {
        document.getElementById('taskPriorityInput').classList.add('is-invalid');
      }
      if (validation.errors.dueDate) {
        const dateEl = document.getElementById('taskDueDateInput');
        dateEl.classList.add('is-invalid');
        document.getElementById('dateErrorFeedback').textContent = validation.errors.dueDate;
      }
      return;
    }

    const todayStr = getLocalDateString(0);

    if (taskId) {
      const index = appState.tasks.findIndex((t) => t.id === taskId);
      if (index !== -1) {
        const previousTask = { ...appState.tasks[index] };
        const updatedTask = {
          ...previousTask,
          title: title.trim(),
          description,
          category,
          priority,
          dueDate,
        };
        appState.tasks[index] = updatedTask;
        saveTasksToStorage();

        const deadlineAlert = evaluateTaskDeadlineNotification(updatedTask, previousTask, todayStr);
        if (isTaskOverdue(updatedTask, todayStr)) {
          appState.notifiedOverdueTaskIds.add(updatedTask.id);
        } else {
          appState.notifiedOverdueTaskIds.delete(updatedTask.id);
        }

        renderApp();
        taskFormModalInstance?.hide();

        if (deadlineAlert.triggered) {
          showNotification(deadlineAlert.message, deadlineAlert.type, {
            title: deadlineAlert.title,
            urgentReason: deadlineAlert.reason,
            delay: 5500,
          });
        } else {
          showNotification('Task updated successfully.', 'success');
        }

        if (appState.firebaseUid && firebaseModule) {
          await firebaseModule.saveTaskToCloud(appState.firebaseUid, updatedTask, false);
        }
      }
    } else {
      const newTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: title.trim(),
        description,
        category,
        priority,
        dueDate,
        completed: false,
        createdAt: Date.now(),
      };
      appState.tasks.unshift(newTask);
      saveTasksToStorage();

      const deadlineAlert = evaluateTaskDeadlineNotification(newTask, null, todayStr);
      if (isTaskOverdue(newTask, todayStr)) {
        appState.notifiedOverdueTaskIds.add(newTask.id);
      }

      renderApp();
      taskFormModalInstance?.hide();

      if (deadlineAlert.triggered) {
        showNotification(deadlineAlert.message, deadlineAlert.type, {
          title: deadlineAlert.title,
          urgentReason: deadlineAlert.reason,
          delay: 5500,
        });
      } else {
        showNotification('New task added to your planner.', 'success');
      }

      if (appState.firebaseUid && firebaseModule) {
        await firebaseModule.saveTaskToCloud(appState.firebaseUid, newTask, true);
      }
    }
  }

  /**
   * Toggles the completed state of a task.
   */
  async function toggleTaskCompletion(taskId) {
    if (!requireAuthForTaskAction('complete a task')) return;
    const task = appState.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const previousTask = { ...task };
    const todayStr = getLocalDateString(0);
    task.completed = !task.completed;
    saveTasksToStorage();
    renderApp();

    if (task.completed) {
      appState.notifiedOverdueTaskIds.delete(task.id);
      showNotification(`Marked "${task.title}" as completed!`, 'success');
    } else {
      const deadlineAlert = evaluateTaskDeadlineNotification(task, previousTask, todayStr);
      if (isTaskOverdue(task, todayStr)) {
        appState.notifiedOverdueTaskIds.add(task.id);
      }
      if (deadlineAlert.triggered) {
        showNotification(deadlineAlert.message, deadlineAlert.type, {
          title: deadlineAlert.title,
          urgentReason: deadlineAlert.reason,
          delay: 5500,
        });
      } else {
        showNotification(`Moved "${task.title}" back to pending.`, 'primary');
      }
    }

    if (appState.firebaseUid && firebaseModule) {
      await firebaseModule.saveTaskToCloud(appState.firebaseUid, task, false);
    }
  }

  function promptDeleteTask(taskId) {
    if (!requireAuthForTaskAction('delete a task')) return;
    const task = appState.tasks.find((t) => t.id === taskId);
    if (!task) return;

    appState.taskIdPendingDelete = taskId;
    const msgEl = document.getElementById('deleteModalMessage');
    if (msgEl) {
      msgEl.textContent = `Are you sure you want to delete "${task.title}"? This action cannot be undone.`;
    }
    deleteConfirmModalInstance?.show();
  }

  async function confirmDeleteTask() {
    if (!requireAuthForTaskAction('delete a task')) return;
    if (!appState.taskIdPendingDelete) return;
    const targetId = appState.taskIdPendingDelete;
    appState.tasks = appState.tasks.filter((t) => t.id !== targetId);
    appState.taskIdPendingDelete = null;

    saveTasksToStorage();
    renderApp();
    deleteConfirmModalInstance?.hide();
    showNotification('Task deleted from planner.', 'danger');

    if (appState.firebaseUid && firebaseModule) {
      await firebaseModule.deleteTaskFromCloud(appState.firebaseUid, targetId);
    }
  }

  function resetAllFilters() {
    if (!requireAuthForTaskAction('filter or search tasks')) return;
    appState.searchQuery = '';
    appState.categoryFilter = 'All';
    appState.priorityFilter = 'All';

    document.getElementById('searchTaskInput').value = '';
    document.getElementById('filterCategorySelect').value = 'All';
    document.getElementById('filterPrioritySelect').value = 'All';

    renderApp();
  }

  function closeMobileSidebar() {
    document.getElementById('appSidebar')?.classList.remove('open');
    document.getElementById('sidebarOverlay')?.classList.remove('show');
  }

  function openMobileSidebar() {
    document.getElementById('appSidebar')?.classList.add('open');
    document.getElementById('sidebarOverlay')?.classList.add('show');
  }

  /**
   * Handles Student Sign Up Form submission.
   * Registers the user in Local Storage (and backend if available), initializes an isolated task workspace
   * under their unique user ID, and redirects them to the Login page (does not auto-login).
   */
  async function handleSignupSubmit(event) {
    event.preventDefault();
    ['signupNameInput', 'signupEmailInput', 'signupPasswordInput', 'signupConfirmPasswordInput'].forEach(
      (id) => document.getElementById(id)?.classList.remove('is-invalid')
    );

    const name = document.getElementById('signupNameInput').value;
    const email = document.getElementById('signupEmailInput').value;
    const department = document.getElementById('signupDepartmentInput').value || 'BS Software Engineering';
    const semester = document.getElementById('signupSemesterInput').value || '6th Semester';
    const password = document.getElementById('signupPasswordInput').value;
    const confirmPassword = document.getElementById('signupConfirmPasswordInput').value;

    const validation = validateSignupInput({ name, email, password, confirmPassword });
    if (!validation.valid) {
      if (validation.errors.name) {
        document.getElementById('signupNameInput').classList.add('is-invalid');
        document.getElementById('signupNameError').textContent = validation.errors.name;
      }
      if (validation.errors.email) {
        document.getElementById('signupEmailInput').classList.add('is-invalid');
        document.getElementById('signupEmailError').textContent = validation.errors.email;
      }
      if (validation.errors.password) {
        document.getElementById('signupPasswordInput').classList.add('is-invalid');
        document.getElementById('signupPasswordError').textContent = validation.errors.password;
      }
      if (validation.errors.confirmPassword) {
        document.getElementById('signupConfirmPasswordInput').classList.add('is-invalid');
        document.getElementById('signupConfirmPasswordError').textContent =
          validation.errors.confirmPassword;
      }
      return;
    }

    const registration = registerUserRecord(appState.registeredUsers, {
      name,
      email,
      password,
      confirmPassword,
      department,
      semester,
    });

    if (!registration.ok) {
      document.getElementById('signupEmailInput').classList.add('is-invalid');
      document.getElementById('signupEmailError').textContent =
        registration.error || 'Could not register account.';
      showNotification(registration.error || 'Account already exists. Please log in.', 'warning');
      return;
    }

    appState.registeredUsers = registration.users;
    saveRegisteredUsersToStorage();

    // Initialize an empty user-scoped task list & profile under their unique userId
    const newUserId = registration.user.id;
    try {
      window.localStorage.setItem(getUserTasksStorageKey(newUserId), JSON.stringify([]));
      window.localStorage.setItem(
        getUserProfileStorageKey(newUserId),
        JSON.stringify({
          ...getDefaultProfile(),
          ...registration.user,
          id: newUserId,
        })
      );
    } catch (err) {
      console.error('Error initializing new user storage:', err);
    }

    document.getElementById('signupForm').reset();

    // Pre-fill Login email for convenience and redirect to Login page (login.html) as required
    const loginEmailEl = document.getElementById('loginEmailInput');
    const loginPasswordEl = document.getElementById('loginPasswordInput');
    if (loginEmailEl) loginEmailEl.value = registration.user.email;
    if (loginPasswordEl) loginPasswordEl.value = '';

    showNotification(
      `Account created for ${registration.user.name}! Redirecting to Login...`,
      'success'
    );
    navigateToPage('login', null, {
      queryParams: `registered=1&email=${encodeURIComponent(registration.user.email)}`,
    });

    // Best-effort sync with optional Node backend
    fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, department, semester }),
    }).catch(() => {
      // Ignore when running purely client-side
    });
  }

  /**
   * Handles Student Login Form submission.
   * Validates credentials against registered users in Local Storage, creates an authenticated session,
   * loads that user's separate tasks by unique user ID, and redirects to the Dashboard.
   */
  async function handleLoginSubmit(event) {
    event.preventDefault();
    ['loginEmailInput', 'loginPasswordInput'].forEach((id) =>
      document.getElementById(id)?.classList.remove('is-invalid')
    );

    const email = document.getElementById('loginEmailInput').value;
    const password = document.getElementById('loginPasswordInput').value;

    const validation = validateLoginInput({ email, password });
    if (!validation.valid) {
      if (validation.errors.email) {
        document.getElementById('loginEmailInput').classList.add('is-invalid');
        document.getElementById('loginEmailError').textContent = validation.errors.email;
      }
      if (validation.errors.password) {
        document.getElementById('loginPasswordInput').classList.add('is-invalid');
        document.getElementById('loginPasswordError').textContent = validation.errors.password;
      }
      return;
    }

    loadRegisteredUsersFromStorage();
    const authResult = authenticateUserRecord(appState.registeredUsers, { email, password });

    if (!authResult.ok) {
      if (authResult.noAccount) {
        document.getElementById('loginEmailInput').classList.add('is-invalid');
        document.getElementById('loginEmailError').textContent = authResult.error;
        // If visitor has no account, redirect them to Sign Up (signup.html) and pre-fill their email
        const signupEmailEl = document.getElementById('signupEmailInput');
        if (signupEmailEl) signupEmailEl.value = email.trim();
        showNotification(
          'No account found for that email. Redirecting to Sign Up...',
          'warning'
        );
        navigateToPage('signup', null, {
          queryParams: `no_account=1&email=${encodeURIComponent(email.trim())}`,
        });
        return;
      }

      if (authResult.errorField === 'password') {
        document.getElementById('loginPasswordInput').classList.add('is-invalid');
        document.getElementById('loginPasswordError').textContent = authResult.error;
      } else {
        document.getElementById('loginEmailInput').classList.add('is-invalid');
        document.getElementById('loginEmailError').textContent = authResult.error;
      }
      showNotification(authResult.error || 'Invalid login credentials.', 'danger');
      return;
    }

    // Establish authenticated session & load this user's isolated tasks
    appState.isAuthenticated = true;
    appState.currentUser = {
      ...getDefaultProfile(),
      ...authResult.user,
      id: authResult.user.id,
    };
    saveAuthSessionToStorage(appState.currentUser);
    loadCurrentUserWorkspaceFromStorage();

    document.getElementById('loginForm').reset();
    showNotification(`Welcome back, ${appState.userProfile.name}!`, 'success');
    navigateToPage('workspace', 'dashboard');
    checkAndNotifyOverdueTasks();

    // Best-effort sync with optional Node backend
    fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.token) {
          appState.authTokenMemory = data.token;
        }
      })
      .catch(() => {
        // Ignore offline error
      });
  }

  /**
   * Handles Google Cloud Auth Sign-In for Firestore database synchronization.
   */
  async function handleGoogleCloudLogin() {
    if (!firebaseModule) {
      showNotification('Cloud authentication module is initializing...', 'warning');
      return;
    }
    try {
      const cred = await firebaseModule.signInWithPopup(
        firebaseModule.auth,
        firebaseModule.googleProvider
      );
      if (cred && cred.user) {
        appState.isAuthenticated = true;
        appState.currentUser = {
          ...getDefaultProfile(),
          id: cred.user.uid,
          name: cred.user.displayName || 'Student',
          email: (cred.user.email || 'student@apnaplanner.edu.pk').toLowerCase(),
        };
        saveAuthSessionToStorage(appState.currentUser);
        loadCurrentUserWorkspaceFromStorage();
      }
      navigateToPage('workspace', 'dashboard');
      showNotification('Signed in with Google Cloud Auth and synced with Firestore!', 'success');
    } catch (err) {
      showNotification('Google sign-in popup was closed or blocked in preview.', 'warning');
    }
  }

  /**
   * Handles User Profile Update Form submission.
   */
  async function handleProfileEditSubmit(event) {
    event.preventDefault();
    if (!requireAuthForTaskAction('update your profile')) return;
    ['profileNameInput', 'profileEmailInput', 'profileUniversityInput', 'profileDepartmentInput'].forEach(
      (id) => document.getElementById(id)?.classList.remove('is-invalid')
    );

    const name = document.getElementById('profileNameInput').value;
    const email = document.getElementById('profileEmailInput').value;
    const university = document.getElementById('profileUniversityInput').value;
    const department = document.getElementById('profileDepartmentInput').value;
    const semester = document.getElementById('profileSemesterInput').value;
    const rollNumber = document.getElementById('profileRollInput').value.trim() || 'FA23-BSE-042';
    const bio = document.getElementById('profileBioInput').value.trim();
    const emailReminders = document.getElementById('profileEmailRemindersSwitch').checked;
    const weeklyDigest = document.getElementById('profileWeeklyDigestSwitch').checked;

    const validation = validateProfileInput({ name, email, university, department });
    if (!validation.valid) {
      if (validation.errors.name) document.getElementById('profileNameInput').classList.add('is-invalid');
      if (validation.errors.email) document.getElementById('profileEmailInput').classList.add('is-invalid');
      if (validation.errors.university)
        document.getElementById('profileUniversityInput').classList.add('is-invalid');
      if (validation.errors.department)
        document.getElementById('profileDepartmentInput').classList.add('is-invalid');
      return;
    }

    appState.userProfile = {
      ...appState.userProfile,
      id: appState.currentUser?.id || appState.userProfile.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      university: university.trim(),
      department: department.trim(),
      semester,
      rollNumber,
      bio,
      emailReminders,
      weeklyDigest,
    };

    saveProfileToStorage();
    renderApp();
    showNotification('Student profile and account settings updated.', 'success');

    if (appState.firebaseUid && firebaseModule) {
      await firebaseModule.saveCloudUserProfile(appState.firebaseUid, appState.userProfile);
    }
  }

  /**
   * Handles Customer Support Feedback Form submission.
   */
  async function handleSupportFeedbackSubmit(event) {
    event.preventDefault();
    ['supportNameInput', 'supportTopicSelect', 'supportSubjectInput', 'supportMessageInput'].forEach(
      (id) => document.getElementById(id)?.classList.remove('is-invalid')
    );

    const name = document.getElementById('supportNameInput').value;
    const topic = document.getElementById('supportTopicSelect').value;
    const subject = document.getElementById('supportSubjectInput').value;
    const message = document.getElementById('supportMessageInput').value;

    const validation = validateSupportInput({ name, topic, subject, message });
    if (!validation.valid) {
      if (validation.errors.name) document.getElementById('supportNameInput').classList.add('is-invalid');
      if (validation.errors.topic) document.getElementById('supportTopicSelect').classList.add('is-invalid');
      if (validation.errors.subject)
        document.getElementById('supportSubjectInput').classList.add('is-invalid');
      if (validation.errors.message)
        document.getElementById('supportMessageInput').classList.add('is-invalid');
      return;
    }

    const newTicket = {
      id: `ticket-${Date.now()}`,
      name: name.trim(),
      topic,
      subject: subject.trim(),
      message: message.trim(),
      status: 'open',
      createdAt: Date.now(),
    };

    appState.supportTickets.unshift(newTicket);
    saveTicketsToStorage();
    document.getElementById('supportSubjectInput').value = '';
    document.getElementById('supportMessageInput').value = '';
    renderSupportTicketsHistory();
    showNotification('Support request submitted! Our team will respond shortly.', 'success');

    if (appState.firebaseUid && firebaseModule) {
      await firebaseModule.saveSupportTicketToCloud(appState.firebaseUid, newTicket);
    }
  }

  /**
   * Handles user Logout action across top navbar, sidebar, and profile page.
   * Clears authentication session and returns the user to the Landing Page.
   */
  async function handleLogout() {
    if (appState.authTokenMemory) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${appState.authTokenMemory}` },
        });
      } catch {
        // Ignore offline error
      }
    }

    if (firebaseModule && firebaseModule.auth?.currentUser) {
      try {
        await firebaseModule.signOut(firebaseModule.auth);
      } catch {
        // Ignore signout error
      }
    }

    taskFormModalInstance?.hide();
    deleteConfirmModalInstance?.hide();
    clearAuthSessionFromStorage();

    navigateToPage('landing', null, { replaceHistory: true });
    showNotification('You have been logged out. Returning to the Landing Page.', 'primary');
  }

  /**
   * Dynamically initializes Firebase Firestore connection validation and auth listener.
   */
  async function initFirebaseIntegration() {
    try {
      const mod = await import('./firebase-db.js');
      firebaseModule = mod;
      await mod.testConnection();

      mod.onAuthStateChanged(mod.auth, async (user) => {
        if (user && user.uid) {
          appState.firebaseUid = user.uid;
          const cloudProfile = await mod.ensureCloudUserProfile(user, appState.userProfile);
          if (cloudProfile) {
            appState.userProfile = {
              ...appState.userProfile,
              name: cloudProfile.name || appState.userProfile.name,
              university: cloudProfile.university || appState.userProfile.university,
              department: cloudProfile.department || appState.userProfile.department,
              semester: cloudProfile.semester || appState.userProfile.semester,
              rollNumber: cloudProfile.rollNumber || appState.userProfile.rollNumber,
              bio: cloudProfile.bio || appState.userProfile.bio,
              email: user.email || appState.userProfile.email,
            };
            saveProfileToStorage();
            renderProfilePage();
          }

          if (unsubscribeCloudTasks) unsubscribeCloudTasks();
          unsubscribeCloudTasks = mod.subscribeToUserTasks(user.uid, (cloudTasks) => {
            if (cloudTasks.length > 0) {
              appState.tasks = cloudTasks;
              saveTasksToStorage();
              renderApp();
            } else {
              // Seed current local tasks to Firestore for newly signed-in user
              appState.tasks.forEach((t) => mod.saveTaskToCloud(user.uid, t, true));
            }
          });
        } else {
          appState.firebaseUid = null;
          if (unsubscribeCloudTasks) {
            unsubscribeCloudTasks();
            unsubscribeCloudTasks = null;
          }
        }
      });
    } catch (err) {
      // Runs smoothly in pure Local Storage mode if Firebase module isn't bundled (e.g., Live Server)
      console.info('Running in Local Storage mode.');
    }
  }

  /**
   * Initializes event listeners and Bootstrap modal instances.
   */
  function initApp() {
    const dateDisplay = document.getElementById('currentDateDisplay');
    if (dateDisplay) {
      const now = new Date();
      dateDisplay.textContent = now.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }

    const taskModalEl = document.getElementById('taskFormModal');
    const deleteModalEl = document.getElementById('deleteConfirmModal');
    if (window.bootstrap && window.bootstrap.Modal) {
      if (taskModalEl) taskFormModalInstance = new window.bootstrap.Modal(taskModalEl);
      if (deleteModalEl) deleteConfirmModalInstance = new window.bootstrap.Modal(deleteModalEl);
    }

    loadStateFromStorage();

    // Detect active multi-page HTML document (e.g. index.html, about.html, features.html, support.html,
    // login.html, signup.html, dashboard.html, tasks.html, today.html, upcoming.html, calendar.html,
    // completed.html, profile.html, settings.html)
    const activeMultiPage = detectMultiPageRoute(
      window.location.pathname,
      document.body?.dataset?.page || '',
      window.location.hash
    );

    // 1. Strict Multi-Page Authentication Guard on Load:
    // - If a logged-out user tries to access any protected HTML page directly, redirect to login.html
    if (activeMultiPage.isProtected && !appState.isAuthenticated) {
      window.location.replace('login.html?auth_required=1');
      return;
    }

    // - If a logged-in user visits login.html or signup.html, redirect to dashboard.html
    if (
      appState.isAuthenticated &&
      (activeMultiPage.page === 'login' || activeMultiPage.page === 'signup')
    ) {
      window.location.replace('dashboard.html');
      return;
    }

    // 2. Also support URL hash or query overrides if navigated via #report or ?page=...
    const requestedRoute = parseRouteFromLocation(window.location.hash, window.location.search);
    if (requestedRoute.page) {
      navigateToPage(requestedRoute.page, requestedRoute.view || activeMultiPage.view, {
        replaceHistory: true,
        stayInDocument:
          requestedRoute.page === activeMultiPage.page ||
          (activeMultiPage.htmlFile === 'dashboard.html' && requestedRoute.page === 'report'),
      });
    } else {
      navigateToPage(activeMultiPage.page, activeMultiPage.view, {
        replaceHistory: true,
        skipAuthNotice: true,
        stayInDocument: true,
      });
    }

    // 3. Handle URL query notifications on login.html and signup.html
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const prefillEmail = searchParams.get('email');
      if (prefillEmail) {
        const loginEmailEl = document.getElementById('loginEmailInput');
        if (loginEmailEl) loginEmailEl.value = prefillEmail;
        const signupEmailEl = document.getElementById('signupEmailInput');
        if (signupEmailEl) signupEmailEl.value = prefillEmail;
      }
      if (searchParams.get('registered') === '1') {
        showNotification(
          'Registration complete! Please log in with your credentials to open your Dashboard.',
          'success'
        );
      } else if (searchParams.get('auth_required') === '1') {
        showNotification(
          'Please log in or sign up to access protected workspace pages and task features.',
          'warning'
        );
      } else if (searchParams.get('no_account') === '1') {
        showNotification(
          'No account found for that email address. Please Sign Up below.',
          'warning'
        );
      }
    } catch {
      // Ignore query parsing error
    }

    // 4. Protect Browser Back/Forward Cache (BFCache) after Logout
    window.addEventListener('pageshow', () => {
      loadAuthSessionFromStorage();
      const routeNow = detectMultiPageRoute(
        window.location.pathname,
        document.body?.dataset?.page || '',
        window.location.hash
      );
      if (routeNow.isProtected && !appState.isAuthenticated) {
        window.location.replace('login.html?auth_required=1');
      } else {
        updateNavigationForAuthState();
      }
    });

    window.addEventListener('hashchange', () => {
      if (isHandlingPopState) return;
      const fromHash = parseRouteFromLocation(window.location.hash, window.location.search);
      if (!fromHash.page) return;
      navigateToPage(fromHash.page, fromHash.view, {
        replaceHistory: true,
        stayInDocument:
          activeMultiPage.htmlFile === 'dashboard.html' &&
          (fromHash.page === 'report' || fromHash.page === 'workspace'),
      });
    });

    checkAndNotifyOverdueTasks();
    window.setInterval(checkAndNotifyOverdueTasks, 30000);
    initFirebaseIntegration();

    // Workspace Task Views Navigation (Dashboard, All Tasks, Today, Upcoming, Completed)
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetView = btn.getAttribute('data-view') || 'dashboard';
        navigateToPage('workspace', targetView);
      });
    });

    // Dedicated Page Navigation (Landing, Sign Up, Login, Profile, About, Support, Report)
    document.querySelectorAll('[data-nav-page]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetPage = btn.getAttribute('data-nav-page');
        if (targetPage) {
          navigateToPage(targetPage);
        }
      });
    });

    // Hero CTA Buttons
    document.getElementById('heroGetStartedBtn')?.addEventListener('click', () => {
      navigateToPage(appState.isAuthenticated ? 'workspace' : 'signup', 'dashboard');
    });
    document.getElementById('heroLoginBtn')?.addEventListener('click', () => {
      navigateToPage(appState.isAuthenticated ? 'workspace' : 'login', 'dashboard');
    });
    document.getElementById('heroOpenDashboardBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('open the dashboard and manage tasks')) return;
      navigateToPage('workspace', 'dashboard');
    });

    // Sidebar Category Quick Filter
    document.querySelectorAll('.category-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!requireAuthForTaskAction('filter tasks by category')) return;
        const clickedCat = btn.getAttribute('data-category');
        if (appState.categoryFilter === clickedCat) {
          appState.categoryFilter = 'All';
        } else {
          appState.categoryFilter = clickedCat;
        }
        document.getElementById('filterCategorySelect').value = appState.categoryFilter;
        navigateToPage('workspace', appState.currentView);
      });
    });

    document.getElementById('clearSidebarCatBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('manage task filters')) return;
      appState.categoryFilter = 'All';
      document.getElementById('filterCategorySelect').value = 'All';
      renderApp();
    });

    // Mobile Sidebar Drawer toggles
    document.getElementById('openSidebarBtn')?.addEventListener('click', openMobileSidebar);
    document.getElementById('closeSidebarBtn')?.addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebarOverlay')?.addEventListener('click', closeMobileSidebar);

    // Search, Filter & Sort Controls (All protected by authentication check)
    document.getElementById('searchTaskInput')?.addEventListener('input', (e) => {
      if (!requireAuthForTaskAction('search tasks')) {
        e.target.value = '';
        return;
      }
      appState.searchQuery = e.target.value;
      renderTasksList();
    });

    document.getElementById('filterCategorySelect')?.addEventListener('change', (e) => {
      if (!requireAuthForTaskAction('filter tasks')) return;
      appState.categoryFilter = e.target.value;
      renderTasksList();
    });

    document.getElementById('filterPrioritySelect')?.addEventListener('change', (e) => {
      if (!requireAuthForTaskAction('filter tasks')) return;
      appState.priorityFilter = e.target.value;
      renderTasksList();
    });

    document.getElementById('sortTasksSelect')?.addEventListener('change', (e) => {
      if (!requireAuthForTaskAction('sort tasks')) return;
      appState.sortBy = e.target.value;
      renderTasksList();
    });

    document.getElementById('clearAllFiltersBtn')?.addEventListener('click', resetAllFilters);
    document.getElementById('emptyStateResetFilterBtn')?.addEventListener('click', resetAllFilters);

    // Add Task Buttons
    document.getElementById('openAddTaskModalBtn')?.addEventListener('click', openAddTaskModal);
    document.getElementById('emptyStateAddBtn')?.addEventListener('click', openAddTaskModal);

    // Task Form Submission
    document.getElementById('taskForm')?.addEventListener('submit', handleTaskFormSubmit);

    // Delegated Task Card Actions (Complete / Edit / Delete) on Tasks Grid & Calendar Selected Day List
    ['tasksContainer', 'selectedDayTasksList'].forEach((containerId) => {
      document.getElementById(containerId)?.addEventListener('click', (e) => {
        const actionBtn = e.target.closest('[data-action]');
        if (!actionBtn) return;

        if (!requireAuthForTaskAction('manage tasks')) return;

        const action = actionBtn.getAttribute('data-action');
        const taskId = actionBtn.getAttribute('data-task-id');
        if (!taskId) return;

        if (action === 'toggle') {
          toggleTaskCompletion(taskId);
        } else if (action === 'edit') {
          openEditTaskModal(taskId);
        } else if (action === 'delete') {
          promptDeleteTask(taskId);
        }
      });
    });

    // Academic Monthly Calendar Controls (calendar.html)
    document.getElementById('calendarPrevMonthBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('browse your task calendar')) return;
      const d = new Date(appState.calendarYear, appState.calendarMonth - 1, 1);
      appState.calendarYear = d.getFullYear();
      appState.calendarMonth = d.getMonth();
      renderCalendarPage();
    });

    document.getElementById('calendarNextMonthBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('browse your task calendar')) return;
      const d = new Date(appState.calendarYear, appState.calendarMonth + 1, 1);
      appState.calendarYear = d.getFullYear();
      appState.calendarMonth = d.getMonth();
      renderCalendarPage();
    });

    document.getElementById('calendarTodayBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('browse your task calendar')) return;
      const today = new Date();
      appState.calendarYear = today.getFullYear();
      appState.calendarMonth = today.getMonth();
      appState.selectedCalendarDate = getLocalDateString(0, today);
      renderCalendarPage();
    });

    document.getElementById('calendarDaysGrid')?.addEventListener('click', (e) => {
      const cell = e.target.closest('[data-calendar-date]');
      if (!cell) return;
      const dateStr = cell.getAttribute('data-calendar-date');
      if (dateStr) {
        appState.selectedCalendarDate = dateStr;
        renderCalendarPage();
      }
    });

    document.getElementById('addTaskForSelectedDateBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('schedule a task on the calendar')) return;
      openAddTaskModal();
      const dateInput = document.getElementById('taskDueDateInput');
      if (dateInput && appState.selectedCalendarDate) {
        dateInput.value = appState.selectedCalendarDate;
      }
    });

    // Confirm Delete Modal Button
    document.getElementById('confirmDeleteTaskBtn')?.addEventListener('click', confirmDeleteTask);

    // Clear Completed Tasks Button
    document.getElementById('clearCompletedBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('clear completed tasks')) return;
      const completedTasks = appState.tasks.filter((t) => t.completed);
      if (completedTasks.length === 0) return;
      appState.tasks = appState.tasks.filter((t) => !t.completed);
      saveTasksToStorage();
      renderApp();
      showNotification(`Cleared ${completedTasks.length} completed task(s).`, 'primary');

      if (appState.firebaseUid && firebaseModule) {
        completedTasks.forEach((t) =>
          firebaseModule.deleteTaskFromCloud(appState.firebaseUid, t.id)
        );
      }
    });

    // Reset Sample Tasks Button
    document.getElementById('resetSampleDataBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('manage sample tasks')) return;
      const userId = appState.currentUser?.id || 'user-demo-student';
      appState.tasks = getSampleTasks().map((t) => ({ ...t, userId }));
      saveTasksToStorage();
      resetAllFilters();
      navigateToPage('workspace', 'dashboard');
      showNotification('Restored default university sample tasks for your account.', 'primary');
    });

    // Offline Backup: Export Tasks to JSON File & Import Tasks from JSON File
    function handleExportTasksJson() {
      if (!requireAuthForTaskAction('export tasks')) return;
      const todayStr = getLocalDateString(0);
      const jsonContent = serializeTasksToBackupJson(appState.tasks, todayStr);
      const blob = new Blob([jsonContent], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `apna-planner-tasks-${todayStr}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      showNotification(
        `Exported ${appState.tasks.length} task(s) to apna-planner-tasks-${todayStr}.json.`,
        'success'
      );
    }

    function triggerImportFilePicker() {
      if (!requireAuthForTaskAction('import tasks')) return;
      const fileInput = document.getElementById('importTasksFileInput');
      if (fileInput) {
        fileInput.value = '';
        fileInput.click();
      }
    }

    async function handleImportTasksFileChange(event) {
      if (!requireAuthForTaskAction('import tasks')) return;
      const fileInput = event.target;
      const file = fileInput?.files?.[0];
      if (!file) return;

      try {
        const rawText = await file.text();
        const todayStr = getLocalDateString(0);
        const result = parseAndValidateImportedTasks(rawText, todayStr);
        if (!result.valid) {
          showNotification(result.error, 'danger');
          fileInput.value = '';
          return;
        }

        const userId = appState.currentUser?.id || 'user-demo-student';
        appState.tasks = result.tasks.map((t) => ({ ...t, userId }));
        saveTasksToStorage();
        resetAllFilters();
        navigateToPage('workspace', appState.currentView);
        checkAndNotifyOverdueTasks();

        const skippedNote =
          result.skippedCount > 0 ? ` (${result.skippedCount} invalid record(s) skipped)` : '';
        showNotification(
          `Imported ${result.tasks.length} task(s) from JSON backup successfully!${skippedNote}`,
          'success'
        );

        if (appState.firebaseUid && firebaseModule) {
          for (const task of appState.tasks) {
            await firebaseModule.saveTaskToCloud(appState.firebaseUid, task, true);
          }
        }
      } catch {
        showNotification('Failed to read the selected JSON backup file.', 'danger');
      } finally {
        fileInput.value = '';
      }
    }

    document
      .getElementById('exportTasksJsonBtn')
      ?.addEventListener('click', handleExportTasksJson);
    document
      .getElementById('sidebarExportJsonBtn')
      ?.addEventListener('click', handleExportTasksJson);
    document
      .getElementById('importTasksJsonBtn')
      ?.addEventListener('click', triggerImportFilePicker);
    document
      .getElementById('sidebarImportJsonBtn')
      ?.addEventListener('click', triggerImportFilePicker);
    document
      .getElementById('importTasksFileInput')
      ?.addEventListener('change', handleImportTasksFileChange);

    // Printable Semester Schedule / PDF Report View Controls
    document.getElementById('reportFilterScopeSelect')?.addEventListener('change', (e) => {
      if (!requireAuthForTaskAction('view schedule reports')) return;
      appState.reportScope = e.target.value || 'all';
      renderScheduleReportPage();
    });

    document.getElementById('printScheduleReportBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('print schedule reports')) return;
      renderScheduleReportPage();
      showNotification(
        'Opening browser Print / Save as PDF dialog for your Semester Schedule Report...',
        'primary'
      );
      if (typeof window.print === 'function') {
        window.print();
      }
    });

    document.getElementById('downloadHtmlReportBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('download schedule reports')) return;
      const todayStr = getLocalDateString(0);
      const report = buildSemesterScheduleReport(
        appState.tasks,
        appState.userProfile,
        { scope: appState.reportScope },
        todayStr
      );
      const htmlContent = buildStandaloneReportHtml(report);
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `apna-planner-semester-schedule-${todayStr}.html`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      showNotification(
        `Downloaded printable report (apna-planner-semester-schedule-${todayStr}.html).`,
        'success'
      );
    });

    // Sign Up, Login, Google Auth, Forgot Password & Logout Listeners
    document.getElementById('signupForm')?.addEventListener('submit', handleSignupSubmit);
    document.getElementById('loginForm')?.addEventListener('submit', handleLoginSubmit);
    document.getElementById('signupGoogleBtn')?.addEventListener('click', handleGoogleCloudLogin);
    document.getElementById('loginGoogleBtn')?.addEventListener('click', handleGoogleCloudLogin);

    document.getElementById('fillDemoLoginBtn')?.addEventListener('click', () => {
      document.getElementById('loginEmailInput').value = 'student@apnaplanner.edu.pk';
      document.getElementById('loginPasswordInput').value = 'Student@123';
      showNotification('Demo student credentials filled. Click Login to continue.', 'primary');
    });

    document.getElementById('forgotPasswordBtn')?.addEventListener('click', () => {
      const panel = document.getElementById('forgotPasswordPanel');
      panel?.classList.toggle('d-none');
    });

    document.getElementById('sendPasswordResetBtn')?.addEventListener('click', () => {
      const resetEmail = document.getElementById('resetPasswordEmailInput').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail)) {
        showNotification('Please enter a valid student email for password recovery.', 'warning');
        return;
      }
      document.getElementById('forgotPasswordPanel')?.classList.add('d-none');
      showNotification(`Password recovery instructions sent to ${resetEmail}.`, 'success');
    });

    document.getElementById('topNavLogout')?.addEventListener('click', handleLogout);
    document.getElementById('topNavLogoutBtn')?.addEventListener('click', handleLogout);
    document.getElementById('sidebarLogoutBtn')?.addEventListener('click', handleLogout);
    document.getElementById('profileLogoutBtn')?.addEventListener('click', handleLogout);
    document.getElementById('settingsLogoutBtn')?.addEventListener('click', handleLogout);

    // Customizable Theme Switcher (Default, Light, Dark) in Header, Profile & Settings
    document.querySelectorAll('[data-theme-option]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const selectedTheme = btn.getAttribute('data-theme-option') || 'default';
        applyTheme(selectedTheme, true);
        renderSettingsPage();
      });
    });

    document.getElementById('profileThemeSelect')?.addEventListener('change', (e) => {
      const selectedTheme = e.target.value || 'default';
      applyTheme(selectedTheme, true);
      renderSettingsPage();
    });

    document.getElementById('settingsSavePrefsBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('save workspace settings')) return;
      const emailRemEl = document.getElementById('profileEmailRemindersSwitch');
      const weeklyDigEl = document.getElementById('profileWeeklyDigestSwitch');
      if (emailRemEl) appState.userProfile.emailReminders = Boolean(emailRemEl.checked);
      if (weeklyDigEl) appState.userProfile.weeklyDigest = Boolean(weeklyDigEl.checked);
      saveProfileToStorage();
      showNotification('Workspace notification and reminder preferences saved.', 'success');
    });

    document.getElementById('settingsClearAllTasksBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('clear all tasks')) return;
      appState.tasks = [];
      saveTasksToStorage();
      renderApp();
      showNotification('Cleared all tasks in your workspace.', 'danger');
    });

    // User Profile Edit Form & Profile Picture Upload
    document.getElementById('profileEditForm')?.addEventListener('submit', handleProfileEditSubmit);

    document.getElementById('uploadProfileAvatarBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('upload a profile picture')) return;
      document.getElementById('profileAvatarFileInput')?.click();
    });

    document.getElementById('profileAvatarFileInput')?.addEventListener('change', (e) => {
      if (!requireAuthForTaskAction('upload a profile picture')) return;
      const file = e.target?.files?.[0];
      if (!file) return;

      if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
        showNotification('Please select a valid JPG, PNG, WebP, or GIF image file.', 'warning');
        e.target.value = '';
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        showNotification('Image file must be 5 MB or smaller.', 'warning');
        e.target.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
        const img = new Image();
        img.onload = () => {
          let finalDataUrl = rawDataUrl;
          try {
            const maxDim = 320;
            let width = img.naturalWidth || maxDim;
            let height = img.naturalHeight || maxDim;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
              finalDataUrl = canvas.toDataURL(outMime, 0.88);
            }
          } catch {
            finalDataUrl = rawDataUrl;
          }

          const check = validateProfileAvatarDataUrl(finalDataUrl);
          if (!check.valid) {
            showNotification(check.error || 'Invalid profile picture.', 'warning');
            return;
          }

          appState.userProfile.avatarUrl = check.avatarUrl;
          saveProfileToStorage();
          renderProfilePage();
          showNotification('Profile picture uploaded and saved to your account.', 'success');
        };
        img.onerror = () => {
          const check = validateProfileAvatarDataUrl(rawDataUrl);
          if (check.valid) {
            appState.userProfile.avatarUrl = check.avatarUrl;
            saveProfileToStorage();
            renderProfilePage();
            showNotification('Profile picture uploaded and saved to your account.', 'success');
          } else {
            showNotification('Could not read the selected image file.', 'warning');
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });

    document.getElementById('resetProfileAvatarBtn')?.addEventListener('click', () => {
      if (!requireAuthForTaskAction('reset your profile picture')) return;
      appState.userProfile.avatarUrl = DEFAULT_PROFILE_AVATAR;
      saveProfileToStorage();
      renderProfilePage();
      showNotification('Profile picture reset to default.', 'primary');
    });

    // Customer Support Category Cards & Feedback Form
    document.querySelectorAll('[data-support-topic]').forEach((card) => {
      card.addEventListener('click', () => {
        const topic = card.getAttribute('data-support-topic');
        const selectEl = document.getElementById('supportTopicSelect');
        if (selectEl && topic) {
          selectEl.value = topic;
          document.getElementById('supportSubjectInput')?.focus();
          showNotification(`Selected help category: ${topic}`, 'primary');
        }
      });
    });

    document
      .getElementById('supportFeedbackForm')
      ?.addEventListener('submit', handleSupportFeedbackSubmit);

    // Gemini Multi-Turn Academic Assistant Listeners
    renderGeminiChatThread();

    document.getElementById('geminiChatToggleBtn')?.addEventListener('click', () => {
      toggleGeminiChatPanel();
    });
    document.getElementById('sidebarOpenChatBtn')?.addEventListener('click', () => {
      closeMobileSidebar();
      toggleGeminiChatPanel(true);
    });
    document.getElementById('geminiChatCloseBtn')?.addEventListener('click', () => {
      toggleGeminiChatPanel(false);
    });

    document.getElementById('geminiRoleSelect')?.addEventListener('change', (e) => {
      const nextRole = e.target.value;
      if (CHAT_ROLES_CONFIG[nextRole]) {
        appState.activeChatRole = nextRole;
        const roleInfo = CHAT_ROLES_CONFIG[nextRole];
        appState.chatHistory = appendChatMessage(
          appState.chatHistory,
          'model',
          `Switched role to ${roleInfo.label} (${roleInfo.model}). ${roleInfo.welcomeMessage}`,
          {
            roleLabel: roleInfo.label,
            model: roleInfo.model,
          }
        );
        saveChatToStorage();
        renderGeminiChatThread();
      }
    });

    document.getElementById('geminiClearChatBtn')?.addEventListener('click', () => {
      const roleInfo = CHAT_ROLES_CONFIG[appState.activeChatRole] || CHAT_ROLES_CONFIG.study_planner;
      appState.chatHistory = appendChatMessage([], 'model', roleInfo.welcomeMessage, {
        roleLabel: roleInfo.label,
        model: roleInfo.model,
      });
      saveChatToStorage();
      renderGeminiChatThread();
      showNotification('Cleared conversation history.', 'primary');
    });

    document.querySelectorAll('[data-chat-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const promptText = btn.getAttribute('data-chat-prompt');
        if (promptText) {
          sendGeminiChatMessage(promptText);
        }
      });
    });

    document.getElementById('geminiChatForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inputEl = document.getElementById('geminiChatInput');
      if (inputEl && inputEl.value.trim()) {
        sendGeminiChatMessage(inputEl.value);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
}
