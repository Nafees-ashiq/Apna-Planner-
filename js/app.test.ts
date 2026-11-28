import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateStatistics,
  validateTaskInput,
  validateSignupInput,
  validateLoginInput,
  validateProfileInput,
  validateSupportInput,
  filterAndSortTasks,
  isTaskOverdue,
  evaluateTaskDeadlineNotification,
  detectNewlyOverdueTasks,
  CHAT_ROLES_CONFIG,
  buildPlannerChatContext,
  appendChatMessage,
  generateLocalAcademicAssistantReply,
  serializeTasksToBackupJson,
  parseAndValidateImportedTasks,
  buildSemesterScheduleReport,
  THEMES,
  resolveThemeConfig,
  getSampleTasks,
  getUserTasksStorageKey,
  getUserProfileStorageKey,
  isProtectedPage,
  resolveNavigationAccess,
  resolveTaskActionAccess,
  parseRouteFromLocation,
  resolveMultiPageFile,
  detectMultiPageRoute,
  shouldShowAiAssistantOnPage,
  buildCalendarMonthGrid,
  DEFAULT_PROFILE_AVATAR,
  validateProfileAvatarDataUrl,
  registerUserRecord,
  authenticateUserRecord,
} from './app.js';

const TODAY = '2026-11-27';

test('isTaskOverdue correctly identifies uncompleted past-due tasks', () => {
  assert.equal(isTaskOverdue({ dueDate: '2026-11-25', completed: false }, TODAY), true);
  assert.equal(isTaskOverdue({ dueDate: '2026-11-25', completed: true }, TODAY), false);
  assert.equal(isTaskOverdue({ dueDate: '2026-11-27', completed: false }, TODAY), false);
  assert.equal(isTaskOverdue({ dueDate: '2026-11-30', completed: false }, TODAY), false);
});

test('evaluateTaskDeadlineNotification triggers toast alerts for High priority tasks and overdue transitions', () => {
  // 1. Adding a High priority task (due today or upcoming) triggers high_priority toast
  const highTaskAdded = evaluateTaskDeadlineNotification(
    {
      id: 't1',
      title: 'Final Year Project Viva Slides',
      category: 'Projects',
      priority: 'High',
      dueDate: TODAY,
      completed: false,
    },
    null,
    TODAY
  );
  assert.equal(highTaskAdded.triggered, true);
  assert.equal(highTaskAdded.reason, 'high_priority');
  assert.equal(highTaskAdded.type, 'warning');
  assert.ok(highTaskAdded.message.includes('Final Year Project Viva Slides'));

  // 2. Adding a Medium priority task that is not overdue does not trigger urgent deadline toast
  const mediumTaskAdded = evaluateTaskDeadlineNotification(
    {
      id: 't2',
      title: 'Read Chapter 4 Notes',
      category: 'University',
      priority: 'Medium',
      dueDate: '2026-11-30',
      completed: false,
    },
    null,
    TODAY
  );
  assert.equal(mediumTaskAdded.triggered, false);

  // 3. Task becomes overdue when due date moves before today
  const prevPending = {
    id: 't3',
    title: 'Software Testing Lab Report',
    category: 'Assignments',
    priority: 'Medium',
    dueDate: '2026-11-28',
    completed: false,
  };
  const nowOverdue = {
    ...prevPending,
    dueDate: '2026-11-24',
  };
  const overdueTransition = evaluateTaskDeadlineNotification(nowOverdue, prevPending, TODAY);
  assert.equal(overdueTransition.triggered, true);
  assert.equal(overdueTransition.reason, 'overdue');
  assert.equal(overdueTransition.type, 'danger');
  assert.ok(overdueTransition.message.includes('has become overdue'));

  // 4. Adding a High priority task that is also already overdue triggers combined high_priority_overdue alert
  const highOverdueAdded = evaluateTaskDeadlineNotification(
    {
      id: 't4',
      title: 'Urgent Compiler Construction Submission',
      category: 'Assignments',
      priority: 'High',
      dueDate: '2026-11-20',
      completed: false,
    },
    null,
    TODAY
  );
  assert.equal(highOverdueAdded.triggered, true);
  assert.equal(highOverdueAdded.reason, 'high_priority_overdue');
  assert.equal(highOverdueAdded.type, 'danger');
});

test('detectNewlyOverdueTasks identifies newly overdue uncompleted tasks without duplicating notified IDs', () => {
  const sampleTasks = getSampleTasks(TODAY);
  // First pass with no previously notified IDs finds task-sample-2
  const firstCheck = detectNewlyOverdueTasks(sampleTasks, [], TODAY);
  assert.equal(firstCheck.newlyOverdueTasks.length, 1);
  assert.equal(firstCheck.newlyOverdueTasks[0].id, 'task-sample-2');

  // Second pass with activeOverdueIds already recorded returns 0 newly overdue tasks
  const secondCheck = detectNewlyOverdueTasks(sampleTasks, firstCheck.activeOverdueIds, TODAY);
  assert.equal(secondCheck.newlyOverdueTasks.length, 0);
});

test('calculateStatistics computes total, completed, pending, overdue, and view counts accurately', () => {
  const sampleTasks = getSampleTasks(TODAY);
  const stats = calculateStatistics(sampleTasks, TODAY);

  assert.equal(stats.total, 8);
  assert.equal(stats.completed, 2);
  assert.equal(stats.pending, 6);
  assert.equal(stats.overdue, 1);
  assert.equal(stats.completionRate, 25);
  assert.equal(stats.byPriority.High.total, 4);
  assert.equal(stats.byPriority.Medium.total, 3);
  assert.equal(stats.byPriority.Low.total, 1);
  assert.equal(stats.viewCounts.today, 2);
  assert.equal(stats.viewCounts.upcoming, 3);
  assert.equal(stats.viewCounts.completed, 2);
});

test('validateTaskInput enforces required title, valid category, priority, and date format', () => {
  const validResult = validateTaskInput({
    title: 'Software Engineering Viva Slides',
    category: 'Projects',
    priority: 'High',
    dueDate: '2026-11-30',
  });
  assert.equal(validResult.valid, true);

  const invalidResult = validateTaskInput({
    title: 'Hi',
    category: 'InvalidCat',
    priority: 'InvalidPrio',
    dueDate: '',
  });
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.title);
  assert.ok(invalidResult.errors.category);
  assert.ok(invalidResult.errors.priority);
  assert.ok(invalidResult.errors.dueDate);
});

test('validateSignupInput, validateLoginInput, validateProfileInput, and validateSupportInput enforce form rules', () => {
  assert.equal(
    validateSignupInput({
      name: 'Ayesha Khan',
      email: 'ayesha@comsats.edu.pk',
      password: 'Password123',
      confirmPassword: 'Password123',
    }).valid,
    true
  );
  assert.equal(
    validateSignupInput({
      name: 'A',
      email: 'bad-email',
      password: '123',
      confirmPassword: '456',
    }).valid,
    false
  );

  assert.equal(
    validateLoginInput({ email: 'student@apnaplanner.edu.pk', password: 'Student@123' }).valid,
    true
  );
  assert.equal(validateLoginInput({ email: 'invalid', password: '' }).valid, false);

  assert.equal(
    validateProfileInput({
      name: 'Ayesha Khan',
      email: 'student@apnaplanner.edu.pk',
      university: 'COMSATS University',
      department: 'BS Software Engineering',
    }).valid,
    true
  );

  assert.equal(
    validateSupportInput({
      name: 'Ayesha Khan',
      topic: 'Task Sync & Storage',
      subject: 'Question about Local Storage sync',
      message: 'Does Apna Planner automatically persist my tasks when offline?',
    }).valid,
    true
  );
  assert.equal(
    validateSupportInput({
      name: '',
      topic: 'Invalid',
      subject: 'Hi',
      message: 'Short',
    }).valid,
    false
  );
});

test('filterAndSortTasks filters by view, category, priority, search, and sorts properly', () => {
  const sampleTasks = getSampleTasks(TODAY);

  const todayTasks = filterAndSortTasks(sampleTasks, { view: 'today' }, TODAY);
  assert.equal(todayTasks.length, 2);

  const highPriorityExams = filterAndSortTasks(
    sampleTasks,
    { view: 'all', category: 'Exams', priority: 'High' },
    TODAY
  );
  assert.equal(highPriorityExams.length, 1);
  assert.ok(highPriorityExams[0].title.includes('Database Systems'));

  const searchSrs = filterAndSortTasks(sampleTasks, { view: 'all', search: 'IEEE-830' }, TODAY);
  assert.equal(searchSrs.length, 1);
});

test('Gemini multi-turn chatbot helpers build planner context and maintain conversation history', () => {
  assert.equal(CHAT_ROLES_CONFIG.study_planner.model, 'gemini-4-hydrogen');
  assert.equal(CHAT_ROLES_CONFIG.quick_triage.model, 'gemini-3.1-flash-lite');

  const sampleTasks = getSampleTasks(TODAY);
  const ctx = buildPlannerChatContext(
    sampleTasks,
    { name: 'Ayesha Khan', department: 'BS Software Engineering', semester: '6th Semester' },
    TODAY
  );
  assert.ok(ctx.includes('Ayesha Khan'));
  assert.ok(ctx.includes('OVERDUE'));
  assert.ok(ctx.includes('Operating Systems Lab 08'));

  let history = appendChatMessage([], 'user', 'What should I study first?', { roleLabel: 'You' });
  history = appendChatMessage(history, 'model', 'Start with Operating Systems Lab 08.', {
    roleLabel: 'Semester Study Coach',
    model: 'gemini-4-hydrogen',
  });
  assert.equal(history.length, 2);
  assert.equal(history[0].role, 'user');
  assert.equal(history[1].role, 'model');
  assert.equal(history[1].model, 'gemini-4-hydrogen');

  const localReply = generateLocalAcademicAssistantReply(
    'hi',
    'study_planner',
    sampleTasks,
    { name: 'Ayesha Khan', department: 'BS Software Engineering' },
    TODAY
  );
  assert.ok(localReply.includes('Ayesha Khan'));
  assert.ok(localReply.includes('Operating Systems Lab 08'));
});

test('serializeTasksToBackupJson and parseAndValidateImportedTasks perform safe offline JSON backup and restore', () => {
  const sampleTasks = getSampleTasks(TODAY);
  const exportedJson = serializeTasksToBackupJson(sampleTasks, TODAY);
  const parsedExport = JSON.parse(exportedJson);

  assert.equal(parsedExport.app, 'Apna Planner');
  assert.equal(parsedExport.taskCount, 8);
  assert.equal(parsedExport.tasks.length, 8);

  // Round-trip import of wrapped backup format
  const importResult = parseAndValidateImportedTasks(exportedJson, TODAY);
  assert.equal(importResult.valid, true);
  assert.equal(importResult.tasks.length, 8);
  assert.equal(importResult.skippedCount, 0);
  assert.equal(importResult.tasks[0].title, sampleTasks[0].title);

  // Direct array import with 1 valid task and 1 invalid task
  const mixedArrayJson = JSON.stringify([
    {
      id: 'backup-task-1',
      title: 'Compiler Construction Final Project Demo',
      description: 'Prepare AST & code generation slides',
      category: 'Projects',
      priority: 'High',
      dueDate: '2026-12-05',
      completed: false,
    },
    {
      id: 'bad-task',
      title: 'X',
      category: 'InvalidCategory',
      priority: 'High',
      dueDate: 'not-a-date',
    },
  ]);

  const mixedResult = parseAndValidateImportedTasks(mixedArrayJson, TODAY);
  assert.equal(mixedResult.valid, true);
  assert.equal(mixedResult.tasks.length, 1);
  assert.equal(mixedResult.skippedCount, 1);
  assert.equal(mixedResult.tasks[0].title, 'Compiler Construction Final Project Demo');

  // Malformed JSON is rejected safely
  const malformedResult = parseAndValidateImportedTasks('{bad json', TODAY);
  assert.equal(malformedResult.valid, false);
  assert.ok(malformedResult.error.includes('Invalid JSON'));
});

test('buildSemesterScheduleReport builds structured academic schedule and filters by report scope', () => {
  const sampleTasks = getSampleTasks(TODAY);
  const studentProfile = {
    name: 'Ayesha Khan',
    rollNumber: 'FA23-BSE-042',
    department: 'BS Software Engineering',
    semester: '6th Semester',
    university: 'COMSATS University Islamabad',
  };

  const fullReport = buildSemesterScheduleReport(
    sampleTasks,
    studentProfile,
    { scope: 'all' },
    TODAY
  );
  assert.equal(fullReport.generatedDate, TODAY);
  assert.equal(fullReport.student.name, 'Ayesha Khan');
  assert.equal(fullReport.kpis.total, 8);
  assert.equal(fullReport.kpis.completed, 2);
  assert.equal(fullReport.kpis.pending, 6);
  assert.equal(fullReport.kpis.overdue, 1);
  assert.equal(fullReport.categoryRows.length, 5);
  assert.equal(fullReport.scheduleRows.length, 8);
  // Chronologically sorted by dueDate ascending
  assert.ok(fullReport.scheduleRows[0].dueDate <= fullReport.scheduleRows[1].dueDate);

  const highOnlyReport = buildSemesterScheduleReport(
    sampleTasks,
    studentProfile,
    { scope: 'high' },
    TODAY
  );
  assert.equal(highOnlyReport.scopeLabel, 'High Priority Deadlines');
  assert.equal(highOnlyReport.scheduleRows.length, 4);
  assert.ok(highOnlyReport.scheduleRows.every((r) => r.priority === 'High'));

  const pendingOnlyReport = buildSemesterScheduleReport(
    sampleTasks,
    studentProfile,
    { scope: 'pending' },
    TODAY
  );
  assert.equal(pendingOnlyReport.scheduleRows.length, 6);
  assert.ok(pendingOnlyReport.scheduleRows.every((r) => !r.completed));
});

test('resolveThemeConfig validates default, light, and dark themes and falls back safely', () => {
  assert.deepEqual(THEMES, ['default', 'light', 'dark']);

  const defaultCfg = resolveThemeConfig('default');
  assert.equal(defaultCfg.id, 'default');
  assert.equal(defaultCfg.bsTheme, 'light');

  const lightCfg = resolveThemeConfig('LIGHT');
  assert.equal(lightCfg.id, 'light');
  assert.equal(lightCfg.bsTheme, 'light');

  const darkCfg = resolveThemeConfig('dark');
  assert.equal(darkCfg.id, 'dark');
  assert.equal(darkCfg.bsTheme, 'dark');
  assert.equal(darkCfg.centerValueFill, '#f8fafc');

  const fallbackCfg = resolveThemeConfig('unknown-theme');
  assert.equal(fallbackCfg.id, 'default');
});

test('authentication and access control helpers protect routes, actions, and isolate per-user storage keys', () => {
  // 1. Unique per-user Local Storage keys
  assert.equal(getUserTasksStorageKey('user-101'), 'apna_planner_tasks_v1_user-101');
  assert.equal(getUserTasksStorageKey('user-202'), 'apna_planner_tasks_v1_user-202');
  assert.notEqual(getUserTasksStorageKey('user-101'), getUserTasksStorageKey('user-202'));
  assert.equal(getUserProfileStorageKey('user-101'), 'apna_planner_profile_v1_user-101');

  // 2. Protected vs Public pages
  assert.equal(isProtectedPage('workspace'), true);
  assert.equal(isProtectedPage('profile'), true);
  assert.equal(isProtectedPage('report'), true);
  assert.equal(isProtectedPage('landing'), false);
  assert.equal(isProtectedPage('about'), false);
  assert.equal(isProtectedPage('support'), false);
  assert.equal(isProtectedPage('login'), false);
  assert.equal(isProtectedPage('signup'), false);

  // 3. Logged-out visitor navigation guards
  const loggedOutToLanding = resolveNavigationAccess('landing', null, false);
  assert.equal(loggedOutToLanding.allowed, true);
  assert.equal(loggedOutToLanding.page, 'landing');

  const loggedOutToAbout = resolveNavigationAccess('about', null, false);
  assert.equal(loggedOutToAbout.allowed, true);
  assert.equal(loggedOutToAbout.page, 'about');

  const loggedOutToSupport = resolveNavigationAccess('support', null, false);
  assert.equal(loggedOutToSupport.allowed, true);
  assert.equal(loggedOutToSupport.page, 'support');

  const loggedOutToDashboard = resolveNavigationAccess('workspace', 'dashboard', false);
  assert.equal(loggedOutToDashboard.allowed, false);
  assert.equal(loggedOutToDashboard.page, 'login');
  assert.equal(loggedOutToDashboard.redirectReason, 'auth_required');

  const loggedOutToProfile = resolveNavigationAccess('profile', null, false);
  assert.equal(loggedOutToProfile.allowed, false);
  assert.equal(loggedOutToProfile.page, 'login');

  // 4. Logged-in user navigation guards
  const loggedInToDashboard = resolveNavigationAccess('workspace', 'today', true);
  assert.equal(loggedInToDashboard.allowed, true);
  assert.equal(loggedInToDashboard.page, 'workspace');
  assert.equal(loggedInToDashboard.view, 'today');

  const loggedInToLogin = resolveNavigationAccess('login', null, true);
  assert.equal(loggedInToLogin.allowed, true);
  assert.equal(loggedInToLogin.page, 'workspace');
  assert.equal(loggedInToLogin.view, 'dashboard');

  // 5. Task action access control
  const guestWithoutAccount = resolveTaskActionAccess(false, false);
  assert.equal(guestWithoutAccount.allowed, false);
  assert.equal(guestWithoutAccount.redirectPage, 'signup');

  const guestWithAccount = resolveTaskActionAccess(false, true);
  assert.equal(guestWithAccount.allowed, false);
  assert.equal(guestWithAccount.redirectPage, 'login');

  const authenticatedAction = resolveTaskActionAccess(true, true);
  assert.equal(authenticatedAction.allowed, true);
  assert.equal(authenticatedAction.redirectPage, null);

  // 6. Direct URL hash / query parsing
  assert.deepEqual(parseRouteFromLocation('#dashboard', ''), { page: 'workspace', view: 'dashboard' });
  assert.deepEqual(parseRouteFromLocation('#upcoming', ''), { page: 'workspace', view: 'upcoming' });
  assert.deepEqual(parseRouteFromLocation('#profile', ''), { page: 'profile', view: null });
  assert.deepEqual(parseRouteFromLocation('#about', ''), { page: 'about', view: null });
  assert.deepEqual(parseRouteFromLocation('', '?page=workspace&view=today'), {
    page: 'workspace',
    view: 'today',
  });
});

test('registerUserRecord and authenticateUserRecord manage multi-user accounts with unique user IDs', () => {
  // 1. Register Student A
  const regA = registerUserRecord([], {
    name: 'Bilal Ahmed',
    email: 'bilal@arid.edu.pk',
    password: 'Password123',
    confirmPassword: 'Password123',
    department: 'BS Software Engineering',
    semester: '6th Semester',
  });
  assert.equal(regA.ok, true);
  assert.ok(regA.user.id.startsWith('user-'));
  assert.equal(regA.user.email, 'bilal@arid.edu.pk');
  assert.equal(regA.users.length, 1);

  // 2. Duplicate registration with same email fails
  const regDup = registerUserRecord(regA.users, {
    name: 'Bilal Duplicate',
    email: 'BILAL@arid.edu.pk',
    password: 'Password123',
  });
  assert.equal(regDup.ok, false);
  assert.ok(regDup.error?.includes('already exists'));

  // 3. Register Student B and verify distinct user ID
  const regB = registerUserRecord(regA.users, {
    name: 'Sara Malik',
    email: 'sara@arid.edu.pk',
    password: 'Password456',
  });
  assert.equal(regB.ok, true);
  assert.notEqual(regA.user.id, regB.user.id);
  assert.equal(regB.users.length, 2);

  // 4. Authenticate Student A with valid credentials
  const authSuccess = authenticateUserRecord(regB.users, {
    email: 'bilal@arid.edu.pk',
    password: 'Password123',
  });
  assert.equal(authSuccess.ok, true);
  assert.equal(authSuccess.user.id, regA.user.id);
  assert.equal(authSuccess.user.name, 'Bilal Ahmed');

  // 5. Authenticate with wrong password fails
  const authWrongPass = authenticateUserRecord(regB.users, {
    email: 'bilal@arid.edu.pk',
    password: 'WrongPassword',
  });
  assert.equal(authWrongPass.ok, false);
  assert.equal(authWrongPass.errorField, 'password');

  // 6. Authenticate with unregistered email flags noAccount: true
  const authNoAccount = authenticateUserRecord(regB.users, {
    email: 'unknown@arid.edu.pk',
    password: 'Password123',
  });
  assert.equal(authNoAccount.ok, false);
  assert.equal(authNoAccount.noAccount, true);
});

test('resolveMultiPageFile and detectMultiPageRoute map all 14 public and authenticated HTML pages accurately', () => {
  assert.equal(resolveMultiPageFile('landing', null), 'index.html');
  assert.equal(resolveMultiPageFile('features', null), 'features.html');
  assert.equal(resolveMultiPageFile('about', null), 'about.html');
  assert.equal(resolveMultiPageFile('support', null), 'support.html');
  assert.equal(resolveMultiPageFile('login', null), 'login.html');
  assert.equal(resolveMultiPageFile('signup', null), 'signup.html');
  assert.equal(resolveMultiPageFile('workspace', 'dashboard'), 'dashboard.html');
  assert.equal(resolveMultiPageFile('workspace', 'all'), 'tasks.html');
  assert.equal(resolveMultiPageFile('workspace', 'today'), 'today.html');
  assert.equal(resolveMultiPageFile('workspace', 'upcoming'), 'upcoming.html');
  assert.equal(resolveMultiPageFile('calendar', null), 'calendar.html');
  assert.equal(resolveMultiPageFile('workspace', 'completed'), 'completed.html');
  assert.equal(resolveMultiPageFile('profile', null), 'profile.html');
  assert.equal(resolveMultiPageFile('settings', null), 'settings.html');
  assert.equal(resolveMultiPageFile('report', null), 'dashboard.html#report');

  assert.deepEqual(detectMultiPageRoute('/index.html', '', ''), {
    htmlFile: 'index.html',
    page: 'landing',
    view: null,
    isProtected: false,
  });
  assert.deepEqual(detectMultiPageRoute('/features.html', '', ''), {
    htmlFile: 'features.html',
    page: 'features',
    view: null,
    isProtected: false,
  });
  assert.deepEqual(detectMultiPageRoute('/dashboard.html', '', ''), {
    htmlFile: 'dashboard.html',
    page: 'workspace',
    view: 'dashboard',
    isProtected: true,
  });
  assert.deepEqual(detectMultiPageRoute('/dashboard.html', '', '#report'), {
    htmlFile: 'dashboard.html',
    page: 'report',
    view: 'dashboard',
    isProtected: true,
  });
  assert.deepEqual(detectMultiPageRoute('/tasks.html', '', ''), {
    htmlFile: 'tasks.html',
    page: 'workspace',
    view: 'all',
    isProtected: true,
  });
  assert.deepEqual(detectMultiPageRoute('/today.html', '', ''), {
    htmlFile: 'today.html',
    page: 'workspace',
    view: 'today',
    isProtected: true,
  });
  assert.deepEqual(detectMultiPageRoute('/upcoming.html', '', ''), {
    htmlFile: 'upcoming.html',
    page: 'workspace',
    view: 'upcoming',
    isProtected: true,
  });
  assert.deepEqual(detectMultiPageRoute('/calendar.html', '', ''), {
    htmlFile: 'calendar.html',
    page: 'calendar',
    view: 'calendar',
    isProtected: true,
  });
  assert.deepEqual(detectMultiPageRoute('/completed.html', '', ''), {
    htmlFile: 'completed.html',
    page: 'workspace',
    view: 'completed',
    isProtected: true,
  });
  assert.deepEqual(detectMultiPageRoute('/profile.html', '', ''), {
    htmlFile: 'profile.html',
    page: 'profile',
    view: null,
    isProtected: true,
  });
  assert.deepEqual(detectMultiPageRoute('/settings.html', '', ''), {
    htmlFile: 'settings.html',
    page: 'settings',
    view: null,
    isProtected: true,
  });

  // Verify calendar and settings are protected routes
  assert.equal(isProtectedPage('calendar'), true);
  assert.equal(isProtectedPage('settings'), true);
  assert.equal(isProtectedPage('features'), false);
});

test('buildCalendarMonthGrid builds a 42-day 6-week academic calendar matrix with task counts', () => {
  const sampleTasks = getSampleTasks(TODAY);
  // November 2026 (monthZeroIndexed = 10)
  const grid = buildCalendarMonthGrid(sampleTasks, 2026, 10, TODAY);
  assert.equal(grid.year, 2026);
  assert.equal(grid.month, 10);
  assert.equal(grid.monthLabel, 'November 2026');
  assert.equal(grid.cells.length, 42);
  assert.equal(grid.monthStats.totalInMonth, 7);

  const todayCell = grid.cells.find((c) => c.dateStr === TODAY);
  assert.ok(todayCell);
  assert.equal(todayCell.isToday, true);
  assert.equal(todayCell.isCurrentMonth, true);
  assert.equal(todayCell.tasks.length, 2);

  // Verify Academic AI Assistant visibility rules across pages
  assert.equal(shouldShowAiAssistantOnPage('landing'), true);
  assert.equal(shouldShowAiAssistantOnPage('index.html'), true);
  assert.equal(shouldShowAiAssistantOnPage('features'), true);
  assert.equal(shouldShowAiAssistantOnPage('about'), true);
  assert.equal(shouldShowAiAssistantOnPage('support'), true);
  assert.equal(shouldShowAiAssistantOnPage('workspace'), true);
  assert.equal(shouldShowAiAssistantOnPage('dashboard.html'), true);
  assert.equal(shouldShowAiAssistantOnPage('calendar'), true);
  assert.equal(shouldShowAiAssistantOnPage('profile'), true);
  assert.equal(shouldShowAiAssistantOnPage('settings'), true);
  assert.equal(shouldShowAiAssistantOnPage('login'), false);
  assert.equal(shouldShowAiAssistantOnPage('login.html'), false);
  assert.equal(shouldShowAiAssistantOnPage('signup'), false);
  assert.equal(shouldShowAiAssistantOnPage('signup.html'), false);
});

test('validateProfileAvatarDataUrl validates uploaded profile picture Data URLs and falls back to DEFAULT_PROFILE_AVATAR', () => {
  const emptyRes = validateProfileAvatarDataUrl('');
  assert.equal(emptyRes.valid, true);
  assert.equal(emptyRes.avatarUrl, DEFAULT_PROFILE_AVATAR);

  const samplePngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const validPngRes = validateProfileAvatarDataUrl(samplePngDataUrl);
  assert.equal(validPngRes.valid, true);
  assert.equal(validPngRes.avatarUrl, samplePngDataUrl);

  const invalidRes = validateProfileAvatarDataUrl('data:text/html;base64,PHNjcmlwdD4=');
  assert.equal(invalidRes.valid, false);
  assert.equal(invalidRes.avatarUrl, DEFAULT_PROFILE_AVATAR);
  assert.ok(invalidRes.error?.includes('JPG, PNG, WebP, or GIF'));
});


