"use client";

import { useRef, useState } from "react";
import NextImage from "next/image";
import { Bell, Camera, Check, LoaderCircle, ShieldAlert, Trash2, UserRound } from "lucide-react";
import type { AuthRole, SessionUser } from "@/features/auth/types";
import { AUTH_ROLES } from "@/features/auth/lib/validation";
import styles from "./SettingsPanel.module.css";

const roleNames: Record<AuthRole, string> = { guest: "Guest", student: "Student", developer: "Developer" };

async function compressImage(file: File): Promise<string> {
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image."));
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read that image."));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = source;
  await image.decode();

  const side = 256;
  const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not process that image.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function SettingsPanel({
  user,
  avatarData,
  onAvatarChange,
  notificationsEnabled,
  onNotificationsChange,
}: {
  user: SessionUser | null;
  avatarData: string;
  onAvatarChange: (avatar: string) => void;
  notificationsEnabled: boolean;
  onNotificationsChange: (enabled: boolean) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const initialRole = AUTH_ROLES.includes(user?.role as AuthRole) ? user!.role as AuthRole : "guest";
  const [role, setRole] = useState<AuthRole>(() => {
    if (typeof window !== "undefined") {
      const preview = window.localStorage.getItem("bytebin:role-preview");
      if (AUTH_ROLES.includes(preview as AuthRole)) return preview as AuthRole;
    }
    return initialRole;
  });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [message, setMessage] = useState("");

  async function chooseImage(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage("Choose an image file to use as your profile picture.");
      return;
    }
    try {
      onAvatarChange(await compressImage(file));
      setMessage("Profile photo preview updated on this browser.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not process that image.");
    }
  }

  function saveChanges() {
    setSaving(true);
    window.localStorage.setItem("bytebin:role-preview", role);
    window.setTimeout(() => {
      setSaving(false);
      setMessage("Role selection saved as a local preview. It has not changed your account.");
    }, 180);
  }

  function deleteAccount() {
    if (confirmText !== "DELETE") return;
    setConfirmDelete(false);
    setConfirmText("");
    setMessage("Account deletion is shown as a UI preview only. Your account has not been deleted.");
  }

  const currentRole = roleNames[role];

  return (
    <section className={styles.settingsPage}>
      <header className={styles.heading}>
        <p>YOUR ACCOUNT</p>
        <h1>Settings</h1>
        <span>Manage your profile and account preferences.</span>
      </header>

      <section className={styles.card}>
        <div className={styles.cardHeading}><span className={styles.icon}><UserRound size={19} /></span><div><h2>Profile</h2><p>Update how you appear in ByteBin.</p></div></div>
        <div className={styles.profileRow}>
          <div className={styles.avatar}>{avatarData ? <NextImage src={avatarData} alt="Profile preview" width={256} height={256} unoptimized /> : <span>{user?.name?.charAt(0).toUpperCase() || "U"}</span>}</div>
          <div className={styles.profileDetails}><strong>{user?.name || "Your profile"}</strong><span>{user?.email || "Signed-in account"}</span><small>Current role: {currentRole}</small></div>
          <input ref={fileInput} className={styles.fileInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void chooseImage(event.target.files?.[0])} />
          <button className={styles.secondaryButton} type="button" onClick={() => fileInput.current?.click()}><Camera size={15} />Change photo</button>
        </div>
        <label className={styles.field}><span>Your role</span><select value={role} onChange={(event) => setRole(event.target.value as AuthRole)}>{AUTH_ROLES.map((item) => <option key={item} value={item}>{roleNames[item]}</option>)}</select><small>Choose the role that best describes how you use ByteBin.</small></label>
        <div className={styles.saveRow}><button className={styles.primaryButton} type="button" disabled={saving} onClick={saveChanges}>{saving ? <LoaderCircle className={styles.spin} size={15} /> : <Check size={15} />}{saving ? "Saving…" : "Save role preview"}</button></div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeading}><span className={styles.icon}><Bell size={19} /></span><div><h2>Notifications</h2><p>Choose whether the dashboard shows its notification indicator.</p></div></div>
        <div className={styles.preferenceRow}><div><strong>Notification icon alert</strong><span>{notificationsEnabled ? "The notification indicator is on in this browser." : "The notification indicator is off in this browser."}</span></div><button type="button" role="switch" aria-checked={notificationsEnabled} aria-label="Toggle notification icon alert" className={`${styles.switch} ${notificationsEnabled ? styles.switchOn : ""}`} onClick={() => onNotificationsChange(!notificationsEnabled)}><i /></button></div>
        {!notificationsEnabled && <p className={styles.helper}>Turning this off hides the indicator beside the dashboard bell.</p>}
      </section>

      <section className={`${styles.card} ${styles.dangerCard}`}>
        <div className={styles.cardHeading}><span className={`${styles.icon} ${styles.dangerIcon}`}><ShieldAlert size={19} /></span><div><h2>Delete account</h2><p>Permanently remove your ByteBin account and sign-in sessions.</p></div></div>
        {!confirmDelete ? <button className={styles.deleteButton} type="button" onClick={() => setConfirmDelete(true)}><Trash2 size={15} />Delete my account</button> : <div className={styles.confirmBox}><strong>Account deletion preview</strong><span>Type DELETE to confirm the UI action. This preview will not delete your account.</span><input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} aria-label="Type DELETE to confirm" placeholder="DELETE" /><div><button type="button" className={styles.secondaryButton} onClick={() => { setConfirmDelete(false); setConfirmText(""); }}>Cancel</button><button type="button" className={styles.deleteButton} disabled={confirmText !== "DELETE"} onClick={deleteAccount}>Confirm</button></div></div>}
      </section>

      {message && <p className={styles.message} role="status">{message}</p>}
    </section>
  );
}
