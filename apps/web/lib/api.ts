export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export type OrderStatus =
  | 'PENDING'
  | 'WA_SENT'
  | 'REMINDED'
  | 'CALLING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'ADDRESS_CHANGE'
  | 'NO_ANSWER';

export interface OrderEvent {
  id: string;
  channel: 'WHATSAPP' | 'VOICE';
  direction: 'OUT' | 'IN';
  content: string;
  status: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  newAddress: string | null;
  product: string;
  amount: number;
  status: OrderStatus;
  createdAt: string;
  events: OrderEvent[];
}

export interface Stats {
  total: number;
  confirmed: number;
  cancelled: number;
  addressChange: number;
  noAnswer: number;
  pending: number;
  confirmationRate: number;
  savedDt: number;
}

export interface NewOrder {
  customerName: string;
  phone: string;
  address: string;
  product: string;
  amount: number;
  sendNow: boolean;
}

const TOKEN_KEY = 'akked-session';
let onSessionEnd: () => void = () => {};

export const session = {
  active: () => Boolean(localStorage.getItem(TOKEN_KEY)),
  end: () => localStorage.removeItem(TOKEN_KEY),
  /** Appelé quand l'API refuse le jeton (expiré ou mot de passe changé). */
  onEnd: (callback: () => void) => {
    onSessionEnd = callback;
  },
};

const authHeader = (): Record<string, string> => {
  const token = localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
};

function checkSession(res: Response) {
  if (res.status !== 401) return;
  session.end();
  onSessionEnd();
}

async function login(password: string): Promise<void> {
  const { token } = await request<{ token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ password }) });
  localStorage.setItem(TOKEN_KEY, token);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...authHeader(), ...(init?.headers ?? {}) },
    cache: 'no-store',
  });
  if (path !== '/auth/login') checkSession(res);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    throw new Error(message ?? `Erreur HTTP ${res.status}`);
  }
  return data as T;
}

export type Intent = 'confirm' | 'cancel' | 'change_address' | 'unclear';

export interface Trial {
  text: string;
  detected: Intent;
  expected: Intent;
}

export interface TrialSummary {
  total: number;
  correct: number;
  wrongActions: number;
  errors: (Trial & { id: string })[];
}

export interface SimulationResult {
  text: string;
  intent: Intent;
  confidence: number;
  status: OrderStatus;
}

async function uploadVoice(id: string, audio: Blob): Promise<SimulationResult> {
  const form = new FormData();
  form.append('file', audio, 'reponse.webm');
  const res = await fetch(`${API_URL}/orders/${id}/simulate/voice`, { method: 'POST', headers: authHeader(), body: form });
  checkSession(res);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message ?? `Erreur HTTP ${res.status}`);
  return data as SimulationResult;
}

export const api = {
  login,
  simulateText: (id: string, text: string) =>
    request<SimulationResult>(`/orders/${id}/simulate/text`, { method: 'POST', body: JSON.stringify({ text }) }),
  simulateVoice: uploadVoice,
  addTrial: (trial: Trial) => request<TrialSummary>('/trials', { method: 'POST', body: JSON.stringify(trial) }),
  orders: () => request<Order[]>('/orders'),
  stats: () => request<Stats>('/orders/stats'),
  create: (order: NewOrder) =>
    request<{ id: string; warning?: string }>('/orders', { method: 'POST', body: JSON.stringify(order) }),
  importCsv: (csv: string) =>
    request<{ created: number; errors: string[] }>('/orders/import', { method: 'POST', body: JSON.stringify({ csv }) }),
  start: (id: string) => request<{ ok: true }>(`/orders/${id}/start`, { method: 'POST' }),
  remove: (id: string) => request<unknown>(`/orders/${id}`, { method: 'DELETE' }),
  call: (id: string) => request<{ ok: true }>(`/orders/${id}/call`, { method: 'POST' }),
};
