import { AuthRole } from "./validation";

export type RoleOption = {
  value: AuthRole;
  label: string;
  hint: string;
};

export const ROLE_OPTIONS: RoleOption[] = [
  { value: "student", label: "Tech Student", hint: "Learning and building first projects" },
  { value: "developer", label: "Tech Developer", hint: "Shipping production code every day" },
];
