import "server-only";

import { UserDocument } from "./models/user.model";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  navyCode: string;
  merchantCode: string;
};

export function toSessionUser(user: UserDocument): SessionUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    navyCode: user.navyCode ?? "",
    merchantCode: user.merchantCode,
  };
}
