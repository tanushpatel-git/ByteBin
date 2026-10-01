import "server-only";

import connectDb from "@/server/db/connect";
import { User, UserDocument } from "@/server/db/models/user.model";

export async function findUserByEmail(email: string): Promise<UserDocument | null> {
  await connectDb();
  return (await User.findOne({ email })) as UserDocument | null;
}
