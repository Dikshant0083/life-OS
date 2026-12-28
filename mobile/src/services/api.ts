import { useAppStore } from '@/store/useAppStore';
import {
  AiChatResponse,
  AuthResponse,
  BillFile,
  BillFileData,
  BillPaymentResponse,
  BillResponse,
  BillsOverviewResponse,
  CategoryDto,
  DayNote,
  ExpenseMonthResponse,
  ExpenseResponse,
  FocusSession,
  Group,
  GroupExpense,
  Habit,
  NotificationDto,
  PreferencesDto,
  ProfileResponse,
  ProposalDto,
  TaskResponse,
  TodayDashboardResponse,
  TripItem,
  WeekReport,
} from '@/types/api';

export interface TaskInput {
  title: string;
  description?: string;
  priority: string;
  categoryName: string;
  dueAt?: string;
}

export interface BillInput {
  name: string;
  category: string;
  amount: number;
  dueDate: string;
  recurrenceFrequency: string;
  reminderDaysBefore?: number;
}

export interface GroupInput {
  name: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  friends?: string[];
}

/** sourceRef: the bank's reference, for entries read from an SMS */
export type ExpenseInput = Omit<ExpenseResponse, 'id' | 'currency'> & { sourceRef?: string };

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

/** Always the newest release on GitHub */
export const APP_DOWNLOAD_URL = 'https://github.com/Dikshant0083/life-OS/releases/latest/download/LifeOS.apk';

// In-memory offline fallback for instant Firebase Test User preview even when local backend is stopped
const todayStr = new Date().toISOString().slice(0, 10);
const demoState: {
  tasks: TaskResponse[];
  bills: BillResponse[];
  payments: Record<string, BillPaymentResponse[]>;
  proposals: Record<string, ProposalDto>;
  prefs: PreferencesDto;
  expenses: ExpenseResponse[];
  budget: number | null;
  notifications: NotificationDto[];
} = {
  tasks: [
    {
      id: 'demo-t-1',
      title: 'Submit Client GST Invoice',
      description: 'Send monthly PDF invoice before EOD',
      priority: 'URGENT',
      status: 'PENDING',
      category: { id: 'c2', name: 'Work', icon: 'briefcase', colorHex: '#0EA5E9', system: true },
      dueAt: new Date(Date.now() - 86400000).toISOString(),
      durationMinutes: 30,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-t-2',
      title: 'Java Spring Boot — 2h Study',
      description: 'Complete REST validation & Flyway migrations',
      priority: 'HIGH',
      status: 'PENDING',
      category: { id: 'c3', name: 'Education', icon: 'book', colorHex: '#8B5CF6', system: true },
      recurrence: { id: 'r1', frequency: 'WEEKDAYS', intervalValue: 1, weekdaysCsv: 'MON,TUE,THU' },
      dueAt: new Date().toISOString(),
      scheduledStartAt: new Date().toISOString(),
      durationMinutes: 120,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-t-3',
      title: 'Order groceries & milk',
      priority: 'MEDIUM',
      status: 'PENDING',
      category: { id: 'c7', name: 'Household', icon: 'home', colorHex: '#14B8A6', system: true },
      dueAt: new Date().toISOString(),
      durationMinutes: 45,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-t-4',
      title: 'Morning 5km run',
      priority: 'MEDIUM',
      status: 'COMPLETED',
      category: { id: 'c5', name: 'Health', icon: 'heart', colorHex: '#10B981', system: true },
      dueAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
  ],
  bills: [
    {
      id: 'demo-b-1',
      name: 'House Rent',
      category: 'RENT',
      amount: 18500,
      currency: 'INR',
      dueDate: todayStr,
      recurrenceFrequency: 'MONTHLY',
      reminderDaysBefore: 3,
      effectiveStatus: 'UPCOMING',
      notes: 'Monthly apartment rent',
    },
    {
      id: 'demo-b-2',
      name: 'BESCOM Electricity',
      category: 'ELECTRICITY',
      amount: 1840,
      currency: 'INR',
      dueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      recurrenceFrequency: 'MONTHLY',
      reminderDaysBefore: 3,
      effectiveStatus: 'UPCOMING',
      notes: 'Meter #KA-40291',
    },
    {
      id: 'demo-b-3',
      name: 'Airtel Xstream Fiber',
      category: 'INTERNET',
      amount: 999,
      currency: 'INR',
      dueDate: new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10),
      recurrenceFrequency: 'MONTHLY',
      reminderDaysBefore: 2,
      effectiveStatus: 'UPCOMING',
    },
  ],
  payments: {
    'demo-b-2': [
      { id: 'p1', billId: 'demo-b-2', amountPaid: 1790, currency: 'INR', paidAt: new Date(Date.now() - 30 * 86400000).toISOString(), note: 'Paid on time' },
    ],
  },
  proposals: {},
  prefs: {
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    theme: 'DARK',
    morningBriefingTime: '08:00',
    quietHoursStart: '22:30',
    quietHoursEnd: '07:00',
    notificationsEnabled: true,
    aiRoutineConsent: false,
  },
  expenses: [
    { id: 'demo-e-1', direction: 'SPENT', amount: 250, currency: 'INR', category: 'FOOD', note: 'Lunch', spentOn: todayStr },
    { id: 'demo-e-2', direction: 'SPENT', amount: 120, currency: 'INR', category: 'TRAVEL', note: 'Metro card', spentOn: todayStr },
    { id: 'demo-e-3', direction: 'RECEIVED', amount: 500, currency: 'INR', category: 'TRANSFER', note: 'From Rohan', spentOn: todayStr },
  ],
  budget: null,
  notifications: [
    { id: 'demo-n-1', title: 'Bill reminder', body: 'House Rent (₹18500) is due today', notificationType: 'BILL_REMINDER', read: false, createdAt: new Date().toISOString() },
    { id: 'demo-n-2', title: 'Good morning', body: '3 tasks today, 1 overdue, 1 bill to pay', notificationType: 'MORNING_BRIEFING', read: true, createdAt: new Date().toISOString() },
  ],
};

async function errorFrom(res: Response): Promise<Error> {
  const text = await res.text();
  try {
    return new Error(JSON.parse(text).message || `HTTP ${res.status}`);
  } catch {
    return new Error(text || `HTTP ${res.status}`);
  }
}

// Refresh tokens are single-use, so parallel 401s must share one refresh call
let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const { refreshToken, setSession, clearSession } = useAppStore.getState();
  const r = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (r.ok) {
    const next = (await r.json()) as AuthResponse;
    await setSession(next.accessToken, next.refreshToken, next.user, false);
  } else if (r.status === 401) {
    await clearSession();
  }
  return r.ok;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { accessToken, offlineDemoMode } = useAppStore.getState();
  if (offlineDemoMode) {
    throw new Error('This needs the LifeOS server. Start it, then sign in again.');
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (res.status === 401 && accessToken && !path.startsWith('/auth/')) {
    if (useAppStore.getState().accessToken === accessToken) {
      await (refreshing ??= refreshSession().finally(() => {
        refreshing = null;
      }));
    }
    const current = useAppStore.getState().accessToken;
    if (current && current !== accessToken) {
      headers.Authorization = `Bearer ${current}`;
      res = await fetch(`${API_URL}${path}`, { ...init, headers });
    }
  }
  if (!res.ok) throw await errorFrom(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
}

export const api = {
  async loginFirebaseTestUser(email: string, fullName: string, idToken?: string | null): Promise<{ auth: AuthResponse; offlineDemo: boolean }> {
    try {
      const auth = await request<AuthResponse>('/auth/firebase', {
        method: 'POST',
        body: JSON.stringify({ idToken, email, fullName, demoTestUser: true }),
      });
      return { auth, offlineDemo: false };
    } catch (e) {
      // fetch throws TypeError only when the server is unreachable; a rejected login must not open the demo
      if (!(e instanceof TypeError)) throw e;
      const auth: AuthResponse = {
        accessToken: 'firebase-test-offline-token',
        refreshToken: 'firebase-test-offline-refresh',
        user: {
          id: '00000000-0000-0000-0000-000000000001',
          email,
          fullName,
          emailVerified: true,
          planTier: 'FREE',
          testUser: true,
        },
      };
      return { auth, offlineDemo: true };
    }
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async register(fullName: string, email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password, timezone: 'Asia/Kolkata', currency: 'INR' }),
    });
  },

  async verifyEmail(email: string, code: string): Promise<void> {
    await request('/auth/verify-email', { method: 'POST', body: JSON.stringify({ email, code }) });
  },

  async resendVerification(email: string): Promise<string | undefined> {
    const res = await request<{ devVerificationCode?: string }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res.devVerificationCode;
  },

  async forgotPassword(email: string): Promise<string | undefined> {
    const res = await request<{ devResetCode?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res.devResetCode;
  },

  async resetPassword(email: string, code: string, newPassword: string): Promise<void> {
    await request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, code, newPassword }) });
  },

  async logout(): Promise<void> {
    const { refreshToken } = useAppStore.getState();
    await request('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) });
  },

  getReminders: () => request<{ title: string; body: string; at: string }[]>('/reminders'),

  async exportData(): Promise<unknown> {
    if (useAppStore.getState().offlineDemoMode) return demoState;
    return request('/me/export');
  },

  async deleteAccount(): Promise<void> {
    if (useAppStore.getState().offlineDemoMode) return;
    await request('/me', { method: 'DELETE' });
  },

  async getDashboard(): Promise<TodayDashboardResponse> {
    try {
      return await request<TodayDashboardResponse>('/dashboard/today');
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const done = demoState.tasks.filter((t) => t.status === 'COMPLETED').length;
      const total = demoState.tasks.length;
      return {
        greeting: `Good day, ${(useAppStore.getState().user?.fullName || 'Aarav').split(' ')[0]}`,
        todayDate: todayStr,
        timezone: 'Asia/Kolkata',
        totalTodayCount: total,
        completedTodayCount: done,
        completionPercent: total ? Math.round((done * 100) / total) : 100,
        overdueTasks: demoState.tasks.filter((t) => t.priority === 'URGENT' && t.status === 'PENDING'),
        todayTasks: demoState.tasks,
        highPriorityTasks: demoState.tasks.filter((t) => t.status === 'PENDING' && (t.priority === 'HIGH' || t.priority === 'URGENT')),
        dueTodayBills: demoState.bills.filter((b) => b.dueDate <= todayStr && b.effectiveStatus !== 'PAID'),
        upcomingBills: demoState.bills.filter((b) => b.dueDate > todayStr && b.effectiveStatus !== 'PAID'),
        tomorrowTaskCount: 2,
        aiDailySuggestion: 'Focus first on Java Spring Boot Study; House Rent (₹18,500) is due today.',
      };
    }
  },

  async getTasks(filter?: string): Promise<TaskResponse[]> {
    try {
      return await request<TaskResponse[]>(`/tasks${filter ? `?filter=${filter}` : ''}`);
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      if (filter === 'OVERDUE') return demoState.tasks.filter((t) => t.priority === 'URGENT' && t.status === 'PENDING');
      if (filter === 'COMPLETED') return demoState.tasks.filter((t) => t.status === 'COMPLETED');
      return demoState.tasks;
    }
  },

  async createTask(payload: TaskInput & { recurrence?: unknown }): Promise<TaskResponse> {
    try {
      return await request<TaskResponse>('/tasks', { method: 'POST', body: JSON.stringify(payload) });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const created: TaskResponse = {
        id: `demo-t-${Date.now()}`,
        title: payload.title,
        description: payload.description,
        priority: payload.priority as TaskResponse['priority'],
        status: 'PENDING',
        category: { id: 'c1', name: payload.categoryName, icon: 'tag', colorHex: '#5B5CE6', system: true },
        dueAt: payload.dueAt || new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      demoState.tasks = [created, ...demoState.tasks];
      return created;
    }
  },

  async updateTask(id: string, payload: TaskInput): Promise<TaskResponse> {
    try {
      return await request<TaskResponse>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const { categoryName, priority, ...rest } = payload;
      demoState.tasks = demoState.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              ...rest,
              priority: priority as TaskResponse['priority'],
              category: { id: 'c1', name: categoryName, icon: 'tag', colorHex: '#5B5CE6', system: true },
            }
          : t
      );
      return demoState.tasks.find((t) => t.id === id)!;
    }
  },

  async completeTask(id: string, focusedMinutes = 0): Promise<TaskResponse> {
    try {
      return await request<TaskResponse>(`/tasks/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ focusedMinutes }),
      });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.tasks = demoState.tasks.map((t) =>
        t.id === id ? { ...t, status: 'COMPLETED', completedAt: new Date().toISOString() } : t
      );
      return demoState.tasks.find((t) => t.id === id)!;
    }
  },

  async deleteTask(id: string): Promise<void> {
    try {
      await request<void>(`/tasks/${id}`, { method: 'DELETE' });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.tasks = demoState.tasks.filter((t) => t.id !== id);
    }
  },

  async getCategories(): Promise<CategoryDto[]> {
    try {
      return await request<CategoryDto[]>('/tasks/categories');
    } catch {
      return [
        { id: 'c1', name: 'Personal', icon: 'user', colorHex: '#5B5CE6', system: true },
        { id: 'c2', name: 'Work', icon: 'briefcase', colorHex: '#0EA5E9', system: true },
        { id: 'c3', name: 'Education', icon: 'book', colorHex: '#8B5CF6', system: true },
        { id: 'c5', name: 'Health', icon: 'heart', colorHex: '#10B981', system: true },
        { id: 'c6', name: 'Finance', icon: 'credit-card', colorHex: '#F59E0B', system: true },
        { id: 'c7', name: 'Household', icon: 'home', colorHex: '#14B8A6', system: true },
      ];
    }
  },

  async getBills(): Promise<BillsOverviewResponse> {
    try {
      return await request<BillsOverviewResponse>('/bills');
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const sum = (bills: BillResponse[]) => bills.reduce((acc, b) => acc + b.amount, 0);
      const paid = demoState.bills.filter((b) => b.effectiveStatus === 'PAID');
      return {
        totalUpcoming: sum(demoState.bills.filter((b) => b.effectiveStatus !== 'PAID')),
        totalPaidThisMonth: sum(paid),
        currency: 'INR',
        bills: demoState.bills,
        payments: paid.map((b) => ({ ...b, billId: b.id, amountPaid: b.amount, paidAt: b.lastPaidAt! })),
      };
    }
  },

  async createBill(payload: BillInput): Promise<BillResponse> {
    try {
      return await request<BillResponse>('/bills', { method: 'POST', body: JSON.stringify(payload) });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const b: BillResponse = {
        id: `demo-b-${Date.now()}`,
        name: payload.name,
        category: payload.category as BillResponse['category'],
        amount: payload.amount,
        currency: 'INR',
        dueDate: payload.dueDate,
        recurrenceFrequency: payload.recurrenceFrequency as BillResponse['recurrenceFrequency'],
        reminderDaysBefore: payload.reminderDaysBefore ?? 3,
        effectiveStatus: 'UPCOMING',
      };
      demoState.bills = [b, ...demoState.bills];
      return b;
    }
  },

  async updateBill(id: string, payload: BillInput): Promise<BillResponse> {
    try {
      return await request<BillResponse>(`/bills/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.bills = demoState.bills.map((b) => (b.id === id ? ({ ...b, ...payload } as BillResponse) : b));
      return demoState.bills.find((b) => b.id === id)!;
    }
  },

  async deleteBill(id: string): Promise<void> {
    try {
      await request<void>(`/bills/${id}`, { method: 'DELETE' });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.bills = demoState.bills.filter((b) => b.id !== id);
    }
  },

  async markBillPaid(id: string): Promise<BillResponse> {
    try {
      return await request<BillResponse>(`/bills/${id}/pay`, { method: 'POST', body: JSON.stringify({ note: 'Marked paid in LifeOS' }) });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.bills = demoState.bills.map((b) => (b.id === id ? { ...b, effectiveStatus: 'PAID', lastPaidAt: new Date().toISOString() } : b));
      return demoState.bills.find((b) => b.id === id)!;
    }
  },

  async undoBillPayment(billId: string, paymentId: string): Promise<void> {
    try {
      await send<void>('DELETE', `/bills/${billId}/payments/${paymentId}`);
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.bills = demoState.bills.map((b) => (b.id === billId ? { ...b, effectiveStatus: 'UPCOMING', lastPaidAt: undefined } : b));
    }
  },

  async getBillPayments(id: string): Promise<BillPaymentResponse[]> {
    try {
      return await request<BillPaymentResponse[]>(`/bills/${id}/payments`);
    } catch {
      return demoState.payments[id] || [];
    }
  },

  async getExpenses(month: string): Promise<ExpenseMonthResponse> {
    try {
      return await request<ExpenseMonthResponse>(`/expenses?month=${month}`);
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const expenses = demoState.expenses.filter((x) => x.spentOn.startsWith(month));
      const sum = (direction: string) => expenses.reduce((acc, x) => acc + (x.direction === direction ? x.amount : 0), 0);
      return { spent: sum('SPENT'), received: sum('RECEIVED'), budget: demoState.budget, currency: 'INR', expenses };
    }
  },

  /** Adds an expense, or replaces the one with this id. */
  async saveExpense(input: ExpenseInput, id?: string): Promise<ExpenseResponse> {
    try {
      return await request<ExpenseResponse>(id ? `/expenses/${id}` : '/expenses', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(input),
      });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const saved: ExpenseResponse = { ...input, id: id ?? `demo-e-${Date.now()}`, currency: 'INR' };
      demoState.expenses = [saved, ...demoState.expenses.filter((x) => x.id !== id)];
      return saved;
    }
  },

  saveExpenses: (expenses: ExpenseInput[]) => send<unknown>('POST', '/expenses/batch', { expenses }),

  async deleteExpense(id: string): Promise<void> {
    try {
      await request<void>(`/expenses/${id}`, { method: 'DELETE' });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.expenses = demoState.expenses.filter((x) => x.id !== id);
    }
  },

  /** null removes the budget. */
  async setBudget(amount: number | null): Promise<void> {
    try {
      await request<void>('/expenses/budget', { method: 'PUT', body: JSON.stringify({ amount }) });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.budget = amount;
    }
  },

  async getNotifications(): Promise<NotificationDto[]> {
    try {
      return await request<NotificationDto[]>('/notifications');
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      return demoState.notifications;
    }
  },

  async markNotificationsRead(): Promise<void> {
    try {
      await request<void>('/notifications/read-all', { method: 'POST' });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.notifications = demoState.notifications.map((n) => ({ ...n, read: true }));
    }
  },

  async aiChat(message: string, conversationId?: string): Promise<AiChatResponse> {
    try {
      return await request<AiChatResponse>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ conversationId, message }),
      });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const pid = `prop-${Date.now()}`;
      const isBill = /rent|bill|electricity|wifi|recharge/i.test(message);
      const proposal: ProposalDto = isBill
        ? {
            id: pid,
            actionType: 'CREATE_BILL',
            summaryText: 'Bill: House Rent • ₹18,500 (MONTHLY, due 5th)',
            status: 'PENDING_APPROVAL',
            payload: { name: 'House Rent', category: 'RENT', amount: 18500, dueDate: todayStr, recurrenceFrequency: 'MONTHLY' },
          }
        : {
            id: pid,
            actionType: 'CREATE_TASK',
            summaryText: `Task: ${message.slice(0, 48)} • HIGH`,
            status: 'PENDING_APPROVAL',
            payload: { title: message, priority: 'HIGH', categoryName: 'Education' },
          };
      demoState.proposals[pid] = proposal;
      return {
        conversationId: conversationId || 'demo-conv-1',
        assistantReply: 'I drafted this structured action preview. Review and tap Approve & Save:',
        needsClarification: false,
        quickReplies: [],
        proposals: [proposal],
        remainingDailyPrompts: 19,
      };
    }
  },

  async confirmProposal(id: string): Promise<ProposalDto> {
    try {
      return await request<ProposalDto>(`/ai/proposals/${id}/confirm`, { method: 'POST' });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const p = demoState.proposals[id];
      if (p.actionType === 'CREATE_BILL') {
        await api.createBill({
          name: String(p.payload.name || 'Bill'),
          category: String(p.payload.category || 'RENT'),
          amount: Number(p.payload.amount || 1000),
          dueDate: String(p.payload.dueDate || todayStr),
          recurrenceFrequency: String(p.payload.recurrenceFrequency || 'MONTHLY'),
        });
      } else {
        await api.createTask({
          title: String(p.payload.title || 'AI Task'),
          priority: String(p.payload.priority || 'MEDIUM'),
          categoryName: String(p.payload.categoryName || 'Personal'),
        });
      }
      p.status = 'CONFIRMED';
      return p;
    }
  },

  async getProfile(): Promise<ProfileResponse> {
    try {
      return await request<ProfileResponse>('/me');
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      const u = useAppStore.getState().user!;
      return { ...u, preferences: demoState.prefs };
    }
  },

  async updateName(fullName: string): Promise<void> {
    const { accessToken, refreshToken, user, offlineDemoMode, setSession } = useAppStore.getState();
    if (!offlineDemoMode) await request('/me', { method: 'PATCH', body: JSON.stringify({ fullName }) });
    await setSession(accessToken!, refreshToken!, { ...user!, fullName }, offlineDemoMode);
  },

  // Everything below has no offline demo: the screens show request()'s "needs the server" message instead.

  createCategory: (name: string) => send<CategoryDto>('POST', '/tasks/categories', { name }),

  getFocusSessions: () => request<FocusSession[]>('/focus'),
  addFocusSession: (title: string, minutes: number) => send<FocusSession>('POST', '/focus', { title, minutes }),

  getHabits: () => request<Habit[]>('/habits'),
  createHabit: (name: string) => send<Habit[]>('POST', '/habits', { name }),
  checkHabit: (id: string, day: string, done: boolean) => send<Habit[]>('PUT', `/habits/${id}/check`, { day, done }),
  deleteHabit: (id: string) => send<void>('DELETE', `/habits/${id}`),

  getDayNote: () => request<DayNote>('/day'),
  saveDayNote: (note: DayNote) => send<DayNote>('PUT', '/day', note),

  getWeekReport: (weeksAgo: number) => request<WeekReport>(`/reports/week?weeksAgo=${weeksAgo}`),

  getBillFiles: (billId: string) => request<BillFile[]>(`/bills/${billId}/files`),
  getBillFile: (billId: string, id: string) => request<BillFileData>(`/bills/${billId}/files/${id}`),
  addBillFile: (billId: string, file: BillFileData) => send<BillFile[]>('POST', `/bills/${billId}/files`, file),
  deleteBillFile: (billId: string, id: string) => send<void>('DELETE', `/bills/${billId}/files/${id}`),

  getGroups: () => request<Group[]>('/groups'),
  getGroup: (id: string) => request<Group>(`/groups/${id}`),
  saveGroup: (input: GroupInput, id?: string) => send<Group>(id ? 'PUT' : 'POST', id ? `/groups/${id}` : '/groups', input),
  deleteGroup: (id: string) => send<void>('DELETE', `/groups/${id}`),
  saveMember: (groupId: string, input: { name: string; upiId?: string }, id?: string) =>
    send<Group>(id ? 'PUT' : 'POST', `/groups/${groupId}/members${id ? `/${id}` : ''}`, input),
  removeMember: (groupId: string, id: string) => send<Group>('DELETE', `/groups/${groupId}/members/${id}`),
  inviteMember: (groupId: string, id: string) => send<{ code: string }>('POST', `/groups/${groupId}/members/${id}/invite`),
  joinGroup: (code: string) => send<Group>('POST', '/groups/join', { code }),
  addGroupExpense: (groupId: string, input: Omit<GroupExpense, 'id'>) => send<Group>('POST', `/groups/${groupId}/expenses`, input),
  deleteGroupExpense: (groupId: string, id: string) => send<Group>('DELETE', `/groups/${groupId}/expenses/${id}`),
  addTripItem: (groupId: string, input: Pick<TripItem, 'kind' | 'title' | 'plannedOn'>) =>
    send<Group>('POST', `/groups/${groupId}/items`, input),
  setTripItemDone: (groupId: string, id: string, done: boolean) => send<Group>('PATCH', `/groups/${groupId}/items/${id}`, { done }),
  deleteTripItem: (groupId: string, id: string) => send<Group>('DELETE', `/groups/${groupId}/items/${id}`),

  async updatePreferences(prefs: PreferencesDto): Promise<PreferencesDto> {
    try {
      return await request<PreferencesDto>('/me/preferences', { method: 'PUT', body: JSON.stringify(prefs) });
    } catch (e) {
      if (!useAppStore.getState().offlineDemoMode) throw e;
      demoState.prefs = prefs;
      return prefs;
    }
  },
};
