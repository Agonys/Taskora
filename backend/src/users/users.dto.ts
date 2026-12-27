export interface UserDto {
  id: number;
  name: string;
}

export interface LoginDto {
  name: string;
  password: string;
}

/** Whether the first visit still has to set the password, and the name it will belong to. */
export interface SetupStateDto {
  needed: boolean;
  userName: string;
}

export interface SetupDto {
  password: string;
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}
