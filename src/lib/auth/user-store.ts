import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { getLocalStorageRoot } from "@/lib/config/env";
import type { PublicUser, UserRecord } from "./types";

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
  };
}

export class LocalUserStore {
  constructor(private readonly rootDir: string = getLocalStorageRoot()) {}

  private getUsersFile(): string {
    return path.resolve(this.rootDir, "users", "users.json");
  }

  private async readAll(): Promise<UserRecord[]> {
    const file = this.getUsersFile();
    try {
      const raw = await fs.readFile(file, "utf-8");
      return JSON.parse(raw) as UserRecord[];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return [];
      }
      throw err;
    }
  }

  private async writeAll(users: UserRecord[]): Promise<void> {
    const file = this.getUsersFile();
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(users, null, 2), "utf-8");
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const users = await this.readAll();
    return users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const users = await this.readAll();
    return users.find((u) => u.id === id) ?? null;
  }

  async createUser(params: {
    email: string;
    name: string;
    password: string;
  }): Promise<PublicUser> {
    const normalizedEmail = params.email.trim().toLowerCase();
    const users = await this.readAll();
    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error("An account with this email already exists.");
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(params.password, salt);

    const record: UserRecord = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      name: params.name.trim(),
      passwordHash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };

    users.push(record);
    await this.writeAll(users);
    return toPublicUser(record);
  }

  async verifyCredentials(
    email: string,
    password: string
  ): Promise<PublicUser | null> {
    const user = await this.findByEmail(email);
    if (!user) return null;

    const candidate = Buffer.from(
      hashPassword(password, user.passwordSalt),
      "hex"
    );
    const stored = Buffer.from(user.passwordHash, "hex");
    if (
      candidate.length !== stored.length ||
      !crypto.timingSafeEqual(candidate, stored)
    ) {
      return null;
    }

    return toPublicUser(user);
  }
}
