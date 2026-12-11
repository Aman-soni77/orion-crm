import { Role } from "@prisma/client";

declare global {
  namespace Express {
    interface AuthUser {
      id: string;
      email: string;
      role: Role;
      customerId: string | null;
    }

    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
