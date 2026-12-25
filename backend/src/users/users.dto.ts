export interface DefaultUser {
  name: string;
  /** Only needed while there is no user yet. */
  password: string | undefined;
}

export interface UserDto {
  id: number;
  name: string;
}

export interface LoginDto {
  name: string;
  password: string;
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}
