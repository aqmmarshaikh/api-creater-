import { UserRepository } from "@/repositories/user.repository";
import { UserProfile } from "@/types/user";

export class UserService {
  static async getProfile(uid: string): Promise<UserProfile | null> {
    return UserRepository.getById(uid);
  }

  static async ensureProfile(params: {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string | null;
  }): Promise<UserProfile> {
    return UserRepository.ensureProfile(params);
  }

  static async updateDisplayName(uid: string, displayName: string): Promise<void> {
    const trimmed = displayName.trim();
    if (!trimmed || trimmed.length < 2) {
      throw new Error("Display name must be at least 2 characters.");
    }
    await UserRepository.updateProfile(uid, { displayName: trimmed });
  }
}
