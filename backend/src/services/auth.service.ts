import { CustomerType, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { hashPassword, verifyPassword } from "../lib/password";
import {
  createRefreshTokenValue,
  hashToken,
  refreshExpiryDate,
  signAccessToken,
} from "../lib/jwt";
import { AppError } from "../utils/AppError";

interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

function publicUser(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  phone: string | null;
  customerId: string | null;
}) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    phone: user.phone,
    customerId: user.customerId,
  };
}

async function issueSession(
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: Role;
    phone: string | null;
    customerId: string | null;
  },
  meta: SessionMeta,
) {
  const refreshToken = createRefreshTokenValue();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiryDate(),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    },
  });

  return {
    user: publicUser(user),
    accessToken: signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      customerId: user.customerId,
    }),
    refreshToken,
  };
}

export async function login(email: string, password: string, meta: SessionMeta) {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive) {
    throw new AppError(401, "Invalid email or password");
  }
  const matches = await verifyPassword(password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, "Invalid email or password");
  }
  return issueSession(user, meta);
}

export async function registerCustomer(
  input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    companyName: string;
  },
  meta: SessionMeta,
) {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, "An account with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        companyName: input.companyName.trim(),
        type: CustomerType.CUSTOMER,
        email,
        phone: input.phone,
        contacts: {
          create: {
            name: `${input.firstName} ${input.lastName}`.trim(),
            email,
            phone: input.phone,
            isPrimary: true,
          },
        },
      },
    });

    return tx.user.create({
      data: {
        email,
        passwordHash,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        phone: input.phone,
        role: Role.CUSTOMER_DEALER,
        customerId: customer.id,
      },
    });
  });

  return issueSession(user, meta);
}

export async function refreshSession(refreshToken: string, meta: SessionMeta) {
  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!stored || stored.revokedAt || stored.expiresAt.getTime() <= Date.now()) {
    throw new AppError(401, "Invalid or expired refresh token");
  }
  if (!stored.user.isActive) {
    throw new AppError(401, "Account is inactive");
  }

  const nextRefresh = createRefreshTokenValue();
  const replacement = await prisma.refreshToken.create({
    data: {
      userId: stored.userId,
      tokenHash: hashToken(nextRefresh),
      expiresAt: refreshExpiryDate(),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    },
  });

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date(), replacedByTokenId: replacement.id },
  });

  return {
    user: publicUser(stored.user),
    accessToken: signAccessToken({
      sub: stored.user.id,
      email: stored.user.email,
      role: stored.user.role,
      customerId: stored.user.customerId,
    }),
    refreshToken: nextRefresh,
  };
}

export async function logout(refreshToken: string): Promise<void> {
  const tokenHash = hashToken(refreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      customer: { select: { id: true, companyName: true, type: true } },
    },
  });
  if (!user) {
    throw new AppError(404, "User not found");
  }

  const permissions = await prisma.rolePermission.findMany({
    where: { role: user.role },
    include: { permission: true },
  });

  return {
    ...publicUser(user),
    customer: user.customer,
    permissions: user.role === Role.SUPER_ADMIN ? ["*"] : permissions.map((item) => item.permission.code),
  };
}
