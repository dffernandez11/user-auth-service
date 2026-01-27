import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';

export interface UserInterface {
  id: string;
  fullName: string;
  email: string;
  username: string;
  phone: string;
  role: UserRole;
  contractStartDate: Date;
  contractEndDate: Date;
  status: UserStatus;
  createdAt: Date;
  mustChangePassword: boolean;
}
