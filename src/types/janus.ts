export type AppView =
  | 'dashboard'
  | 'vault'
  | 'assistant'
  | 'studio'
  | 'settings';

export type ThemeMode = 'dark' | 'light';

export type InferenceModeOption =
  | 'prefer_on_device'
  | 'prefer_in_cloud'
  | 'only_on_device'
  | 'only_in_cloud';

export type InferenceRouteStatus =
  | 'on_device'
  | 'in_cloud'
  | 'unavailable'
  | 'failed';

export type MessageRouteStatus = InferenceRouteStatus | 'user_input';

export type InferenceErrorCategory =
  | 'missing-config'
  | 'auth-or-appcheck'
  | 'model-unavailable'
  | 'rate-limited'
  | 'timeout'
  | 'cancelled'
  | 'network-offline'
  | 'invalid-output'
  | 'unknown-error';

export type MaterialCategory =
  | 'Architecture'
  | 'Research'
  | 'Engineering'
  | 'Strategy'
  | 'Notes'
  | 'Reference';

export type SourceType = 'note' | 'article' | 'documentation' | 'transcript';

export type MasteryStatus = 'captured' | 'reviewed' | 'mastered';

export type StudioMode =
  | 'summary'
  | 'explanation'
  | 'flashcards'
  | 'quiz'
  | 'learning_plan';

export type SummaryDepth = 'concise' | 'detailed';
export type ExplanationDepth = 'beginner' | 'advanced';

export interface KnowledgeMaterial {
  id: string;
  ownerId: string;
  title: string;
  category: MaterialCategory;
  sourceType: SourceType;
  content: string;
  summary?: string;
  sourceInfo?: string;
  pinned?: boolean;
  tags: string[];
  wordCount: number;
  masteryStatus: MasteryStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ConversationThread {
  id: string;
  ownerId: string;
  title: string;
  selectedMaterialIds: string[];
  inferenceMode: InferenceModeOption;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  routeStatus: MessageRouteStatus;
  inferenceMode: InferenceModeOption;
  modelName: string;
  latencyMs: number;
  sourceMaterialIds: string[];
  errorMessage?: string;
  createdAtMs: number;
}

export interface FlashcardItem {
  front: string;
  back: string;
}

export interface QuizQuestionItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LearningPlanSession {
  title: string;
  durationMinutes: number;
  objectives: string[];
  completed?: boolean;
}

export interface StudySet {
  id: string;
  ownerId: string;
  materialId: string;
  materialTitle: string;
  mode: StudioMode;
  routeStatus: 'on_device' | 'in_cloud';
  summaryText?: string;
  explanationText?: string;
  flashcards?: FlashcardItem[];
  quizQuestions?: QuizQuestionItem[];
  learningPlan?: LearningPlanSession[];
  completedCount: number;
  lastScorePercent?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  preferredInferenceMode: InferenceModeOption;
  preferredCloudModel: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
  appCheckSiteKey?: string;
  appCheckProvider: 'recaptcha-enterprise' | 'recaptcha-v3';
  appCheckDebug: boolean;
  cloudModel: string;
}

export interface FirebaseConfigStatus {
  isConfigured: boolean;
  isAppCheckConfigured: boolean;
  missingRequiredKeys: string[];
  missingOptionalKeys: string[];
  projectId: string | null;
  cloudModel: string;
  appCheckProvider: 'recaptcha-enterprise' | 'recaptcha-v3';
}

export type OnDeviceAvailabilityState =
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable'
  | 'unsupported-browser';

export type PlatformCategory =
  | 'desktop-web'
  | 'android-mobile-web'
  | 'ios-mobile-web'
  | 'other-mobile-web';

export interface HybridCapabilityReport {
  browserOnline: boolean;
  platformCategory: PlatformCategory;
  onDeviceSupportedByPlatform: boolean;
  onDeviceApiDetected: boolean;
  onDeviceAvailability: OnDeviceAvailabilityState;
  firebaseConfigured: boolean;
  appCheckConfigured: boolean;
  checkedAtMs: number;
  diagnosticNote: string;
}

export interface HybridInferenceResult {
  text: string;
  routeStatus: InferenceRouteStatus;
  inferenceMode: InferenceModeOption;
  modelName: string;
  latencyMs: number;
  errorCode?: string;
  errorCategory?: InferenceErrorCategory;
  errorMessage?: string;
  recoveryHint?: string;
  retryCount?: number;
  groundedSourceCount?: number;
}
