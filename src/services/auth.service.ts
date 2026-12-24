import { config } from '@/constants/config';
import { delay } from '@/services/mocks/delay';
import { MOCK_USERS } from '@/services/mocks/users';
import { supabase } from '@/services/supabase';
import type { AuthSession, DriverStatus, Role, User } from '@/types';

/** Affichage local : +212612345678 -> 0612345678 */
const normalize = (phone: string) => phone.replace(/\s/g, '').replace(/^\+212/, '0');

/** Format international attendu par Supabase : 0612345678 / 212612345678 -> +212612345678 */
export const toE164 = (phone: string) => {
  const p = phone.replace(/[\s.-]/g, '');
  if (p.startsWith('+')) return p;
  if (p.startsWith('00')) return `+${p.slice(2)}`;
  if (p.startsWith('212')) return `+${p}`;
  if (p.startsWith('0')) return `+212${p.slice(1)}`;
  return `+212${p}`;
};

/** Mot de passe des comptes de démonstration (supabase/seed.sql). */
const DEV_PASSWORD = 'drivego123';
const DEV_PHONES: Record<string, string> = {
  u_passenger_1: '0600000000',
  u_driver_1: '0611111111',
  u_driver_2: '0622222222',
};

/** Erreurs métier comprises par les écrans (clés i18n auth.errors.*). */
export class AuthError extends Error {
  constructor(public code: 'invalidOtp' | 'wrongPassword' | 'phoneTaken' | 'invalidCredentials' | 'generic') {
    super(code);
    this.name = 'AuthError';
  }
}

/** Construit l'utilisateur de l'app à partir de la session Supabase courante. */
async function currentSession(): Promise<AuthSession> {
  const { data: sessionData } = await supabase.auth.getSession();
  const session = sessionData.session;
  if (!session) throw new AuthError('generic');

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, name, email, avatar_url, role')
    .eq('id', session.user.id)
    .single();
  if (error || !profile) throw new AuthError('generic');

  const user: User = {
    id: profile.id,
    name: profile.name,
    phone: normalize(session.user.phone ? `+${session.user.phone}` : ''),
    email: profile.email ?? undefined,
    avatarUrl: profile.avatar_url ?? undefined,
    role: profile.role as Role,
  };

  if (user.role === 'driver') {
    // Colonnes explicites : la position du chauffeur n'est pas lisible par le client.
    const { data: driver } = await supabase
      .from('driver_profiles')
      .select('status, vehicle_brand, vehicle_model, vehicle_plate, vehicle_color, vehicle_year')
      .eq('id', user.id)
      .maybeSingle();
    user.driverStatus = (driver?.status ?? 'pending') as DriverStatus;
    if (driver?.vehicle_brand) {
      user.vehicle = {
        brand: driver.vehicle_brand,
        model: driver.vehicle_model ?? '',
        plate: driver.vehicle_plate ?? '',
        color: driver.vehicle_color ?? '',
        year: driver.vehicle_year ?? 0,
      };
    }
  }

  return { user, token: session.access_token };
}

export const authService = {
  async login(phone: string, password: string): Promise<AuthSession> {
    if (!config.useMocks) {
      const { error } = await supabase.auth.signInWithPassword({ phone: toE164(phone), password });
      // 400 = identifiants refusés ; sinon (serveur injoignable, réseau…) : message d'erreur générique
      if (error) throw new AuthError(error.status === 400 ? 'invalidCredentials' : 'generic');
      return currentSession();
    }
    await delay();
    const user = MOCK_USERS.find((u) => u.phone === normalize(phone)) ?? MOCK_USERS[0];
    return { user, token: `mock-token-${user.id}` };
  },

  /** Connexion rapide (développement) : comptes de démonstration. */
  async loginAs(userId: string): Promise<AuthSession> {
    if (!config.useMocks) return authService.login(DEV_PHONES[userId] ?? DEV_PHONES.u_passenger_1, DEV_PASSWORD);
    await delay(200);
    const user = MOCK_USERS.find((u) => u.id === userId) ?? MOCK_USERS[0];
    return { user, token: `mock-token-${user.id}` };
  },

  /**
   * Étape 1 de l'inscription : crée le compte (non confirmé) et envoie le code par SMS.
   * Le compte n'est utilisable qu'après verifyOtp().
   */
  async startRegistration(input: { name: string; phone: string; password: string }): Promise<void> {
    if (config.useMocks) return delay(300);
    const { data, error } = await supabase.auth.signUp({
      phone: toE164(input.phone),
      password: input.password,
      options: { data: { name: input.name }, channel: 'sms' },
    });
    if (error) throw new AuthError(error.code === 'phone_exists' || error.code === 'user_already_exists' ? 'phoneTaken' : 'generic');
    // Numéro déjà confirmé : Supabase renvoie un utilisateur sans identité au lieu d'une erreur.
    if (data.user && data.user.identities?.length === 0) throw new AuthError('phoneTaken');
  },

  /** Renvoie le code d'inscription. */
  async resendRegistrationCode(phone: string): Promise<void> {
    if (config.useMocks) return delay(300);
    const { error } = await supabase.auth.resend({ type: 'sms', phone: toE164(phone) });
    if (error) throw new AuthError('generic');
  },

  /** Étape 2 : vérifie le code reçu. Ouvre la session Supabase si le code est bon. */
  async verifyOtp(phone: string, code: string): Promise<boolean> {
    if (!config.useMocks) {
      const { error } = await supabase.auth.verifyOtp({ phone: toE164(phone), token: code, type: 'sms' });
      return !error;
    }
    await delay(400);
    return code === '123456';
  },

  /** Étape 3 : choix du rôle (la session est déjà ouverte par verifyOtp). */
  async register(input: { name: string; phone: string; password: string; role: Role }): Promise<AuthSession> {
    if (!config.useMocks) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new AuthError('generic');
      const { error } = await supabase.from('profiles').update({ role: input.role, name: input.name }).eq('id', data.user.id);
      if (error) throw new AuthError('generic');
      return currentSession();
    }
    await delay();
    const user: User = {
      id: `u_${Date.now()}`,
      name: input.name,
      phone: normalize(input.phone),
      role: input.role,
      driverStatus: input.role === 'driver' ? 'pending' : undefined,
    };
    return { user, token: `mock-token-${user.id}` };
  },

  /** Envoie un code de connexion au numéro (sans créer de compte). */
  async requestPasswordReset(phone: string): Promise<void> {
    if (!config.useMocks) {
      // Pas d'erreur affichée si le numéro est inconnu : on ne révèle pas quels numéros ont un compte.
      await supabase.auth.signInWithOtp({ phone: toE164(phone), options: { shouldCreateUser: false, channel: 'sms' } });
      return;
    }
    await delay(600);
  },

  async resetPassword(input: { phone: string; code: string; password: string }): Promise<void> {
    if (!config.useMocks) {
      const { error } = await supabase.auth.verifyOtp({ phone: toE164(input.phone), token: input.code, type: 'sms' });
      if (error) throw new AuthError('invalidOtp');
      const { error: updateError } = await supabase.auth.updateUser({ password: input.password });
      // L'écran renvoie ensuite vers la connexion : on referme la session ouverte par le code.
      await supabase.auth.signOut();
      if (updateError) throw new AuthError('generic');
      return;
    }
    await delay(600);
    if (input.code !== '123456') throw new AuthError('invalidOtp');
  },

  async changePassword(input: { current: string; next: string }): Promise<void> {
    if (!config.useMocks) {
      const { data } = await supabase.auth.getUser();
      if (!data.user?.phone) throw new AuthError('generic');
      // Vérifie l'ancien mot de passe avant de le remplacer.
      const { error } = await supabase.auth.signInWithPassword({ phone: `+${data.user.phone}`, password: input.current });
      if (error) throw new AuthError('wrongPassword');
      const { error: updateError } = await supabase.auth.updateUser({ password: input.next });
      if (updateError) throw new AuthError('generic');
      return;
    }
    await delay(600);
    if (input.current.length < 6) throw new AuthError('wrongPassword');
  },

  async deleteAccount(): Promise<void> {
    if (!config.useMocks) {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw new AuthError('generic');
      await supabase.auth.signOut({ scope: 'local' });
      return;
    }
    await delay();
  },

  /** Ferme la session côté Supabase (sans effet en mode démo). */
  async signOut(): Promise<void> {
    if (!config.useMocks) await supabase.auth.signOut({ scope: 'local' });
  },

  /** true si une session Supabase valide existe (au démarrage de l'app). */
  async hasSession(): Promise<boolean> {
    if (config.useMocks) return true;
    const { data } = await supabase.auth.getSession();
    return !!data.session;
  },
};
