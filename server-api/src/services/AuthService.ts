import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  DEFAULT_SENSORY_PROFILE,
  type ChildCard,
  type CreateUserInput,
  type LoginResponse,
  type PasscodeIcon,
  type PluginRecord,
  type RegisterPluginInput,
  type Role,
  type UpdateUserInput,
  type UserRecord,
} from '@ppdk/shared-contracts';
import type { DataRepository, NewUser, User } from '../models/DataRepository';
import { ServiceError } from './errors';

export interface TokenClaims {
  sub: string;
  role: Role;
}

/** Staff sign in every day. A child's tablet may be offline for days with results still to send. */
const TOKEN_LIFETIME: Record<Role, jwt.SignOptions['expiresIn']> = { student: '14d', teacher: '10h', admin: '10h' };

const passcodeText = (icons: readonly PasscodeIcon[]) => icons.join('-');

export class AuthService {
  /** Compared against when the account does not exist, so both cases take the same time. */
  private readonly dummyHash: string;

  constructor(
    private readonly repository: DataRepository,
    private readonly jwtSecret: string,
    private readonly bcryptRounds = 10,
  ) {
    if (jwtSecret.length < 32) throw new Error('JWT_SECRET must have at least 32 characters');
    this.dummyHash = bcrypt.hashSync(randomUUID(), bcryptRounds);
  }

  /* ---------- login ---------- */

  async listChildren(): Promise<ChildCard[]> {
    const students = await this.repository.listUsers({ role: 'student', active: true });
    return students.map((student) => ({ id: student.id, displayName: student.displayName, avatar: student.avatar! }));
  }

  async pictureLogin(studentId: string, icons: readonly PasscodeIcon[]): Promise<LoginResponse> {
    const user = await this.repository.findUser(studentId);
    return this.login(user?.role === 'student' ? user : undefined, passcodeText(icons), 'Those pictures did not match');
  }

  async staffLogin(email: string, password: string): Promise<LoginResponse> {
    const user = await this.repository.findUserByEmail(email.trim().toLowerCase());
    return this.login(user?.role === 'student' ? undefined : user, password, 'Email or password is incorrect');
  }

  private async login(user: User | undefined, secret: string, failure: string): Promise<LoginResponse> {
    const matches = await bcrypt.compare(secret, user?.secretHash ?? this.dummyHash);
    if (!user || !matches || !user.active) throw new ServiceError(401, failure);
    return {
      token: this.issueToken(user.id, user.role),
      user: { id: user.id, role: user.role, displayName: user.displayName, avatar: user.avatar },
    };
  }

  issueToken(userId: string, role: Role): string {
    return jwt.sign({ role }, this.jwtSecret, {
      subject: userId,
      algorithm: 'HS256',
      expiresIn: TOKEN_LIFETIME[role],
    });
  }

  /** Checks the signature, then that the account is still active with the same role. */
  async verifyToken(token: string): Promise<TokenClaims> {
    let claims: jwt.JwtPayload;
    try {
      claims = jwt.verify(token, this.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    } catch {
      throw new ServiceError(401, 'Please log in again');
    }
    const user = claims.sub ? await this.repository.findUser(claims.sub) : undefined;
    if (!user?.active || user.role !== claims.role) throw new ServiceError(401, 'Please log in again');
    return { sub: user.id, role: user.role };
  }

  /* ---------- UC11: user accounts and roles ---------- */

  async listUsers(): Promise<UserRecord[]> {
    return (await this.repository.listUsers()).map(toUserRecord);
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const base = { id: randomUUID(), role: input.role, displayName: input.displayName };
    let user: NewUser;
    if (input.role === 'student') {
      if (input.teacherId) await this.requireTeacher(input.teacherId);
      user = { ...base, avatar: input.avatar, teacherId: input.teacherId, secretHash: await this.hash(passcodeText(input.passcode)) };
    } else {
      const email = input.email.trim().toLowerCase();
      if (await this.repository.findUserByEmail(email)) throw new ServiceError(409, 'That email already has an account');
      user = { ...base, email, secretHash: await this.hash(input.password) };
    }
    const created = await this.repository.insertUser(user);
    if (created.role === 'student') await this.repository.saveSensoryProfile(created.id, DEFAULT_SENSORY_PROFILE);
    return toUserRecord(created);
  }

  async updateUser(id: string, input: UpdateUserInput, actingAdminId: string): Promise<UserRecord> {
    const user = await this.repository.findUser(id);
    if (!user) throw new ServiceError(404, 'That account does not exist');
    const isStudent = user.role === 'student';
    if (isStudent && (input.role || input.password)) throw new ServiceError(400, 'A child account has no staff role or password');
    if (!isStudent && (input.passcode || input.avatar || input.teacherId !== undefined)) {
      throw new ServiceError(400, 'Only a child account has a passcode, picture and teacher');
    }
    if (id === actingAdminId && (input.active === false || (input.role && input.role !== 'admin'))) {
      throw new ServiceError(409, 'You cannot remove your own admin access');
    }
    if (input.teacherId) await this.requireTeacher(input.teacherId);

    const { password, passcode, ...changes } = input;
    const secret = password ?? (passcode && passcodeText(passcode));
    const updated = await this.repository.updateUser(id, {
      ...changes,
      ...(secret ? { secretHash: await this.hash(secret) } : {}),
    });
    return toUserRecord(updated!);
  }

  /* ---------- UC12: activity plug-ins ---------- */

  listPlugins(): Promise<PluginRecord[]> {
    return this.repository.listPlugins();
  }

  registerPlugin(manifest: RegisterPluginInput): Promise<void> {
    return this.repository.savePlugin(manifest);
  }

  async enablePlugin(id: string, enabled: boolean): Promise<void> {
    if (!(await this.repository.setPluginEnabled(id, enabled))) throw new ServiceError(404, 'That activity is not registered');
  }

  private hash(secret: string): Promise<string> {
    return bcrypt.hash(secret, this.bcryptRounds);
  }

  private async requireTeacher(id: string): Promise<void> {
    if ((await this.repository.findUser(id))?.role !== 'teacher') throw new ServiceError(400, 'Choose a teacher for this child');
  }
}

function toUserRecord(user: User): UserRecord {
  const { id, role, displayName, email, avatar, teacherId, active } = user;
  return { id, role, displayName, email, avatar, teacherId, active };
}
