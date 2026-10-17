"use client";

import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthUser } from "@/lib/store/auth-slice";
import { SettingsPanel } from "@/features/dashboard/components/SettingsPanel";
import { useDashboardPrefs } from "@/features/dashboard/components/DashboardShell";

export default function SettingsPage() {
  const user = useAppSelector(selectAuthUser);
  const { notificationsEnabled, avatarData, updateNotifications, updateAvatar } = useDashboardPrefs();

  return (
    <SettingsPanel
      key={user ? `${user.id}:${user.role}` : "loading"}
      user={user}
      avatarData={avatarData}
      onAvatarChange={updateAvatar}
      notificationsEnabled={notificationsEnabled}
      onNotificationsChange={updateNotifications}
    />
  );
}
