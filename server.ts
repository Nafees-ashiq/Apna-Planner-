import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, GenerateContentResponse, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const CHATBOT_ROLES: Record<
  string,
  { id: string; label: string; model: string; systemInstruction: string }
> = {
  study_planner: {
    id: 'study_planner',
    label: 'Semester Study Coach',
    model: 'gemini-4-hydrogen',
    systemInstruction:
      'You are the Apna Planner Semester Study Coach for BS Software Engineering university students. Your role is to help students organize their university coursework, prioritize high-priority and overdue tasks, break down semester projects (SRS documents, ER diagrams, coding sprints), and build realistic study schedules. Keep responses concise, structured with clear bullet points, and directly relevant to their tasks.',
  },
  viva_mentor: {
    id: 'viva_mentor',
    label: 'SE Viva & Exam Mentor',
    model: 'gemini-4-hydrogen',
    systemInstruction:
      'You are a Senior Software Engineering Viva & Exam Mentor for university students using Apna Planner. Your role is to prepare students for BS Software Engineering viva examinations, explain software architecture, HTML5/CSS3/JS, Local Storage vs. Cloud Firestore, REST APIs, database normalization, and exam topics clearly with practical examples and sample viva Q&A.',
  },
  quick_triage: {
    id: 'quick_triage',
    label: 'Fast Deadline Triage',
    model: 'gemini-3.1-flash-lite',
    systemInstruction:
      'You are the Apna Planner Fast Deadline Triage Assistant. Your role is to deliver rapid, actionable 3-step action plans to help students immediately tackle overdue lab reports, high-priority assignments, and today’s deadlines without feeling overwhelmed.',
  },
};

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derivedKey, salt: actualSalt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const { hash } = hashPassword(password, storedSalt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  university: string;
  department: string;
  semester: string;
  rollNumber: string;
  bio: string;
  emailReminders: boolean;
  weeklyDigest: boolean;
}

const accountsByEmail = new Map<string, StoredAccount>();
const sessionsByToken = new Map<string, string>(); // token -> email

// Seed default demo student account with scrypt hash
const demoPwd = hashPassword('Student@123');
accountsByEmail.set('student@apnaplanner.edu.pk', {
  id: 'user-demo-student',
  name: 'Ayesha Khan',
  email: 'student@apnaplanner.edu.pk',
  passwordHash: demoPwd.hash,
  passwordSalt: demoPwd.salt,
  university: 'COMSATS University Islamabad',
  department: 'BS Software Engineering',
  semester: '6th Semester',
  rollNumber: 'FA23-BSE-042',
  bio: 'Final-year Software Engineering student focused on full-stack web architecture and clean UI systems.',
  emailReminders: true,
  weeklyDigest: true,
});

function sanitizeUser(acc: StoredAccount) {
  return {
    id: acc.id,
    name: acc.name,
    email: acc.email,
    university: acc.university,
    department: acc.department,
    semester: acc.semester,
    rollNumber: acc.rollNumber,
    bio: acc.bio,
    emailReminders: acc.emailReminders,
    weeklyDigest: acc.weeklyDigest,
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Apna Planner API' });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, email, password, university, department, semester, rollNumber } = req.body || {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 150) {
      res.status(400).json({ error: 'Please provide a valid university email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    if (accountsByEmail.has(normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email is already registered.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const newAccount: StoredAccount = {
      id: `user-${Date.now()}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: hash,
      passwordSalt: salt,
      university: typeof university === 'string' && university.trim() ? university.trim().slice(0, 120) : 'FAST National University',
      department: typeof department === 'string' && department.trim() ? department.trim().slice(0, 100) : 'BS Software Engineering',
      semester: typeof semester === 'string' && semester.trim() ? semester.trim().slice(0, 40) : '6th Semester',
      rollNumber: typeof rollNumber === 'string' && rollNumber.trim() ? rollNumber.trim().slice(0, 40) : 'BSE-2026-019',
      bio: 'BS Software Engineering student organizing academic coursework and project milestones with Apna Planner.',
      emailReminders: true,
      weeklyDigest: true,
    };

    accountsByEmail.set(normalizedEmail, newAccount);
    const token = crypto.randomBytes(32).toString('hex');
    sessionsByToken.set(token, normalizedEmail);

    res.status(201).json({
      token,
      user: sanitizeUser(newAccount),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const acc = accountsByEmail.get(normalizedEmail);

    if (!acc || typeof password !== 'string' || !verifyPassword(password, acc.passwordHash, acc.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password. Try the demo account or sign up.' });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    sessionsByToken.set(token, normalizedEmail);

    res.json({
      token,
      user: sanitizeUser(acc),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      sessionsByToken.delete(token);
    }
    res.json({ status: 'logged_out' });
  });

  // Multi-turn Gemini Chatbot Endpoint (keeps GEMINI_API_KEY strictly server-side)
  app.post('/api/chat', async (req, res) => {
    try {
      const { message, history, roleId, taskContext } = req.body || {};
      if (typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'Please enter a message for the assistant.' });
        return;
      }
      if (message.length > 2000) {
        res.status(400).json({ error: 'Message must be 2000 characters or fewer.' });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Please check the Settings > Secrets panel.',
        });
        return;
      }

      const selectedRole = CHATBOT_ROLES[roleId] || CHATBOT_ROLES.study_planner;
      const contextSuffix =
        typeof taskContext === 'string' && taskContext.trim().length > 0
          ? `\n\nCurrent Student Planner Snapshot:\n${taskContext.trim().slice(0, 2000)}`
          : '';

      const systemInstruction = `${selectedRole.systemInstruction}${contextSuffix}`;

      // Sanitize multi-turn conversation history for ai.chats.create
      const rawHistory = Array.isArray(history) ? history.slice(-20) : [];
      const formattedHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

      for (const item of rawHistory) {
        if (
          item &&
          (item.role === 'user' || item.role === 'model') &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0
        ) {
          // Ensure history alternates and starts with 'user'
          if (formattedHistory.length === 0 && item.role !== 'user') {
            continue;
          }
          const prev = formattedHistory[formattedHistory.length - 1];
          if (prev && prev.role === item.role) {
            prev.parts[0].text += `\n${item.text.trim().slice(0, 2000)}`;
          } else {
            formattedHistory.push({
              role: item.role,
              parts: [{ text: item.text.trim().slice(0, 2000) }],
            });
          }
        }
      }

      // If last history item is 'user', drop it so sendMessage can send the new user turn cleanly
      if (
        formattedHistory.length > 0 &&
        formattedHistory[formattedHistory.length - 1].role === 'user'
      ) {
        formattedHistory.pop();
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const invokeChatModel = async (modelName: string, timeoutMs: number): Promise<string> => {
        const isThinkingPro = modelName.startsWith('gemini-4-');
        const chat = ai.chats.create({
          model: modelName,
          history: formattedHistory.map((h) => ({
            role: h.role,
            parts: h.parts.map((p) => ({ text: p.text })),
          })),
          config: {
            systemInstruction,
            ...(isThinkingPro
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });

        const sendPromise = chat.sendMessage({
          message: message.trim(),
        });

        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error(`Model ${modelName} timed out`)), timeoutMs);
        });

        const response: GenerateContentResponse = await Promise.race([
          sendPromise,
          timeoutPromise,
        ]);
        return (response.text ?? '').trim();
      };

      let replyText = '';
      const activeModel = selectedRole.model;

      try {
        // Primary model call (with ThinkingLevel.LOW and 9s timeout so proxy never returns 504 HTML)
        replyText = await invokeChatModel(activeModel, 9000);
      } catch (_primaryErr) {
        // Fast fallback to gemini-3.1-flash-lite if primary model times out or errors
        if (activeModel !== 'gemini-3.1-flash-lite') {
          replyText = await invokeChatModel('gemini-3.1-flash-lite', 9000);
        } else {
          throw _primaryErr;
        }
      }

      if (!replyText) {
        res.status(502).json({ error: 'Received an empty response from Gemini.' });
        return;
      }

      res.json({
        reply: replyText,
        roleId: selectedRole.id,
        roleLabel: selectedRole.label,
        model: activeModel,
      });
    } catch (err: any) {
      const status = typeof err?.status === 'number' && err.status >= 400 ? err.status : 500;
      const errMsg =
        typeof err?.message === 'string'
          ? err.message
          : 'Failed to generate a response from Gemini API.';
      res.status(status).json({ error: errMsg });
    }
  });

  const multiPageSlugs = new Set([
    'index',
    'about',
    'features',
    'support',
    'login',
    'signup',
    'dashboard',
    'tasks',
    'today',
    'upcoming',
    'calendar',
    'completed',
    'profile',
    'settings',
  ]);

  app.use((req, _res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
      const trimmed = req.path.replace(/^\/+|\/+$/g, '').toLowerCase();
      if (trimmed && multiPageSlugs.has(trimmed)) {
        req.url = req.url.replace(req.path, `/${trimmed}.html`);
      }
    }
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Apna Planner server listening on http://localhost:${PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  startServer();
}
