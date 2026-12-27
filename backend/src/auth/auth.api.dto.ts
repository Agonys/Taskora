import { z } from 'zod';
import type {
  ChangePasswordDto,
  LoginDto,
  SetupDto,
  SetupStateDto,
  UserDto,
} from '../users/users.dto.js';

export const loginSchema = z
  .strictObject({ name: z.string(), password: z.string() })
  .meta({ id: 'Login' }) satisfies z.ZodType<LoginDto>;

export const setupSchema = z
  .strictObject({ password: z.string() })
  .meta({ id: 'Setup' }) satisfies z.ZodType<SetupDto>;

export const setupStateSchema = z
  .strictObject({ needed: z.boolean(), userName: z.string() })
  .meta({ id: 'SetupState' }) satisfies z.ZodType<SetupStateDto>;

export const changePasswordSchema = z
  .strictObject({ currentPassword: z.string(), newPassword: z.string() })
  .meta({ id: 'ChangePassword' }) satisfies z.ZodType<ChangePasswordDto>;

export const userSchema = z
  .strictObject({ id: z.int(), name: z.string() })
  .meta({ id: 'User' }) satisfies z.ZodType<UserDto>;
