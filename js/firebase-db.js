/**
 * ============================================================================
 * Apna Planner — Firebase Firestore & Google Authentication Module
 * File: js/firebase-db.js
 * Implements connection validation, structured FirestoreErrorInfo handling,
 * and schema-constrained Firestore operations matching firebase-blueprint.json.
 * ============================================================================
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocFromServer,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

/**
 * Mandatory structured Firestore error handler that logs and throws FirestoreErrorInfo JSON.
 * @param {unknown} error
 * @param {string} operationType
 * @param {string | null} path
 */
export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Validates connection to Firestore on startup.
 */
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

/**
 * Sanitizes and clamps a task payload to strictly satisfy firebase-blueprint.json & firestore.rules.
 */
export function sanitizeTaskForFirestore(task, userId) {
  const validCategories = ['University', 'Assignments', 'Projects', 'Exams', 'Personal'];
  const validPriorities = ['High', 'Medium', 'Low'];
  const rawTitle = typeof task.title === 'string' ? task.title.trim() : 'Untitled Task';
  const title = (rawTitle.length >= 3 ? rawTitle : `${rawTitle} Task`).slice(0, 120);
  const description = (typeof task.description === 'string' ? task.description.trim() : '').slice(0, 500);
  const category = validCategories.includes(task.category) ? task.category : 'University';
  const priority = validPriorities.includes(task.priority) ? task.priority : 'Medium';
  const dueDate =
    typeof task.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
      ? task.dueDate
      : new Date().toISOString().slice(0, 10);

  return {
    userId,
    title,
    description,
    category,
    priority,
    dueDate,
    completed: Boolean(task.completed),
  };
}

/**
 * Ensures the authenticated user's public academic profile and isolated private PII document exist in Firestore.
 */
export async function ensureCloudUserProfile(user, localProfileFallback) {
  if (!user || !user.uid) return null;
  const userId = user.uid;
  const publicPath = `users/${userId}`;
  const privatePath = `users/${userId}/private/info`;

  try {
    const publicRef = doc(db, 'users', userId);
    const snap = await getDoc(publicRef);

    if (!snap.exists()) {
      const name = (user.displayName || localProfileFallback?.name || 'University Student').slice(0, 80);
      const publicPayload = {
        userId,
        name: name.length >= 2 ? name : 'Student',
        university: (localProfileFallback?.university || 'COMSATS University Islamabad').slice(0, 120),
        department: (localProfileFallback?.department || 'BS Software Engineering').slice(0, 100),
        semester: (localProfileFallback?.semester || '6th Semester').slice(0, 40),
        rollNumber: (localProfileFallback?.rollNumber || 'FA23-BSE-042').slice(0, 40),
        bio: (localProfileFallback?.bio || 'BS Software Engineering student using Apna Planner.').slice(0, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(publicRef, publicPayload);

      if (user.email) {
        const privateRef = doc(db, 'users', userId, 'private', 'info');
        await setDoc(privateRef, {
          userId,
          email: user.email.slice(0, 150),
          emailReminders: Boolean(localProfileFallback?.emailReminders ?? true),
          weeklyDigest: Boolean(localProfileFallback?.weeklyDigest ?? true),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return publicPayload;
    }
    return snap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
    return null;
  }
}

/**
 * Updates the authenticated user's public academic profile and private preferences in Firestore.
 */
export async function saveCloudUserProfile(userId, profileData) {
  if (!userId || !auth.currentUser) return;
  const publicPath = `users/${userId}`;
  const privatePath = `users/${userId}/private/info`;

  try {
    const publicRef = doc(db, 'users', userId);
    const existingSnap = await getDoc(publicRef);
    if (!existingSnap.exists()) {
      await ensureCloudUserProfile(auth.currentUser, profileData);
      return;
    }
    const existingData = existingSnap.data();
    await setDoc(publicRef, {
      userId,
      name: (profileData.name || existingData.name || 'Student').trim().slice(0, 80),
      university: (profileData.university || existingData.university || 'University').trim().slice(0, 120),
      department: (profileData.department || existingData.department || 'BS Software Engineering').trim().slice(0, 100),
      semester: (profileData.semester || existingData.semester || '6th Semester').trim().slice(0, 40),
      rollNumber: (profileData.rollNumber || existingData.rollNumber || 'BSE-01').trim().slice(0, 40),
      bio: (profileData.bio ?? existingData.bio ?? '').trim().slice(0, 300),
      createdAt: existingData.createdAt,
      updatedAt: serverTimestamp(),
    });

    const privateRef = doc(db, 'users', userId, 'private', 'info');
    const privSnap = await getDoc(privateRef);
    if (privSnap.exists()) {
      const privData = privSnap.data();
      await setDoc(privateRef, {
        userId,
        email: privData.email,
        emailReminders: Boolean(profileData.emailReminders ?? privData.emailReminders),
        weeklyDigest: Boolean(profileData.weeklyDigest ?? privData.weeklyDigest),
        createdAt: privData.createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, publicPath);
  }
}

/**
 * Creates or updates a single task in Firestore under /users/{userId}/tasks/{taskId}.
 */
export async function saveTaskToCloud(userId, task, isNew = true) {
  if (!userId || !auth.currentUser) return;
  const safeId = String(task.id).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `users/${userId}/tasks/${safeId}`;
  const ref = doc(db, 'users', userId, 'tasks', safeId);
  const clean = sanitizeTaskForFirestore(task, userId);

  try {
    if (isNew) {
      await setDoc(ref, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await setDoc(ref, {
          ...clean,
          createdAt: snap.data().createdAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

/**
 * Deletes a task document from Firestore under /users/{userId}/tasks/{taskId}.
 */
export async function deleteTaskFromCloud(userId, taskId) {
  if (!userId || !auth.currentUser) return;
  const safeId = String(taskId).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `users/${userId}/tasks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'tasks', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Submits a customer support ticket to Firestore under /users/{userId}/supportTickets/{ticketId}.
 */
export async function saveSupportTicketToCloud(userId, ticket) {
  if (!userId || !auth.currentUser) return;
  const safeId = String(ticket.id).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `users/${userId}/supportTickets/${safeId}`;
  const validTopics = [
    'Account & Profile',
    'Task Sync & Storage',
    'Academic Categories',
    'Bug Report',
    'Feature Request',
  ];

  try {
    await setDoc(doc(db, 'users', userId, 'supportTickets', safeId), {
      userId,
      name: (ticket.name || 'Student').trim().slice(0, 80),
      topic: validTopics.includes(ticket.topic) ? ticket.topic : 'Account & Profile',
      subject: (ticket.subject || 'Support Inquiry').trim().slice(0, 120),
      message: (ticket.message || 'Need assistance with Apna Planner.').trim().slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Subscribes to the authenticated user's tasks subcollection in real time.
 */
export function subscribeToUserTasks(userId, onTasksReceived) {
  const path = `users/${userId}/tasks`;
  const q = query(collection(db, 'users', userId, 'tasks'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const cloudTasks = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        cloudTasks.push({
          id: docSnap.id,
          title: d.title,
          description: d.description,
          category: d.category,
          priority: d.priority,
          dueDate: d.dueDate,
          completed: Boolean(d.completed),
          createdAt: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
        });
      });
      onTasksReceived(cloudTasks);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export { GoogleAuthProvider, googleProvider, signInWithPopup, signOut, onAuthStateChanged };
