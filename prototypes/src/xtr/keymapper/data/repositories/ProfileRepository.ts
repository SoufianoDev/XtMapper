import type { AppProfile } from "../models/AppProfile";

export function renameProfile(profiles: AppProfile[], profileId: string, nextName: string): AppProfile[] {
  const normalized = nextName.trim();
  if (!normalized) throw new Error("A profile name is required.");
  const duplicate = profiles.some(profile =>
    profile.id !== profileId && profile.profileName.toLowerCase() === normalized.toLowerCase()
  );
  if (duplicate) throw new Error("A profile with that name already exists.");
  return profiles.map(profile => profile.id === profileId
    ? { ...profile, profileName: normalized }
    : profile
  );
}

export function assignProfileToApp(profiles: AppProfile[], profileId: string, packageName: string): AppProfile[] {
  return profiles.map(profile => profile.id === profileId
    ? {
        ...profile,
        packageName,
        lines: [
          `APPLICATION ${packageName}`,
          ...profile.lines.filter(line => !line.startsWith("APPLICATION "))
        ]
      }
    : profile
  );
}

export function setProfileEnabled(profile: AppProfile, enabled: boolean): AppProfile {
  const lines = profile.lines.filter(line => line !== "ENABLED");
  if (enabled) lines.push("ENABLED");
  return { ...profile, enabled, lines };
}
