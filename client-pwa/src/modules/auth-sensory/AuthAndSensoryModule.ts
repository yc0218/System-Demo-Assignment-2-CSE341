import type { ChildCard, LoginResponse, PasscodeIcon, SensoryProfile, SessionUser, StudentHome } from '@ppdk/shared-contracts';
import { api, ApiRequestError } from '../../shared-ui/api';
import type { DeviceStore } from '../offline-sync/deviceStore';
import { addToRewards } from '../reward-system/RewardSystemModule';

export interface StaffSession {
  token: string;
  user: SessionUser;
}

const STAFF_KEY = 'ppdk-staff';
const CHILDREN_KEY = 'ppdk-children';

export class AuthAndSensoryModule {
  constructor(private readonly store: DeviceStore) {}

  /** The last list is remembered, so the login screen is not empty when the Wi-Fi is down. */
  async listChildren(): Promise<{ children: ChildCard[]; online: boolean }> {
    try {
      const children = await api<ChildCard[]>('GET', '/auth/children');
      localStorage.setItem(CHILDREN_KEY, JSON.stringify(children));
      return { children, online: true };
    } catch {
      return { children: JSON.parse(localStorage.getItem(CHILDREN_KEY) ?? '[]') as ChildCard[], online: false };
    }
  }

  async pictureLogin(studentId: string, icons: PasscodeIcon[]): Promise<SessionUser> {
    const { token, user } = await api<LoginResponse>('POST', '/auth/picture-login', { body: { studentId, icons } });
    await this.store.saveToken(user.id, token);
    await this.store.setCurrentChild(user);
    return user;
  }

  /** The copy on this device. Shown at once, with or without a network. */
  cachedHome(studentId: string): Promise<StudentHome | undefined> {
    return this.store.getHome(studentId);
  }

  /** The latest settings and schedule from the server, or undefined when it cannot be reached. */
  async refreshHome(studentId: string): Promise<StudentHome | undefined> {
    const token = await this.store.getToken(studentId);
    if (!token) return undefined;
    try {
      const home = await api<StudentHome>('GET', '/student/home', { token });
      // Count results the server has not received yet, so a star never disappears.
      const pending = (await this.store.pendingLogs()).filter((log) => log.studentId === studentId);
      const merged = { ...home, rewards: addToRewards(home.rewards, pending) };
      await this.store.saveHome(studentId, merged);
      return merged;
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) await this.store.deleteToken(studentId);
      return undefined;
    }
  }

  currentChild(): Promise<SessionUser | undefined> {
    return this.store.getCurrentChild();
  }

  /** The token stays until this child's results are sent. */
  async childLogout(): Promise<void> {
    await this.store.setCurrentChild(null);
  }

  async staffLogin(email: string, password: string): Promise<StaffSession> {
    const session = await api<StaffSession>('POST', '/auth/staff-login', { body: { email, password } });
    sessionStorage.setItem(STAFF_KEY, JSON.stringify(session));
    return session;
  }

  /** Staff sessions end when the tab is closed, because the PC is shared. */
  currentStaff(): StaffSession | null {
    return JSON.parse(sessionStorage.getItem(STAFF_KEY) ?? 'null') as StaffSession | null;
  }

  staffLogout(): void {
    sessionStorage.removeItem(STAFF_KEY);
  }
}

/** One place sets contrast and motion for the whole page. Plug-ins never see the profile. */
export function applySensoryProfile(profile: SensoryProfile | null): void {
  const root = document.documentElement;
  root.dataset.contrast = profile?.highContrast ? 'high' : 'normal';
  root.dataset.motion = profile?.reducedMotion ? 'reduced' : 'normal';
}
