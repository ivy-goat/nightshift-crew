// Sample TypeScript file 1: unformatted & missing docstrings
export interface UserProfile {
  id: string;
  name: string;
  email: string;
}

export function getUserRole(u: UserProfile): string {
  if (u.email.includes("admin")) {
    return "ADMIN";
  }
  return "USER";
}

export class DataStore {
  private items: Map<string, any> = new Map();

  public save(key: string, value: unknown): void {
    this.items.set(key, value);
  }

  public get(key: string): unknown {
    return this.items.get(key);
  }
}
