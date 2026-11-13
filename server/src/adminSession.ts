import { isAdminRole } from "./adminValidation.js";

export function adminSessionResponse(role: unknown) {
  return {
    status: 200 as const,
    body: { isAdmin: isAdminRole(role) },
  };
}
