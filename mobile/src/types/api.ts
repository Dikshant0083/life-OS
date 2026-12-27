export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskStatus = 'PENDING' | 'COMPLETED';
export type BillCategory =
  | 'ELECTRICITY' | 'WATER' | 'INTERNET' | 'MOBILE' | 'RENT'
  | 'CREDIT_CARD' | 'INSURANCE' | 'LOAN_EMI' | 'OTT' | 'SUBSCRIPTION' | 'GYM' | 'EDUCATION' | 'CUSTOM';
export type BillRecurrence = 'ONE_TIME' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  planTier: string;
  testUser: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
  devVerificationCode?: string | null;
}

export interface PreferencesDto {
  timezone: string;
  currency: string;
  theme: 'SYSTEM' | 'LIGHT' | 'DARK';
  morningBriefingTime: string;
  quietHoursStart: string;
  quietHoursEnd: string;
  notificationsEnabled: boolean;
  aiRoutineConsent: boolean;
}

export interface ProfileResponse extends UserSummary {
  preferences: PreferencesDto;
}

export interface CategoryDto {
  id: string;
  name: string;
  icon: string;
  colorHex: string;
  system: boolean;
}

export interface RecurrenceDto {
  id: string;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'CUSTOM_INTERVAL' | 'WEEKDAYS';
  intervalValue: number;
  weekdaysCsv?: string | null;
  dayOfMonth?: number | null;
  endDate?: string | null;
}

export interface TaskResponse {
  id: string;
  title: string;
  description?: string | null;
  priority: Priority;
  status: TaskStatus;
  category?: CategoryDto | null;
  recurrence?: RecurrenceDto | null;
  dueAt?: string | null;
  scheduledStartAt?: string | null;
  durationMinutes?: number | null;
  occurrenceDate?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface BillResponse {
  id: string;
  name: string;
  category: BillCategory;
  amount: number;
  currency: string;
  dueDate: string;
  recurrenceFrequency: BillRecurrence;
  reminderDaysBefore: number;
  effectiveStatus: 'UPCOMING' | 'PAID' | 'OVERDUE';
  notes?: string | null;
  lastPaidAt?: string | null;
}

export interface BillPaymentResponse {
  id: string;
  billId: string;
  amountPaid: number;
  currency: string;
  paidAt: string;
  note?: string | null;
}

export interface BillsOverviewResponse {
  totalUpcoming: number;
  totalPaidThisMonth: number;
  currency: string;
  bills: BillResponse[];
  /** Newest first */
  payments: PaidBill[];
}

export interface PaidBill {
  id: string;
  billId: string;
  name: string;
  category: BillCategory;
  amountPaid: number;
  currency: string;
  paidAt: string;
}

export type SpentCategory =
  | 'FOOD' | 'GROCERIES' | 'TRAVEL' | 'SHOPPING' | 'BILLS' | 'HEALTH' | 'ENTERTAINMENT' | 'EDUCATION' | 'OTHER';
export type ReceivedCategory = 'SALARY' | 'TRANSFER' | 'REFUND' | 'OTHER';

export interface ExpenseResponse {
  id: string;
  direction: 'SPENT' | 'RECEIVED';
  amount: number;
  currency: string;
  category: SpentCategory | ReceivedCategory;
  note?: string | null;
  spentOn: string;
}

export interface ExpenseMonthResponse {
  spent: number;
  received: number;
  budget: number | null;
  currency: string;
  expenses: ExpenseResponse[];
}

export interface NotificationDto {
  id: string;
  title: string;
  body: string;
  notificationType: 'TASK_REMINDER' | 'BILL_REMINDER' | 'MORNING_BRIEFING' | 'TRIP_ALERT';
  read: boolean;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  title: string;
  minutes: number;
  finishedAt: string;
}

export interface Habit {
  id: string;
  name: string;
  streak: number;
  /** YYYY-MM-DD, oldest first */
  doneDays: string[];
}

export interface DayNote {
  day: string;
  topTaskIds: string[];
  mood?: 'GREAT' | 'OKAY' | 'HARD' | null;
  note?: string | null;
}

export interface BillFile {
  id: string;
  createdAt: string;
}

export interface BillFileData {
  contentType: string;
  base64: string;
}

export interface WeekStats {
  from: string;
  to: string;
  /** Monday to Sunday */
  tasksPerDay: number[];
  tasksDone: number;
  focusMinutes: number;
  habitTicks: number;
  spent: number;
  billsPaid: number;
}

export interface WeekReport {
  week: WeekStats;
  previous: WeekStats;
  currency: string;
}

export interface GroupMember {
  id: string;
  name: string;
  upiId?: string | null;
  me: boolean;
  /** Has joined with their own account */
  joined: boolean;
  /** Positive: the others owe this member */
  balance: number;
}

export interface GroupExpense {
  id: string;
  title: string;
  amount: number;
  paidBy: string;
  splitWith: string[];
  spentOn: string;
  settlement: boolean;
}

export interface TripItem {
  id: string;
  kind: 'PLAN' | 'PACK';
  title: string;
  plannedOn?: string | null;
  done: boolean;
}

/** A group that shares costs. With a start date it is a trip. */
export interface Group {
  id: string;
  name: string;
  destination?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  currency: string;
  /** You made this group, so you can invite, remove and delete */
  owner: boolean;
  total: number;
  members: GroupMember[];
  expenses: GroupExpense[];
  debts: { from: string; to: string; amount: number }[];
  items: TripItem[];
}

export interface TodayDashboardResponse {
  greeting: string;
  todayDate: string;
  timezone: string;
  totalTodayCount: number;
  completedTodayCount: number;
  completionPercent: number;
  overdueTasks: TaskResponse[];
  todayTasks: TaskResponse[];
  highPriorityTasks: TaskResponse[];
  dueTodayBills: BillResponse[];
  upcomingBills: BillResponse[];
  tomorrowTaskCount: number;
  aiDailySuggestion: string;
}

export interface ProposalDto {
  id: string;
  actionType: 'CREATE_TASK' | 'CREATE_BILL';
  summaryText: string;
  status: 'PENDING_APPROVAL' | 'CONFIRMED' | 'REJECTED';
  payload: Record<string, unknown>;
}

export interface AiChatResponse {
  conversationId: string;
  assistantReply: string;
  needsClarification: boolean;
  quickReplies: string[];
  proposals: ProposalDto[];
  remainingDailyPrompts: number;
}
