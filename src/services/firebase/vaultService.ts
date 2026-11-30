import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  ChatMessage,
  ConversationThread,
  InferenceModeOption,
  KnowledgeMaterial,
  LearningPlanSession,
  MasteryStatus,
  MaterialCategory,
  SourceType,
  StudySet,
  UserProfile,
} from '../../types/janus';
import { getFirebaseServices } from './app';
import { DEFAULT_CLOUD_MODEL } from './config';
import { handleFirestoreError, OperationType } from './errorHandler';
import {
  BLUEPRINT_LIMITS,
  generateSafeDocId,
  sanitizeLearningPlan,
  sanitizeMaterialInput,
  truncateString,
} from './validation';

function timestampToMs(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (typeof value === 'number') {
    return value;
  }
  return Date.now();
}

export async function ensureUserProfile(
  userId: string,
  displayName: string
): Promise<UserProfile> {
  const { db, auth } = getFirebaseServices();
  if (!db) {
    throw new Error('Firestore is not initialized.');
  }

  const path = `users/${userId}`;
  const profileRef = doc(db, 'users', userId);
  const safeName = truncateString(displayName || 'JANUS Researcher', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);

  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid ?? userId),
        displayName: String(data.displayName ?? safeName),
        preferredInferenceMode:
          (data.preferredInferenceMode as InferenceModeOption) ?? 'prefer_on_device',
        preferredCloudModel: String(data.preferredCloudModel ?? DEFAULT_CLOUD_MODEL),
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    }

    const newProfile = {
      uid: userId,
      displayName: safeName,
      preferredInferenceMode: 'prefer_on_device' as InferenceModeOption,
      preferredCloudModel: DEFAULT_CLOUD_MODEL,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(profileRef, newProfile);
    const now = Date.now();
    return {
      uid: userId,
      displayName: safeName,
      preferredInferenceMode: 'prefer_on_device',
      preferredCloudModel: DEFAULT_CLOUD_MODEL,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, auth);
  }
}

export async function updateUserInferencePreferences(
  userId: string,
  updates: {
    displayName?: string;
    preferredInferenceMode: InferenceModeOption;
    preferredCloudModel: string;
  }
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      ...(updates.displayName
        ? {
            displayName: truncateString(
              updates.displayName,
              BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
            ),
          }
        : {}),
      preferredInferenceMode: updates.preferredInferenceMode,
      preferredCloudModel: truncateString(
        updates.preferredCloudModel || DEFAULT_CLOUD_MODEL,
        BLUEPRINT_LIMITS.CLOUD_MODEL_MAX
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, auth);
  }
}

export function subscribeToMaterials(
  userId: string,
  onData: (materials: KnowledgeMaterial[]) => void
): Unsubscribe {
  const { db, auth } = getFirebaseServices();
  if (!db) {
    return () => {};
  }

  const path = `users/${userId}/materials`;
  // Keep the live vault query to a single equality filter. The UI already
  // sorts materials by pinned state and updatedAtMs after receiving the snapshot.
  // This avoids requiring a composite Firestore index just to display saved items.
  const q = query(
    collection(db, 'users', userId, 'materials'),
    where('ownerId', '==', userId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: KnowledgeMaterial[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId ?? userId),
          title: String(d.title ?? ''),
          category: (d.category as MaterialCategory) ?? 'Notes',
          sourceType: (d.sourceType as SourceType) ?? 'note',
          content: String(d.content ?? ''),
          summary: typeof d.summary === 'string' ? d.summary : undefined,
          sourceInfo: typeof d.sourceInfo === 'string' ? d.sourceInfo : undefined,
          pinned: d.pinned === true,
          tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
          wordCount: typeof d.wordCount === 'number' ? d.wordCount : 0,
          masteryStatus: (d.masteryStatus as MasteryStatus) ?? 'captured',
          createdAtMs: timestampToMs(d.createdAt),
          updatedAtMs: timestampToMs(d.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, auth);
    }
  );
}

export async function createMaterial(
  userId: string,
  input: {
    title: string;
    category: MaterialCategory;
    sourceType: SourceType;
    content: string;
    summary?: string;
    sourceInfo?: string;
    pinned?: boolean;
    tags: string[];
    masteryStatus?: MasteryStatus;
  }
): Promise<string> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const materialId = generateSafeDocId('mat');
  const path = `users/${userId}/materials/${materialId}`;
  const clean = sanitizeMaterialInput(input);

  try {
    await setDoc(doc(db, 'users', userId, 'materials', materialId), {
      id: materialId,
      ownerId: userId,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return materialId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, auth);
  }
}

export async function updateMaterial(
  userId: string,
  materialId: string,
  input: {
    title: string;
    category: MaterialCategory;
    sourceType: SourceType;
    content: string;
    summary?: string;
    sourceInfo?: string;
    pinned?: boolean;
    tags: string[];
    masteryStatus: MasteryStatus;
  }
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const path = `users/${userId}/materials/${materialId}`;
  const clean = sanitizeMaterialInput(input);

  try {
    await updateDoc(doc(db, 'users', userId, 'materials', materialId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, auth);
  }
}

export async function updateMaterialMastery(
  userId: string,
  materialId: string,
  masteryStatus: MasteryStatus
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const path = `users/${userId}/materials/${materialId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'materials', materialId), {
      masteryStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, auth);
  }
}

export async function updateMaterialPin(
  userId: string,
  materialId: string,
  pinned: boolean
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const path = `users/${userId}/materials/${materialId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'materials', materialId), {
      pinned: Boolean(pinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, auth);
  }
}

export async function updateMaterialSummary(
  userId: string,
  materialId: string,
  summary: string
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const path = `users/${userId}/materials/${materialId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'materials', materialId), {
      summary: truncateString(summary, BLUEPRINT_LIMITS.MATERIAL_SUMMARY_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, auth);
  }
}

export async function deleteMaterial(userId: string, materialId: string): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const path = `users/${userId}/materials/${materialId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'materials', materialId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, auth);
  }
}

export function subscribeToConversations(
  userId: string,
  onData: (threads: ConversationThread[]) => void
): Unsubscribe {
  const { db, auth } = getFirebaseServices();
  if (!db) return () => {};

  const path = `users/${userId}/conversations`;
  const q = query(
    collection(db, 'users', userId, 'conversations'),
    where('ownerId', '==', userId),
    orderBy('updatedAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ConversationThread[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId ?? userId),
          title: String(d.title ?? 'New Conversation'),
          selectedMaterialIds: Array.isArray(d.selectedMaterialIds)
            ? d.selectedMaterialIds.map(String)
            : [],
          inferenceMode: (d.inferenceMode as InferenceModeOption) ?? 'prefer_on_device',
          messageCount: typeof d.messageCount === 'number' ? d.messageCount : 0,
          createdAtMs: timestampToMs(d.createdAt),
          updatedAtMs: timestampToMs(d.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, auth);
    }
  );
}

export async function createConversation(
  userId: string,
  params: {
    title: string;
    selectedMaterialIds: string[];
    inferenceMode: InferenceModeOption;
  }
): Promise<string> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const conversationId = generateSafeDocId('conv');
  const path = `users/${userId}/conversations/${conversationId}`;

  try {
    await setDoc(doc(db, 'users', userId, 'conversations', conversationId), {
      id: conversationId,
      ownerId: userId,
      title: truncateString(params.title || 'Knowledge Session', BLUEPRINT_LIMITS.CONVERSATION_TITLE_MAX),
      selectedMaterialIds: params.selectedMaterialIds.slice(0, BLUEPRINT_LIMITS.MAX_SELECTED_MATERIALS),
      inferenceMode: params.inferenceMode,
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return conversationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, auth);
  }
}

export async function updateConversationSettings(
  userId: string,
  conversationId: string,
  updates: {
    title: string;
    selectedMaterialIds: string[];
    inferenceMode: InferenceModeOption;
  }
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const path = `users/${userId}/conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'conversations', conversationId), {
      title: truncateString(updates.title, BLUEPRINT_LIMITS.CONVERSATION_TITLE_MAX),
      selectedMaterialIds: updates.selectedMaterialIds.slice(0, BLUEPRINT_LIMITS.MAX_SELECTED_MATERIALS),
      inferenceMode: updates.inferenceMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, auth);
  }
}

export async function deleteConversationWithMessages(
  userId: string,
  conversationId: string
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const convPath = `users/${userId}/conversations/${conversationId}`;
  try {
    const messagesQuery = query(
      collection(db, 'users', userId, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', userId)
    );
    const messagesSnapshot = await getDocs(messagesQuery);

    const docs = messagesSnapshot.docs;
    for (let i = 0; i < docs.length; i += 450) {
      const batch = writeBatch(db);
      for (const msgDoc of docs.slice(i, i + 450)) {
        batch.delete(msgDoc.ref);
      }
      await batch.commit();
    }

    await deleteDoc(doc(db, 'users', userId, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath, auth);
  }
}

export function subscribeToMessages(
  userId: string,
  conversationId: string,
  onData: (messages: ChatMessage[]) => void
): Unsubscribe {
  const { db, auth } = getFirebaseServices();
  if (!db) return () => {};

  const path = `users/${userId}/conversations/${conversationId}/messages`;
  const q = query(
    collection(db, 'users', userId, 'conversations', conversationId, 'messages'),
    where('ownerId', '==', userId),
    orderBy('createdAt', 'asc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const messages: ChatMessage[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          conversationId: String(d.conversationId ?? conversationId),
          ownerId: String(d.ownerId ?? userId),
          role: d.role === 'assistant' ? 'assistant' : 'user',
          content: String(d.content ?? ''),
          routeStatus: (d.routeStatus as ChatMessage['routeStatus']) ?? 'user_input',
          inferenceMode: (d.inferenceMode as InferenceModeOption) ?? 'prefer_on_device',
          modelName: String(d.modelName ?? ''),
          latencyMs: typeof d.latencyMs === 'number' ? d.latencyMs : 0,
          sourceMaterialIds: Array.isArray(d.sourceMaterialIds)
            ? d.sourceMaterialIds.map(String)
            : [],
          errorMessage: typeof d.errorMessage === 'string' ? d.errorMessage : undefined,
          createdAtMs: timestampToMs(d.createdAt),
        };
      });
      onData(messages);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, auth);
    }
  );
}

export async function addChatMessage(
  userId: string,
  conversationId: string,
  msg: Omit<ChatMessage, 'id' | 'conversationId' | 'ownerId' | 'createdAtMs'>
): Promise<string> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const messageId = generateSafeDocId('msg');
  const msgPath = `users/${userId}/conversations/${conversationId}/messages/${messageId}`;
  const convPath = `users/${userId}/conversations/${conversationId}`;

  try {
    await setDoc(
      doc(db, 'users', userId, 'conversations', conversationId, 'messages', messageId),
      {
        id: messageId,
        conversationId,
        ownerId: userId,
        role: msg.role,
        content: truncateString(msg.content || '(empty)', BLUEPRINT_LIMITS.CHAT_MESSAGE_MAX),
        routeStatus: msg.routeStatus,
        inferenceMode: msg.inferenceMode,
        modelName: truncateString(msg.modelName, BLUEPRINT_LIMITS.MODEL_NAME_MAX),
        latencyMs: Math.max(0, Math.min(msg.latencyMs, 600000)),
        sourceMaterialIds: msg.sourceMaterialIds.slice(0, BLUEPRINT_LIMITS.MAX_SELECTED_MATERIALS),
        ...(msg.errorMessage
          ? {
              errorMessage: truncateString(
                msg.errorMessage,
                BLUEPRINT_LIMITS.ERROR_MESSAGE_MAX
              ),
            }
          : {}),
        createdAt: serverTimestamp(),
      }
    );

    await updateDoc(doc(db, 'users', userId, 'conversations', conversationId), {
      messageCount: increment(1),
      updatedAt: serverTimestamp(),
    });

    return messageId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${msgPath} / ${convPath}`, auth);
  }
}

export function subscribeToStudySets(
  userId: string,
  onData: (studySets: StudySet[]) => void
): Unsubscribe {
  const { db, auth } = getFirebaseServices();
  if (!db) return () => {};

  const path = `users/${userId}/studySets`;
  const q = query(
    collection(db, 'users', userId, 'studySets'),
    where('ownerId', '==', userId),
    orderBy('updatedAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const sets: StudySet[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId ?? userId),
          materialId: String(d.materialId ?? ''),
          materialTitle: String(d.materialTitle ?? ''),
          mode: (d.mode as StudySet['mode']) ?? 'summary',
          routeStatus: d.routeStatus === 'on_device' ? 'on_device' : 'in_cloud',
          summaryText: typeof d.summaryText === 'string' ? d.summaryText : undefined,
          explanationText:
            typeof d.explanationText === 'string' ? d.explanationText : undefined,
          flashcards: Array.isArray(d.flashcards) ? d.flashcards : undefined,
          quizQuestions: Array.isArray(d.quizQuestions) ? d.quizQuestions : undefined,
          learningPlan: Array.isArray(d.learningPlan) ? d.learningPlan : undefined,
          completedCount: typeof d.completedCount === 'number' ? d.completedCount : 0,
          lastScorePercent:
            typeof d.lastScorePercent === 'number' ? d.lastScorePercent : undefined,
          createdAtMs: timestampToMs(d.createdAt),
          updatedAtMs: timestampToMs(d.updatedAt),
        };
      });
      onData(sets);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, auth);
    }
  );
}

export async function createStudySet(
  userId: string,
  input: Omit<StudySet, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<string> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const studySetId = generateSafeDocId('study');
  const path = `users/${userId}/studySets/${studySetId}`;

  try {
    await setDoc(doc(db, 'users', userId, 'studySets', studySetId), {
      id: studySetId,
      ownerId: userId,
      materialId: input.materialId,
      materialTitle: truncateString(input.materialTitle, BLUEPRINT_LIMITS.TITLE_MAX),
      mode: input.mode,
      routeStatus: input.routeStatus,
      ...(input.summaryText
        ? { summaryText: truncateString(input.summaryText, BLUEPRINT_LIMITS.STUDY_TEXT_MAX) }
        : {}),
      ...(input.explanationText
        ? {
            explanationText: truncateString(
              input.explanationText,
              BLUEPRINT_LIMITS.STUDY_TEXT_MAX
            ),
          }
        : {}),
      ...(input.flashcards
        ? { flashcards: input.flashcards.slice(0, BLUEPRINT_LIMITS.MAX_FLASHCARDS) }
        : {}),
      ...(input.quizQuestions
        ? { quizQuestions: input.quizQuestions.slice(0, BLUEPRINT_LIMITS.MAX_QUIZ_QUESTIONS) }
        : {}),
      ...(input.learningPlan
        ? { learningPlan: sanitizeLearningPlan(input.learningPlan) }
        : {}),
      completedCount: Math.max(0, Math.min(input.completedCount, 100)),
      ...(input.lastScorePercent !== undefined
        ? { lastScorePercent: Math.max(0, Math.min(input.lastScorePercent, 100)) }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return studySetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, auth);
  }
}

export async function recordStudyProgress(
  userId: string,
  studySetId: string,
  updates: {
    completedCount: number;
    lastScorePercent?: number;
    learningPlan?: LearningPlanSession[];
  }
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  if (!db) throw new Error('Firestore is not initialized.');

  const path = `users/${userId}/studySets/${studySetId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'studySets', studySetId), {
      completedCount: Math.max(0, Math.min(updates.completedCount, 100)),
      ...(updates.lastScorePercent !== undefined
        ? { lastScorePercent: Math.max(0, Math.min(updates.lastScorePercent, 100)) }
        : {}),
      ...(updates.learningPlan
        ? { learningPlan: sanitizeLearningPlan(updates.learningPlan) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, auth);
  }
}
