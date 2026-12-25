import { z } from 'zod';
import type { ChangePasswordDto, LoginDto, UserDto } from '../users/users.dto.js';

export const loginSchema = z
  .strictObject({ name: z.string(), password: z.string() })
  .meta({ id: 'Login' }) satisfies z.ZodType<LoginDto>;

export const changePasswordSchema = z
  .strictObject({ currentPassword: z.string(), newPassword: z.string() })
  .meta({ id: 'ChangePassword' }) satisfies z.ZodType<ChangePasswordDto>;

export const userSchema = z
  .strictObject({ id: z.int(), name: z.string() })
  .meta({ id: 'User' }) satisfies z.ZodType<UserDto>;
