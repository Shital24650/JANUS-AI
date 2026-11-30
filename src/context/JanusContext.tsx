import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import type {
  AppView,
  ChatMessage,
  ConversationThread,
  ExplanationDepth,
  FirebaseConfigStatus,
  HybridCapabilityReport,
  HybridInferenceResult,
  InferenceModeOption,
  KnowledgeMaterial,
  LearningPlanSession,
  MasteryStatus,
  MaterialCategory,
  SourceType,
  StudioMode,
  StudySet,
  SummaryDepth,
  ThemeMode,
  UserProfile,
} from '../types/janus';
import {
  getFirebaseServices,
  testFirestoreConnection,
  type FirestoreConnectivityResult,
} from '../services/firebase/app';
import { DEFAULT_CLOUD_MODEL, getFirebaseConfigStatus } from '../services/firebase/config';
import {
  buildGroundedPrompt,
  detectOnDeviceCapability,
  generateStudyArtifact,
  initializeOnDeviceModel,
  runHybridInference,
  type StudioGenerationOutcome,
} from '../services/firebase/hybridAi';
import {
  addChatMessage,
  createConversation,
  createMaterial,
  createStudySet,
  deleteConversationWithMessages,
  deleteMaterial,
  ensureUserProfile,
  recordStudyProgress,
  subscribeToConversations,
  subscribeToMaterials,
  subscribeToMessages,
  subscribeToStudySets,
  updateConversationSettings,
  updateMaterial,
  updateMaterialMastery,
  updateMaterialPin,
  updateMaterialSummary,
  updateUserInferencePreferences,
} from '../services/firebase/vaultService';
import {
  generateSafeDocId,
  sanitizeMaterialInput,
  truncateString,
} from '../services/firebase/validation';

interface JanusContextValue {
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;

  // Firebase & Auth State
  configStatus: FirebaseConfigStatus;
  firestoreConnectivity: FirestoreConnectivityResult | null;
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  authError: string | null;
  isSigningIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<void>;
  isCloudSynced: boolean;

  // Hybrid AI Capability & Policy
  capabilityReport: HybridCapabilityReport;
  refreshCapabilities: () => Promise<void>;
  inferenceMode: InferenceModeOption;
  setInferenceMode: (mode: InferenceModeOption) => Promise<void>;
  cloudModel: string;
  setCloudModel: (model: string) => Promise<void>;
  lastInferenceResult: HybridInferenceResult | null;
  deviceDownloadProgress: number | null;
  deviceInitMessage: string | null;
  triggerDeviceModelInit: () => Promise<void>;

  // Knowledge Vault
  materials: KnowledgeMaterial[];
  materialsLoading: boolean;
  saveMaterial: (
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
    },
    editingId?: string
  ) => Promise<string>;
  removeMaterial: (id: string) => Promise<void>;
  setMaterialMastery: (id: string, status: MasteryStatus) => Promise<void>;
  toggleMaterialPin: (id: string, pinned: boolean) => Promise<void>;
  saveSummaryToMaterial: (id: string, summary: string) => Promise<void>;
  saveAssistantReplyToVault: (title: string, content: string) => Promise<string>;

  // AI Assistant
  conversations: ConversationThread[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  messages: ChatMessage[];
  selectedSourceIds: string[];
  setSelectedSourceIds: (ids: string[]) => void;
  isInferring: boolean;
  sendAssistantPrompt: (prompt: string) => Promise<HybridInferenceResult>;
  regenerateLastResponse: () => Promise<HybridInferenceResult | null>;
  cancelActiveInference: () => void;
  startNewConversation: () => Promise<void>;
  clearConversation: (conversationId: string) => Promise<void>;

  // Learning Studio
  studySets: StudySet[];
  isGeneratingStudy: boolean;
  lastStudyOutcome: StudioGenerationOutcome | null;
  createStudioArtifact: (
    materialId: string,
    mode: StudioMode,
    options?: {
      summaryDepth?: SummaryDepth;
      explanationDepth?: ExplanationDepth;
    }
  ) => Promise<StudioGenerationOutcome>;
  updateStudySetProgress: (
    studySetId: string,
    completedCount: number,
    lastScorePercent?: number,
    learningPlan?: LearningPlanSession[]
  ) => Promise<void>;

  // Modal state for Quick Material Creation
  isCreateMaterialOpen: boolean;
  setIsCreateMaterialOpen: (open: boolean) => void;
}

const JanusContext = createContext<JanusContextValue | null>(null);

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem('janus_theme');
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'dark';
}

export function JanusProvider({ children }: { children: React.ReactNode }) {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);
  const configStatus = useMemo(() => getFirebaseConfigStatus(), []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('janus_theme', theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const [firestoreConnectivity, setFirestoreConnectivity] =
    useState<FirestoreConnectivityResult | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!configStatus.isConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [inferenceMode, setInferenceModeState] =
    useState<InferenceModeOption>('prefer_on_device');
  const [cloudModel, setCloudModelState] = useState<string>(
    configStatus.cloudModel || DEFAULT_CLOUD_MODEL
  );
  const [lastInferenceResult, setLastInferenceResult] =
    useState<HybridInferenceResult | null>(null);
  const [deviceDownloadProgress, setDeviceDownloadProgress] = useState<number | null>(
    null
  );
  const [deviceInitMessage, setDeviceInitMessage] = useState<string | null>(null);

  const [capabilityReport, setCapabilityReport] = useState<HybridCapabilityReport>({
    browserOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    platformCategory: 'desktop-web',
    onDeviceSupportedByPlatform: false,
    onDeviceApiDetected: false,
    onDeviceAvailability: 'unsupported-browser',
    firebaseConfigured: configStatus.isConfigured,
    appCheckConfigured: configStatus.isAppCheckConfigured,
    checkedAtMs: Date.now(),
    diagnosticNote: 'Inspecting browser and Firebase AI Logic runtime capabilities...',
  });

  const [materials, setMaterials] = useState<KnowledgeMaterial[]>([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);

  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [isInferring, setIsInferring] = useState(false);
  const inferenceAbortRef = useRef<AbortController | null>(null);

  const [studySets, setStudySets] = useState<StudySet[]>([]);
  const [isGeneratingStudy, setIsGeneratingStudy] = useState(false);
  const [lastStudyOutcome, setLastStudyOutcome] =
    useState<StudioGenerationOutcome | null>(null);

  const [isCreateMaterialOpen, setIsCreateMaterialOpen] = useState(false);

  const isCloudSynced = Boolean(configStatus.isConfigured && user);

  const refreshCapabilities = useCallback(async () => {
    const report = await detectOnDeviceCapability();
    setCapabilityReport(report);
  }, []);

  // Initial startup probes: Firestore connectivity + Browser on-device capability
  useEffect(() => {
    void refreshCapabilities();

    if (configStatus.isConfigured) {
      void testFirestoreConnection().then(setFirestoreConnectivity);
    } else {
      setFirestoreConnectivity({
        connected: false,
        checkedAtMs: Date.now(),
        errorMessage: `Missing required environment variables: ${configStatus.missingRequiredKeys.join(', ')}`,
      });
    }

    const handleConnectivityChange = () => {
      void refreshCapabilities();
    };
    window.addEventListener('online', handleConnectivityChange);
    window.addEventListener('offline', handleConnectivityChange);
    return () => {
      window.removeEventListener('online', handleConnectivityChange);
      window.removeEventListener('offline', handleConnectivityChange);
    };
  }, [configStatus, refreshCapabilities]);

  // Firebase Auth listener
  useEffect(() => {
    const { auth } = getFirebaseServices();
    if (!auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        try {
          const profile = await ensureUserProfile(
            firebaseUser.uid,
            firebaseUser.displayName || firebaseUser.email || 'JANUS Researcher'
          );
          setUserProfile(profile);
          setInferenceModeState(profile.preferredInferenceMode);
          setCloudModelState(profile.preferredCloudModel || configStatus.cloudModel);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Failed to load profile.');
        }
      } else {
        setUserProfile(null);
        setMaterials([]);
        setConversations([]);
        setStudySets([]);
        setMessagesByConv({});
        setActiveConversationId(null);
      }
    });

    return () => unsubscribe();
  }, [configStatus.cloudModel]);

  // Firestore real-time subscriptions strictly when auth is ready & user is signed in
  useEffect(() => {
    if (!authReady || !user || !configStatus.isConfigured) {
      return;
    }

    setMaterialsLoading(true);
    const unsubMaterials = subscribeToMaterials(user.uid, (items) => {
      setMaterials(items);
      setMaterialsLoading(false);
    });
    const unsubConversations = subscribeToConversations(user.uid, (threads) => {
      setConversations(threads);
    });
    const unsubStudySets = subscribeToStudySets(user.uid, (sets) => {
      setStudySets(sets);
    });

    return () => {
      unsubMaterials();
      unsubConversations();
      unsubStudySets();
    };
  }, [authReady, user, configStatus.isConfigured]);

  // Active conversation messages subscription
  useEffect(() => {
    if (!authReady || !user || !configStatus.isConfigured || !activeConversationId) {
      return;
    }

    const unsubMessages = subscribeToMessages(
      user.uid,
      activeConversationId,
      (msgs) => {
        setMessagesByConv((prev) => ({
          ...prev,
          [activeConversationId]: msgs,
        }));
      }
    );

    return () => unsubMessages();
  }, [authReady, user, configStatus.isConfigured, activeConversationId]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    const { auth, googleProvider } = getFirebaseServices();
    if (!auth || !googleProvider) {
      setAuthError(
        `Firebase Authentication is not configured. Missing: ${configStatus.missingRequiredKeys.join(', ')}`
      );
      return;
    }

    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Google sign-in failed.');
    } finally {
      setIsSigningIn(false);
    }
  }, [configStatus.missingRequiredKeys]);

  const signOutUser = useCallback(async () => {
    const { auth } = getFirebaseServices();
    if (!auth) return;
    await signOut(auth);
  }, []);

  const updateDisplayName = useCallback(
    async (nextName: string) => {
      const safeName = truncateString(nextName, 120);
      if (!safeName) return;
      const { auth } = getFirebaseServices();
      if (auth?.currentUser) {
        await updateProfile(auth.currentUser, { displayName: safeName });
      }
      if (isCloudSynced && user) {
        await updateUserInferencePreferences(user.uid, {
          displayName: safeName,
          preferredInferenceMode: inferenceMode,
          preferredCloudModel: cloudModel,
        });
        setUserProfile((prev) =>
          prev ? { ...prev, displayName: safeName, updatedAtMs: Date.now() } : prev
        );
      }
    },
    [isCloudSynced, user, inferenceMode, cloudModel]
  );

  const setInferenceMode = useCallback(
    async (mode: InferenceModeOption) => {
      setInferenceModeState(mode);
      if (isCloudSynced && user) {
        await updateUserInferencePreferences(user.uid, {
          preferredInferenceMode: mode,
          preferredCloudModel: cloudModel,
        });
      }
    },
    [isCloudSynced, user, cloudModel]
  );

  const setCloudModel = useCallback(
    async (model: string) => {
      const safe = model.trim() || DEFAULT_CLOUD_MODEL;
      setCloudModelState(safe);
      if (isCloudSynced && user) {
        await updateUserInferencePreferences(user.uid, {
          preferredInferenceMode: inferenceMode,
          preferredCloudModel: safe,
        });
      }
    },
    [isCloudSynced, user, inferenceMode]
  );

  const triggerDeviceModelInit = useCallback(async () => {
    setDeviceInitMessage('Starting on-device model initialization...');
    setDeviceDownloadProgress(0);
    const outcome = await initializeOnDeviceModel((progress) => {
      setDeviceDownloadProgress(Math.round(progress * 100));
    });
    setDeviceDownloadProgress(outcome.ok ? 100 : null);
    setDeviceInitMessage(outcome.message);
    await refreshCapabilities();
  }, [refreshCapabilities]);

  const saveMaterial = useCallback(
    async (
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
      },
      editingId?: string
    ): Promise<string> => {
      if (isCloudSynced && user) {
        if (editingId) {
          await updateMaterial(user.uid, editingId, input);
          return editingId;
        }
        return await createMaterial(user.uid, input);
      }

      // Ephemeral browser-session storage when Firebase is unconfigured / signed out
      const clean = sanitizeMaterialInput(input);
      const now = Date.now();
      if (editingId) {
        setMaterials((prev) =>
          prev.map((m) =>
            m.id === editingId
              ? {
                  ...m,
                  ...clean,
                  pinned: Boolean(input.pinned),
                  sourceInfo: clean.sourceInfo,
                  updatedAtMs: now,
                }
              : m
          )
        );
        return editingId;
      }

      const localId = generateSafeDocId('local_mat');
      const newMat: KnowledgeMaterial = {
        id: localId,
        ownerId: 'local_session',
        ...clean,
        pinned: Boolean(input.pinned),
        createdAtMs: now,
        updatedAtMs: now,
      };
      setMaterials((prev) => [newMat, ...prev]);
      return localId;
    },
    [isCloudSynced, user]
  );

  const removeMaterial = useCallback(
    async (id: string) => {
      if (isCloudSynced && user) {
        await deleteMaterial(user.uid, id);
      } else {
        setMaterials((prev) => prev.filter((m) => m.id !== id));
      }
      setSelectedSourceIds((prev) => prev.filter((item) => item !== id));
    },
    [isCloudSynced, user]
  );

  const setMaterialMastery = useCallback(
    async (id: string, status: MasteryStatus) => {
      if (isCloudSynced && user) {
        await updateMaterialMastery(user.uid, id, status);
      } else {
        setMaterials((prev) =>
          prev.map((m) =>
            m.id === id ? { ...m, masteryStatus: status, updatedAtMs: Date.now() } : m
          )
        );
      }
    },
    [isCloudSynced, user]
  );

  const toggleMaterialPin = useCallback(
    async (id: string, pinned: boolean) => {
      if (isCloudSynced && user) {
        await updateMaterialPin(user.uid, id, pinned);
      } else {
        setMaterials((prev) =>
          prev.map((m) =>
            m.id === id ? { ...m, pinned, updatedAtMs: Date.now() } : m
          )
        );
      }
    },
    [isCloudSynced, user]
  );

  const saveSummaryToMaterial = useCallback(
    async (id: string, summary: string) => {
      const cleanSummary = truncateString(summary, 2000);
      if (!cleanSummary) return;
      if (isCloudSynced && user) {
        await updateMaterialSummary(user.uid, id, cleanSummary);
      } else {
        setMaterials((prev) =>
          prev.map((m) =>
            m.id === id ? { ...m, summary: cleanSummary, updatedAtMs: Date.now() } : m
          )
        );
      }
    },
    [isCloudSynced, user]
  );

  const saveAssistantReplyToVault = useCallback(
    async (title: string, content: string): Promise<string> => {
      const cleanTitle = truncateString(title || 'AI Assistant Synthesis', 160);
      return await saveMaterial({
        title: cleanTitle,
        category: 'Notes',
        sourceType: 'note',
        content,
        sourceInfo: 'Saved from JANUS AI Assistant',
        tags: ['ai-synthesis'],
        masteryStatus: 'captured',
      });
    },
    [saveMaterial]
  );

  const cancelActiveInference = useCallback(() => {
    if (inferenceAbortRef.current) {
      inferenceAbortRef.current.abort();
    }
  }, []);

  const startNewConversation = useCallback(async () => {
    if (isCloudSynced && user) {
      const id = await createConversation(user.uid, {
        title: 'New Knowledge Thread',
        selectedMaterialIds: selectedSourceIds,
        inferenceMode,
      });
      setActiveConversationId(id);
      return;
    }

    const localId = generateSafeDocId('local_conv');
    const now = Date.now();
    const thread: ConversationThread = {
      id: localId,
      ownerId: 'local_session',
      title: 'New Knowledge Thread',
      selectedMaterialIds: selectedSourceIds,
      inferenceMode,
      messageCount: 0,
      createdAtMs: now,
      updatedAtMs: now,
    };
    setConversations((prev) => [thread, ...prev]);
    setActiveConversationId(localId);
  }, [isCloudSynced, user, selectedSourceIds, inferenceMode]);

  const clearConversation = useCallback(
    async (conversationId: string) => {
      if (isCloudSynced && user) {
        await deleteConversationWithMessages(user.uid, conversationId);
      } else {
        setConversations((prev) => prev.filter((c) => c.id !== conversationId));
        setMessagesByConv((prev) => {
          const next = { ...prev };
          delete next[conversationId];
          return next;
        });
      }
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
      }
    },
    [isCloudSynced, user, activeConversationId]
  );

  const sendAssistantPrompt = useCallback(
    async (rawPrompt: string): Promise<HybridInferenceResult> => {
      const prompt = rawPrompt.trim();
      if (!prompt) {
        return {
          text: '',
          routeStatus: 'failed',
          inferenceMode,
          modelName: cloudModel,
          latencyMs: 0,
          errorMessage: 'Prompt cannot be empty.',
        };
      }

      setIsInferring(true);
      try {
        let convId = activeConversationId;
        const threadTitle = truncateString(prompt, 56);

        if (!convId) {
          if (isCloudSynced && user) {
            convId = await createConversation(user.uid, {
              title: threadTitle,
              selectedMaterialIds: selectedSourceIds,
              inferenceMode,
            });
          } else {
            convId = generateSafeDocId('local_conv');
            const now = Date.now();
            setConversations((prev) => [
              {
                id: convId!,
                ownerId: 'local_session',
                title: threadTitle,
                selectedMaterialIds: selectedSourceIds,
                inferenceMode,
                messageCount: 0,
                createdAtMs: now,
                updatedAtMs: now,
              },
              ...prev,
            ]);
          }
          setActiveConversationId(convId);
        } else if (isCloudSynced && user) {
          const existingConv = conversations.find((c) => c.id === convId);
          await updateConversationSettings(user.uid, convId, {
            title:
              existingConv && existingConv.messageCount === 0
                ? threadTitle
                : existingConv?.title || threadTitle,
            selectedMaterialIds: selectedSourceIds,
            inferenceMode,
          });
        }

        const currentMessages = messagesByConv[convId] ?? [];
        const userMessagePayload: Omit<
          ChatMessage,
          'id' | 'conversationId' | 'ownerId' | 'createdAtMs'
        > = {
          role: 'user',
          content: prompt,
          routeStatus: 'user_input',
          inferenceMode,
          modelName: 'User Prompt',
          latencyMs: 0,
          sourceMaterialIds: selectedSourceIds,
        };

        if (isCloudSynced && user) {
          await addChatMessage(user.uid, convId, userMessagePayload);
        } else {
          const localMsg: ChatMessage = {
            ...userMessagePayload,
            id: generateSafeDocId('local_msg'),
            conversationId: convId,
            ownerId: 'local_session',
            createdAtMs: Date.now(),
          };
          setMessagesByConv((prev) => ({
            ...prev,
            [convId!]: [...(prev[convId!] ?? []), localMsg],
          }));
        }

        const selectedMaterials = materials.filter((m) =>
          selectedSourceIds.includes(m.id)
        );
        const groundedPrompt = buildGroundedPrompt(
          prompt,
          selectedMaterials,
          currentMessages.map((m) => ({ role: m.role, content: m.content }))
        );

        const controller = new AbortController();
        inferenceAbortRef.current = controller;

        const inferenceResult = await runHybridInference({
          prompt: groundedPrompt,
          mode: inferenceMode,
          cloudModel,
          signal: controller.signal,
          groundedSourceCount: selectedMaterials.length,
        });

        inferenceAbortRef.current = null;
        setLastInferenceResult(inferenceResult);

        const assistantContent =
          inferenceResult.routeStatus === 'on_device' ||
          inferenceResult.routeStatus === 'in_cloud'
            ? inferenceResult.text
            : inferenceResult.errorMessage ||
              'Inference did not complete. Check diagnostics for details.';

        const assistantPayload: Omit<
          ChatMessage,
          'id' | 'conversationId' | 'ownerId' | 'createdAtMs'
        > = {
          role: 'assistant',
          content: assistantContent,
          routeStatus: inferenceResult.routeStatus,
          inferenceMode: inferenceResult.inferenceMode,
          modelName: inferenceResult.modelName,
          latencyMs: inferenceResult.latencyMs,
          sourceMaterialIds: selectedSourceIds,
          ...(inferenceResult.errorMessage
            ? { errorMessage: inferenceResult.errorMessage }
            : {}),
        };

        if (isCloudSynced && user) {
          await addChatMessage(user.uid, convId, assistantPayload);
        } else {
          const localReply: ChatMessage = {
            ...assistantPayload,
            id: generateSafeDocId('local_msg'),
            conversationId: convId,
            ownerId: 'local_session',
            createdAtMs: Date.now(),
          };
          setMessagesByConv((prev) => ({
            ...prev,
            [convId!]: [...(prev[convId!] ?? []), localReply],
          }));
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    title: c.messageCount === 0 ? threadTitle : c.title,
                    messageCount: c.messageCount + 2,
                    updatedAtMs: Date.now(),
                  }
                : c
            )
          );
        }

        return inferenceResult;
      } finally {
        inferenceAbortRef.current = null;
        setIsInferring(false);
      }
    },
    [
      activeConversationId,
      cloudModel,
      conversations,
      inferenceMode,
      isCloudSynced,
      materials,
      messagesByConv,
      selectedSourceIds,
      user,
    ]
  );

  const regenerateLastResponse = useCallback(async (): Promise<HybridInferenceResult | null> => {
    const activeMsgs = activeConversationId
      ? messagesByConv[activeConversationId] ?? []
      : [];
    const lastUserMessage = [...activeMsgs].reverse().find((m) => m.role === 'user');
    if (!lastUserMessage) {
      return null;
    }
    return await sendAssistantPrompt(lastUserMessage.content);
  }, [activeConversationId, messagesByConv, sendAssistantPrompt]);

  const createStudioArtifact = useCallback(
    async (
      materialId: string,
      studioMode: StudioMode,
      options?: {
        summaryDepth?: SummaryDepth;
        explanationDepth?: ExplanationDepth;
      }
    ): Promise<StudioGenerationOutcome> => {
      const material = materials.find((m) => m.id === materialId);
      if (!material) {
        const missingOutcome: StudioGenerationOutcome = {
          inference: {
            text: '',
            routeStatus: 'failed',
            inferenceMode,
            modelName: cloudModel,
            latencyMs: 0,
            errorCategory: 'unknown-error',
            errorMessage: 'Selected Knowledge Vault material could not be found.',
          },
        };
        setLastStudyOutcome(missingOutcome);
        return missingOutcome;
      }

      setIsGeneratingStudy(true);
      try {
        const outcome = await generateStudyArtifact({
          material,
          studioMode,
          inferenceMode,
          cloudModel,
          summaryDepth: options?.summaryDepth,
          explanationDepth: options?.explanationDepth,
        });

        setLastInferenceResult(outcome.inference);
        setLastStudyOutcome(outcome);

        const routeOk =
          outcome.inference.routeStatus === 'on_device' ||
          outcome.inference.routeStatus === 'in_cloud';

        if (routeOk && !outcome.parseError) {
          const newStudyInput: Omit<
            StudySet,
            'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'
          > = {
            materialId: material.id,
            materialTitle: material.title,
            mode: studioMode,
            routeStatus: outcome.inference.routeStatus as 'on_device' | 'in_cloud',
            ...(outcome.summaryText ? { summaryText: outcome.summaryText } : {}),
            ...(outcome.explanationText
              ? { explanationText: outcome.explanationText }
              : {}),
            ...(outcome.flashcards ? { flashcards: outcome.flashcards } : {}),
            ...(outcome.quizQuestions ? { quizQuestions: outcome.quizQuestions } : {}),
            ...(outcome.learningPlan ? { learningPlan: outcome.learningPlan } : {}),
            completedCount: 0,
          };

          if (isCloudSynced && user) {
            await createStudySet(user.uid, newStudyInput);
          } else {
            const now = Date.now();
            setStudySets((prev) => [
              {
                ...newStudyInput,
                id: generateSafeDocId('local_study'),
                ownerId: 'local_session',
                createdAtMs: now,
                updatedAtMs: now,
              },
              ...prev,
            ]);
          }
        }

        return outcome;
      } finally {
        setIsGeneratingStudy(false);
      }
    },
    [cloudModel, inferenceMode, isCloudSynced, materials, user]
  );

  const updateStudySetProgress = useCallback(
    async (
      studySetId: string,
      completedCount: number,
      lastScorePercent?: number,
      learningPlan?: LearningPlanSession[]
    ) => {
      if (isCloudSynced && user) {
        await recordStudyProgress(user.uid, studySetId, {
          completedCount,
          lastScorePercent,
          learningPlan,
        });
      } else {
        setStudySets((prev) =>
          prev.map((s) =>
            s.id === studySetId
              ? {
                  ...s,
                  completedCount,
                  ...(lastScorePercent !== undefined ? { lastScorePercent } : {}),
                  ...(learningPlan !== undefined ? { learningPlan } : {}),
                  updatedAtMs: Date.now(),
                }
              : s
          )
        );
      }
    },
    [isCloudSynced, user]
  );

  const activeMessages = activeConversationId
    ? messagesByConv[activeConversationId] ?? []
    : [];

  const value: JanusContextValue = {
    activeView,
    setActiveView,
    theme,
    setTheme,
    toggleTheme,
    configStatus,
    firestoreConnectivity,
    authReady,
    user,
    userProfile,
    authError,
    isSigningIn,
    signInWithGoogle,
    signOutUser,
    updateDisplayName,
    isCloudSynced,
    capabilityReport,
    refreshCapabilities,
    inferenceMode,
    setInferenceMode,
    cloudModel,
    setCloudModel,
    lastInferenceResult,
    deviceDownloadProgress,
    deviceInitMessage,
    triggerDeviceModelInit,
    materials,
    materialsLoading,
    saveMaterial,
    removeMaterial,
    setMaterialMastery,
    toggleMaterialPin,
    saveSummaryToMaterial,
    saveAssistantReplyToVault,
    conversations,
    activeConversationId,
    setActiveConversationId,
    messages: activeMessages,
    selectedSourceIds,
    setSelectedSourceIds,
    isInferring,
    sendAssistantPrompt,
    regenerateLastResponse,
    cancelActiveInference,
    startNewConversation,
    clearConversation,
    studySets,
    isGeneratingStudy,
    lastStudyOutcome,
    createStudioArtifact,
    updateStudySetProgress,
    isCreateMaterialOpen,
    setIsCreateMaterialOpen,
  };

  return <JanusContext.Provider value={value}>{children}</JanusContext.Provider>;
}

export function useJanus(): JanusContextValue {
  const ctx = useContext(JanusContext);
  if (!ctx) {
    throw new Error('useJanus must be used within a JanusProvider');
  }
  return ctx;
}
