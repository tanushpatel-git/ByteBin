"use client";

import { useRef, useState } from "react";
import NextImage from "next/image";
import { Bell, Camera, Check, Copy, KeyRound, LoaderCircle, LogOut, ShieldAlert, Trash2, UserRound } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { AuthRole, SessionUser } from "@/features/auth/types";
import { AUTH_PATTERNS, AUTH_ROLES } from "@/features/auth/lib/validation";
import { useDeleteAccount, useRemoveAvatar, useSignOut, useUpdatePassword, useUpdateRole, useUploadAvatar } from "@/features/auth/hooks";
import { avatarSrc } from "../lib/avatar";
const styles = {
  settingsPage: "mx-auto max-w-[1060px] px-0 pb-8 pt-2 text-[#252721] max-[600px]:pt-1", heading: "mb-5 [&>p]:mb-[5px] [&>p]:text-[10px] [&>p]:font-semibold [&>p]:tracking-[.55px] [&>p]:text-[#77796f] [&>h1]:text-[clamp(27px,3vw,36px)] [&>h1]:font-medium [&>h1]:leading-[1.15] [&>h1]:tracking-[-1.3px] [&>span]:mt-[7px] [&>span]:block [&>span]:text-xs [&>span]:text-[#74776d]", headingLabel: "mb-[5px] text-[10px] font-semibold tracking-[.55px] text-[#77796f]", headingTitle: "text-[clamp(27px,3vw,36px)] font-medium leading-[1.15] tracking-[-1.3px]", headingDescription: "mt-[7px] block text-xs text-[#74776d]",
  settingsShell: "mt-5 grid gap-[13px] lg:grid-cols-[228px_minmax(0,1fr)] lg:items-start", settingsNav: "sticky top-[74px] z-20 flex gap-1.5 overflow-x-auto rounded-[12px] border border-[#deded1] bg-[#f7f6ee] p-1.5 max-[560px]:top-[68px] lg:top-[78px] lg:flex-col lg:overflow-visible", settingsTab: "relative isolate flex min-w-[142px] shrink-0 cursor-pointer items-center rounded-[8px] px-2.5 py-2 text-left text-[#5f6258] transition-colors duration-150 hover:bg-[#ecebe1] hover:text-[#252721] lg:min-w-0", settingsTabActive: "text-white hover:bg-transparent hover:text-white", settingsTabPill: "absolute inset-0 rounded-[8px] bg-[#252721] shadow-[0_6px_18px_#10131b1a]", settingsTabContent: "relative z-10 flex items-center gap-2.5", settingsTabIcon: "grid size-7 shrink-0 place-items-center rounded-[7px] border border-[#deded1] bg-white/65 text-[#666a5d]", settingsTabIconActive: "border-white/15 bg-white/10 text-white", settingsTabCopy: "grid min-w-0 gap-[1px]", settingsTabLabel: "text-[10px] font-semibold leading-[1.2]", settingsTabDescription: "hidden text-[9px] leading-[1.2] text-[#8a8c80] lg:block", settingsTabDescriptionActive: "text-white/55", settingsContent: "grid scroll-mt-[134px] gap-[13px] max-[560px]:scroll-mt-[124px] lg:scroll-mt-[78px]", settingsPanel: "grid gap-[13px]",
  card: "rounded-[10px] border border-[#deded1] bg-white/25 p-5 max-[600px]:p-[15px]", cardHeading: "mb-[19px] flex items-center gap-3 [&_h2]:text-sm [&_h2]:font-semibold [&_p]:mt-1 [&_p]:text-[10px] [&_p]:text-[#77796f]", icon: "grid size-10 shrink-0 place-items-center rounded-full bg-[#efeee3] text-[#292b24]",
  profileRow: "flex max-w-[620px] items-center gap-[13px] border-b border-[#e8e7dc] pb-[17px] max-[600px]:flex-wrap", avatarActions: "flex items-center gap-2 max-[600px]:ml-[75px]", avatar: "grid size-[62px] shrink-0 place-items-center overflow-hidden rounded-full border border-[#deded1] bg-[#efeee3] text-2xl text-[#30332b] [&_img]:size-full [&_img]:object-cover", avatarImage: "size-full object-cover", profileDetails: "grid min-w-0 flex-1 gap-1 max-[600px]:min-w-[calc(100%-80px)] [&_strong]:text-xs [&_strong]:font-semibold [&_span]:overflow-hidden [&_span]:text-ellipsis [&_span]:whitespace-nowrap [&_span]:text-[10px] [&_span]:text-[#77796f] [&_small]:overflow-hidden [&_small]:text-ellipsis [&_small]:whitespace-nowrap [&_small]:text-[10px] [&_small]:text-[#77796f]", profileName: "text-xs font-semibold", profileMeta: "overflow-hidden text-ellipsis whitespace-nowrap text-[10px] text-[#77796f]", fileInput: "hidden",
  secondaryButton: "inline-flex min-h-[35px] cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#d6d5c9] bg-transparent px-3 text-[10px] text-[#393b34] hover:bg-[#f0efe5] disabled:cursor-wait disabled:opacity-55", field: "mt-[17px] grid max-w-[390px] gap-[7px] [&>span]:text-[11px] [&>span]:font-semibold [&>select]:h-[38px] [&>select]:rounded-[7px] [&>select]:border [&>select]:border-[#deded1] [&>select]:bg-[#fbfaf3] [&>select]:px-[10px] [&>select]:text-[11px] [&>select]:text-[#383a33] [&>small]:text-[9px] [&>small]:text-[#7e8077]", merchantCodeBox: "flex min-h-[38px] items-center justify-between gap-2 rounded-[7px] border border-[#deded1] bg-[#fbfaf3] px-[10px]", merchantCodeText: "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[11px] tracking-[.3px] text-[#383a33]", merchantCodeCopy: "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[5px] border border-[#d6d5c9] bg-transparent px-2 py-1 text-[9px] text-[#393b34] hover:bg-[#f0efe5] disabled:cursor-not-allowed disabled:opacity-55", fieldLabel: "text-[11px] font-semibold", select: "h-[38px] rounded-[7px] border border-[#deded1] bg-[#fbfaf3] px-[10px] text-[11px] text-[#383a33]", helperText: "text-[9px] text-[#7e8077]",
  passwordWrap: "grid max-w-[420px] gap-[13px]", passwordField: "grid gap-[7px] [&>span]:text-[11px] [&>span]:font-semibold [&>small]:text-[9px] [&>small]:text-[#7e8077]", passwordInput: "h-[38px] w-full rounded-[7px] border border-[#deded1] bg-[#fbfaf3] px-[10px] text-[11px] text-[#383a33] outline-none transition-colors focus:border-[#a4ab8d]", passwordNote: "mb-[15px] max-w-[520px] rounded-[7px] border border-[#e1e1d7] bg-[#f6f6ec] px-3 py-2 text-[10px] leading-[1.5] text-[#6e7166]",
  saveRow: "mt-[17px] flex max-w-[620px] justify-end max-[600px]:mt-[14px]", primaryButton: "inline-flex min-h-[35px] cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#252721] bg-[#252721] px-3 text-[10px] text-white hover:bg-[#3b3d35] disabled:cursor-wait disabled:opacity-55", sessionRow: "flex max-w-[620px] justify-start",
  passwordSuccess: "mt-3 text-[11px] text-[#5e7258]", passwordError: "mt-3 text-[11px] text-[#8d4437]",
  preferenceRow: "flex items-center justify-between gap-4 border-t border-[#e8e7dc] pb-[5px] pt-3", preferenceCopy: "grid gap-[5px]", preferenceTitle: "text-[11px] font-semibold", preferenceDescription: "text-[10px] text-[#77796f]", switch: "relative h-6 w-[43px] shrink-0 cursor-pointer rounded-[14px] bg-[#d5d4ca] p-[3px] transition-colors duration-[180ms] [&>i]:block [&>i]:size-[18px] [&>i]:rounded-full [&>i]:bg-white [&>i]:shadow-[0_1px_3px_#0002] [&>i]:transition-transform [&>i]:duration-[180ms]", switchOn: "bg-[#788064] [&>i]:translate-x-[19px]", switchKnob: "block size-[18px] rounded-full bg-white shadow-[0_1px_3px_#0002] transition-transform duration-[180ms]", switchKnobOn: "translate-x-[19px]", helper: "mt-2.5 text-[9px] text-[#77796f]",
  dangerCard: "border-[#e4d8d2] [&>div:first-child]:mb-[14px]", dangerIcon: "bg-[#f3e8e3] text-[#8d4437]", dangerHeading: "mb-[14px]", deleteButton: "inline-flex min-h-[35px] cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#b66a58] bg-transparent px-3 text-[10px] text-[#873f32] hover:bg-[#f8efeb] disabled:cursor-wait disabled:opacity-55",
  confirmBox: "grid max-w-[370px] gap-[9px] rounded-lg border border-[#e4d8d2] bg-[#fcf7f4] p-[14px] max-[600px]:max-w-none [&>strong]:text-[11px] [&>strong]:text-[#71372c] [&>span]:text-[10px] [&>span]:text-[#77736a] [&>input]:h-[35px] [&>input]:rounded-md [&>input]:border [&>input]:border-[#deded1] [&>input]:bg-[#fffefa] [&>input]:px-[9px] [&>input]:text-[11px] [&>input]:text-[#30322c] [&>div]:mt-0.5 [&>div]:flex [&>div]:justify-end [&>div]:gap-2", confirmTitle: "text-[11px] text-[#71372c]", confirmDescription: "text-[10px] text-[#77736a]", confirmInput: "h-[35px] rounded-md border border-[#deded1] bg-[#fffefa] px-[9px] text-[11px] text-[#30322c]", confirmActions: "mt-0.5 flex justify-end gap-2", message: "mt-3 text-[11px] text-[#5e7258]",
  roleScreen: "fixed inset-0 z-[1000] isolate grid grid-rows-[auto_1fr_auto] overflow-hidden bg-[#FFFEFA] p-[clamp(22px,4vw,52px)] text-[#10131b] max-[520px]:p-5", roleGlow: "pointer-events-none absolute left-1/2 top-1/2 -z-10 aspect-square w-[min(76vw,760px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(217,255,132,.25),rgba(217,255,132,0)_68%)]", transitionBrand: "flex items-center gap-2.5 text-[17px] font-medium tracking-[-.5px] [&>small]:ml-auto [&>small]:text-[9px] [&>small]:font-semibold [&>small]:tracking-[1.4px] [&>small]:text-[#7c7e73]", brandMark: "grid size-[31px] place-items-center rounded-[7px] border border-[#c9cbbd] text-xs tracking-[-1px]", brandMeta: "ml-auto text-[9px] font-semibold tracking-[1.4px] text-[#7c7e73]",
  roleStage: "w-full max-w-[660px] justify-self-center self-center py-[clamp(24px,5vw,58px)] text-center [&>h1]:mt-[17px] [&>h1]:text-[clamp(30px,5vw,52px)] [&>h1]:font-medium [&>h1]:leading-[1.08] [&>h1]:tracking-[-2px] max-[520px]:[&>h1]:tracking-[-1.2px]", roleEyebrow: "inline-flex items-center gap-2 text-[10px] font-semibold tracking-[1.6px] text-[#77796f] [&>span]:size-1.5 [&>span]:rounded-full [&>span]:bg-[#8c9673] [&>span]:shadow-[0_0_0_4px_#8c96731c]", roleEyebrowDot: "size-1.5 rounded-full bg-[#8c9673] shadow-[0_0_0_4px_#8c96731c]", roleTitle: "mt-[17px] text-[clamp(30px,5vw,52px)] font-medium leading-[1.08] tracking-[-2px] max-[520px]:tracking-[-1.2px]", roleDescription: "mt-[13px] text-[clamp(12px,1.4vw,15px)] text-[#73766d]",
  roleJourney: "mx-auto mt-[clamp(30px,5vw,52px)] grid grid-cols-[minmax(130px,1fr)_minmax(90px,.7fr)_minmax(130px,1fr)] items-center gap-[clamp(12px,2.5vw,25px)] max-[520px]:max-w-[350px] max-[520px]:grid-cols-1 max-[520px]:gap-3", roleTile: "grid min-h-28 content-center justify-items-start gap-3 rounded-xl border border-[#e1e1d7] bg-white/75 p-[18px] text-left shadow-[0_14px_44px_#10131b08] max-[520px]:min-h-[82px]", roleTileSelected: "border-[#cbd0b9] bg-gradient-to-br from-[#fffefa] to-[#f1f3e8] shadow-[0_18px_50px_#66744b12]", roleTileLabel: "text-[9px] font-semibold tracking-[1.1px] text-[#87897e]", roleTileName: "flex items-center gap-[9px] text-[17px] font-medium [&_svg]:text-[#778064]",
  roleJourneyTrack: "relative flex h-7 items-center overflow-hidden max-[520px]:mx-auto max-[520px]:h-7 max-[520px]:w-[70px] max-[520px]:rotate-90", journeyTrackLine: "h-px w-full bg-[repeating-linear-gradient(90deg,#bfc2b4_0_5px,transparent_5px_10px)]", journeyRunner: "absolute left-0 grid size-[27px] place-items-center rounded-full border border-[#d4d7c8] bg-[#fffefa] text-[15px] text-[#657052] shadow-[0_3px_10px_#10131b10]", roleLoading: "mx-auto mt-[35px] h-[3px] w-[min(380px,76%)] overflow-hidden rounded bg-[#e9e9df] [&>span]:block [&>span]:h-full [&>span]:w-full [&>span]:origin-left [&>span]:rounded [&>span]:bg-[#899271]", roleLoadingFill: "block h-full w-full origin-left rounded bg-[#899271]", roleStatusLine: "mt-[14px] flex items-center justify-center gap-[7px] text-[11px] text-[#77796f]", statusPulse: "size-1.5 animate-pulse rounded-full bg-[#8a9670] motion-reduce:animate-none", loadingDots: "min-w-3 animate-pulse text-left motion-reduce:animate-none", transitionFooter: "flex items-center justify-between gap-3 text-[9px] text-[#929388] max-[520px]:text-[8px] [&>span:first-child]:flex [&>span:first-child]:items-center [&>span:first-child]:gap-2 [&>span:first-child]:tracking-[1px] [&_i]:size-[3px] [&_i]:rounded-full [&_i]:bg-[#a4a693]", footerBrand: "flex items-center gap-2 tracking-[1px]", footerDot: "size-[3px] rounded-full bg-[#a4a693]", spin: "animate-spin",
};

const roleNames: Record<AuthRole, string> = { student: "Student", developer: "Developer" };
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const SETTINGS_TABS = [
  { id: "profile", label: "Profile management", description: "Photo, code and role", icon: UserRound },
  { id: "auth", label: "Auth control", description: "Password and session", icon: KeyRound },
  { id: "byte", label: "Byte control", description: "Notifications and alerts", icon: Bell },
  { id: "danger", label: "Danger zone", description: "Delete your account", icon: ShieldAlert },
] as const;
type SettingsTab = (typeof SETTINGS_TABS)[number]["id"];

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the legacy path below.
  }

  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function SettingsPanel({
  user,
  notificationsEnabled,
  onNotificationsChange,
}: {
  user: SessionUser | null;
  notificationsEnabled: boolean;
  onNotificationsChange: (enabled: boolean) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const settingsContentRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const initialRole = AUTH_ROLES.includes(user?.role as AuthRole) ? user!.role as AuthRole : "student";
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [role, setRole] = useState<AuthRole>(initialRole);
  const { pending: saving, updateRole: saveRole } = useUpdateRole();
  const { pending: uploading, uploadAvatar } = useUploadAvatar();
  const { pending: removingAvatar, removeAvatar } = useRemoveAvatar();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [message, setMessage] = useState("");
  const [merchantCopied, setMerchantCopied] = useState(false);
  const { pending: deleting, deleteAccount: runDeleteAccount } = useDeleteAccount();
  const { pending: signingOut, signOut } = useSignOut();
  const { pending: savingPassword, changed: passwordChanged, error: passwordError, updatePassword, reset: resetPasswordStatus } = useUpdatePassword();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<{ text: string; ok: boolean } | null>(null);
  // Google/GitHub accounts carry an empty password, so the card offers to set one instead of change.
  const hasPassword = Boolean(user?.hasPassword);

  async function chooseImage(file?: File) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Choose an image file to use as your profile picture.");
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setMessage("Choose an image smaller than 5 MB.");
      return;
    }

    setMessage("");

    try {
      const result = await uploadAvatar(file);

      if (!result.success) {
        setMessage(result.message);
        return;
      }

      setMessage("Profile photo updated.");
    } catch {
      setMessage("We couldn’t upload that image. Please try again.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function deleteProfilePhoto() {
    setMessage("");

    try {
      const result = await removeAvatar();

      if (!result.success) {
        setMessage(result.message);
        return;
      }

      setMessage("Profile photo removed.");
    } catch {
      setMessage("We couldn’t remove that photo. Please try again.");
    }
  }

  async function copyMerchantCode() {
    if (!user?.merchantCode) return;

    const copied = await copyText(user.merchantCode);

    if (!copied) {
      setMessage("Couldn’t copy the merchant code. Please copy it manually.");
      return;
    }

    setMerchantCopied(true);
    window.setTimeout(() => setMerchantCopied(false), 1400);
  }

  function selectTab(tab: SettingsTab) {
    if (tab === activeTab) return;

    setActiveTab(tab);
    setMessage("");
    window.requestAnimationFrame(() => {
      settingsContentRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
  }

  async function saveChanges() {
    const result = await saveRole(role);

    if (!result.success) {
      setMessage(result.message);
      return;
    }

    setMessage(`Role updated to ${roleNames[role]}.`);
  }

  async function savePassword() {
    if (savingPassword) return;

    if (hasPassword && !currentPassword) {
      setPasswordMessage({ text: "Enter your current password.", ok: false });
      return;
    }

    if (!AUTH_PATTERNS.password.test(newPassword)) {
      setPasswordMessage({ text: "Use at least 8 characters with at least one letter and one number.", ok: false });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({ text: "The two passwords don’t match.", ok: false });
      return;
    }

    if (hasPassword && currentPassword === newPassword) {
      setPasswordMessage({ text: "Choose a new password that differs from your current one.", ok: false });
      return;
    }

    // Hand the outcome to the store: it tracks the request across route changes, so the panel can
    // render its result from `passwordChanged`/`passwordError` instead of component-local state.
    setPasswordMessage(null);
    const result = await updatePassword({ currentPassword: hasPassword ? currentPassword : undefined, newPassword });

    if (!result.success) {
      setPasswordMessage({ text: result.message, ok: false });
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  const passwordSuccessText = hasPassword
    ? "Password updated. Use it the next time you sign in."
    : "Password set. You can now sign in with your email and password.";
  const passwordNotice = passwordMessage
    ?? (passwordError ? { text: passwordError, ok: false } : passwordChanged ? { text: passwordSuccessText, ok: true } : null);

  async function deleteAccount() {
    if (confirmText !== "DELETE" || deleting) return;

    const result = await runDeleteAccount();

    if (!result.success) {
      setMessage(result.message);
      return;
    }

    // The account row, its sessions and the refresh cookie are all gone server-side; leave the
    // dashboard instead of rendering a signed-out shell for an account that no longer exists.
    window.location.assign("/");
  }

  const currentRole = roleNames[initialRole];

  return (
    <AnimatePresence mode="wait" initial={false}>
      {saving ? (
        <motion.div
          key="role-transition"
          className={styles.roleScreen}
          role="status"
          aria-live="polite"
          aria-busy="true"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.025 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div className={styles.roleGlow} aria-hidden="true" animate={reduceMotion ? undefined : { scale: [1, 1.08, 1], opacity: [0.4, 0.7, 0.4] }} transition={reduceMotion ? undefined : { duration: 4, repeat: Infinity, ease: "easeInOut" }} />
          <header className={styles.transitionBrand}><span className={styles.brandMark} aria-hidden="true">&lt;/&gt;</span><span>ByteBin</span><small>ACCOUNT UPDATE</small></header>
          <div className={styles.roleStage}>
            <motion.div className={styles.roleEyebrow} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.08 }}>PROFILE CHANGE <span /></motion.div>
            <motion.h1 initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.14 }}>Your next role is taking shape.</motion.h1>
            <motion.p className={styles.roleDescription} initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.2 }}>We’re applying your new role to your ByteBin account.</motion.p>
            <motion.div className={styles.roleJourney} initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.24, duration: 0.35 }}>
              <div className={styles.roleTile}><span className={styles.roleTileLabel}>CURRENT ROLE</span><span className={styles.roleTileName}><UserRound size={19} />{currentRole}</span></div>
              <div className={styles.roleJourneyTrack} aria-hidden="true">
                <span className={styles.journeyTrackLine} />
                <motion.span className={styles.journeyRunner} animate={reduceMotion ? undefined : { x: ["-10%", "110%"] }} transition={reduceMotion ? undefined : { duration: 1.35, repeat: Infinity, ease: "easeInOut" }}><span>↗</span></motion.span>
              </div>
              <div className={`${styles.roleTile} ${styles.roleTileSelected}`}><span className={styles.roleTileLabel}>NEW ROLE</span><span className={styles.roleTileName}><UserRound size={19} />{roleNames[role]}</span></div>
            </motion.div>
            <div className={styles.roleLoading} aria-hidden="true"><motion.span initial={reduceMotion ? false : { scaleX: 0 }} animate={reduceMotion ? { scaleX: 0.45 } : { scaleX: [0.08, 0.72, 0.38, 0.94] }} transition={reduceMotion ? { duration: 0.01 } : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }} /></div>
            <motion.div className={styles.roleStatusLine} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduceMotion ? 0 : 0.3 }}><span className={styles.statusPulse} />Saving your role change<span className={styles.loadingDots}>…</span></motion.div>
          </div>
          <footer className={styles.transitionFooter}><span>BYTEBIN <i /> ACCOUNT SETTINGS</span><span>Usually just a moment</span></footer>
        </motion.div>
      ) : (
        <motion.section key="settings" className={styles.settingsPage} initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }} transition={{ duration: reduceMotion ? 0.01 : 0.26, ease: [0.22, 1, 0.36, 1] }}>
          <header className={styles.heading}>
            <p>YOUR ACCOUNT</p>
            <h1>Settings</h1>
            <span>Manage your profile and account preferences.</span>
          </header>

          <div className={styles.settingsShell}>
            <nav className={styles.settingsNav} aria-label="Settings sections">
              {SETTINGS_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button key={tab.id} type="button" className={`${styles.settingsTab} ${active ? styles.settingsTabActive : ""}`} onClick={() => selectTab(tab.id)} aria-current={active ? "page" : undefined}>
                    {active && <motion.span layoutId="settings-tab-pill" className={styles.settingsTabPill} transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34 }} />}
                    <span className={styles.settingsTabContent}>
                      <span className={`${styles.settingsTabIcon} ${active ? styles.settingsTabIconActive : ""}`}><Icon size={15} /></span>
                      <span className={styles.settingsTabCopy}><strong className={styles.settingsTabLabel}>{tab.label}</strong><small className={`${styles.settingsTabDescription} ${active ? styles.settingsTabDescriptionActive : ""}`}>{tab.description}</small></span>
                    </span>
                  </button>
                );
              })}
            </nav>

            <div ref={settingsContentRef} className={styles.settingsContent}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={activeTab} className={styles.settingsPanel} initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }} transition={{ duration: reduceMotion ? 0.01 : 0.18, ease: [0.22, 1, 0.36, 1] }}>
                  {activeTab === "profile" && (
                    <section className={styles.card}>
                      <div className={styles.cardHeading}><span className={styles.icon}><UserRound size={19} /></span><div><h2>Profile</h2><p>Update how you appear in ByteBin.</p></div></div>
                      <div className={styles.profileRow}>
                        <div className={styles.avatar}>{user?.avatarUrl ? <NextImage src={avatarSrc(user.avatarUrl, 256)} alt="Profile photo" width={256} height={256} unoptimized /> : <span>{user?.name?.charAt(0).toUpperCase() || "U"}</span>}</div>
                        <div className={styles.profileDetails}><strong>{user?.name || "Your profile"}</strong><span>{user?.email || "Signed-in account"}</span><small>Current role: {currentRole}</small></div>
                        <input ref={fileInput} className={styles.fileInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void chooseImage(event.target.files?.[0])} />
                        <div className={styles.avatarActions}>
                          <button className={styles.secondaryButton} type="button" disabled={uploading || removingAvatar} onClick={() => fileInput.current?.click()}>{uploading ? <LoaderCircle className={styles.spin} size={15} /> : <Camera size={15} />}{uploading ? "Uploading…" : "Change photo"}</button>
                          {user?.avatarUrl && <button className={styles.deleteButton} type="button" disabled={uploading || removingAvatar} onClick={() => void deleteProfilePhoto()}>{removingAvatar ? <LoaderCircle className={styles.spin} size={15} /> : <Trash2 size={15} />}{removingAvatar ? "Removing…" : "Remove photo"}</button>}
                        </div>
                      </div>
                      <div className={styles.field}>
                        <span>Merchant code</span>
                        <div className={styles.merchantCodeBox}>
                          <code className={styles.merchantCodeText}>{user?.merchantCode || "—"}</code>
                          <button className={styles.merchantCodeCopy} type="button" disabled={!user?.merchantCode} onClick={() => void copyMerchantCode()} title="Copy merchant code" aria-label="Copy merchant code">{merchantCopied ? <Check size={12} /> : <Copy size={12} />}{merchantCopied ? "Copied" : "Copy"}</button>
                        </div>
                        <small>Assigned to your ByteBin account when you registered.</small>
                      </div>
                      <label className={styles.field}><span>Your role</span><select value={role} onChange={(event) => setRole(event.target.value as AuthRole)}>{AUTH_ROLES.map((item) => <option key={item} value={item}>{roleNames[item]}</option>)}</select><small>Choose the role that best describes how you use ByteBin.</small></label>
                      <div className={styles.saveRow}><button className={styles.primaryButton} type="button" disabled={saving} onClick={() => void saveChanges()}>{saving ? <LoaderCircle className={styles.spin} size={15} /> : <Check size={15} />}{saving ? "Saving…" : "Save role"}</button></div>
                    </section>
                  )}

                  {activeTab === "auth" && (
                    <>
                      <section className={styles.card}>
                        <div className={styles.cardHeading}><span className={styles.icon}><KeyRound size={19} /></span><div><h2>{hasPassword ? "Change password" : "Set a password"}</h2><p>{hasPassword ? "Update the password you use to sign in." : "You signed in with Google or GitHub — add a password to sign in with your email too."}</p></div></div>
                        {!hasPassword && <p className={styles.passwordNote}>Your account doesn’t have a ByteBin password yet because it was created with Google or GitHub. Set one below and you’ll be able to sign in either way.</p>}
                        <div className={styles.passwordWrap}>
                          {hasPassword && <label className={styles.passwordField}><span>Current password</span><input className={styles.passwordInput} type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => { setCurrentPassword(event.target.value); setPasswordMessage(null); resetPasswordStatus(); }} placeholder="Enter your current password" /></label>}
                          <label className={styles.passwordField}><span>{hasPassword ? "New password" : "Password"}</span><input className={styles.passwordInput} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => { setNewPassword(event.target.value); setPasswordMessage(null); resetPasswordStatus(); }} placeholder="At least 8 characters" /><small>Must include at least one letter and one number.</small></label>
                          <label className={styles.passwordField}><span>Confirm password</span><input className={styles.passwordInput} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); setPasswordMessage(null); resetPasswordStatus(); }} placeholder="Re-enter the password" /></label>
                        </div>
                        <div className={styles.saveRow}><button className={styles.primaryButton} type="button" disabled={savingPassword} onClick={() => void savePassword()}>{savingPassword ? <LoaderCircle className={styles.spin} size={15} /> : passwordChanged ? <Check size={15} /> : <KeyRound size={15} />}{savingPassword ? "Saving…" : passwordChanged ? "Password changed" : hasPassword ? "Update password" : "Set password"}</button></div>
                        {passwordNotice && <p className={passwordNotice.ok ? styles.passwordSuccess : styles.passwordError} role="status">{passwordNotice.text}</p>}
                      </section>

                      <section className={styles.card}>
                        <div className={styles.cardHeading}><span className={styles.icon}><LogOut size={19} /></span><div><h2>Session</h2><p>Sign out of ByteBin on this device.</p></div></div>
                        <div className={styles.sessionRow}><button className={styles.secondaryButton} type="button" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? <LoaderCircle className={styles.spin} size={15} /> : <LogOut size={15} />}{signingOut ? "Signing out…" : "Log out"}</button></div>
                      </section>
                    </>
                  )}

                  {activeTab === "byte" && (
                    <section className={styles.card}>
                      <div className={styles.cardHeading}><span className={styles.icon}><Bell size={19} /></span><div><h2>Notifications</h2><p>Choose whether the dashboard shows its notification indicator.</p></div></div>
                      <div className={styles.preferenceRow}><div><strong>Notification icon alert</strong><span>{notificationsEnabled ? "The notification indicator is on in this browser." : "The notification indicator is off in this browser."}</span></div><button type="button" role="switch" aria-checked={notificationsEnabled} aria-label="Toggle notification icon alert" className={`${styles.switch} ${notificationsEnabled ? styles.switchOn : ""}`} onClick={() => onNotificationsChange(!notificationsEnabled)}><i /></button></div>
                      {!notificationsEnabled && <p className={styles.helper}>Turning this off hides the indicator beside the dashboard bell.</p>}
                    </section>
                  )}

                  {activeTab === "danger" && (
                    <section className={`${styles.card} ${styles.dangerCard}`}>
                      <div className={styles.cardHeading}><span className={`${styles.icon} ${styles.dangerIcon}`}><ShieldAlert size={19} /></span><div><h2>Delete account</h2><p>Permanently remove your ByteBin account and sign-in sessions.</p></div></div>
                      {!confirmDelete ? <button className={styles.deleteButton} type="button" onClick={() => setConfirmDelete(true)}><Trash2 size={15} />Delete my account</button> : <div className={styles.confirmBox}><strong>This cannot be undone</strong><span>Your account, profile and every signed-in device will be permanently removed. Type DELETE to confirm.</span><input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} aria-label="Type DELETE to confirm" placeholder="DELETE" /><div><button type="button" className={styles.secondaryButton} disabled={deleting} onClick={() => { setConfirmDelete(false); setConfirmText(""); }}>Cancel</button><button type="button" className={styles.deleteButton} disabled={confirmText !== "DELETE" || deleting} onClick={() => void deleteAccount()}>{deleting ? <LoaderCircle className={styles.spin} size={15} /> : <Trash2 size={15} />}{deleting ? "Deleting…" : "Confirm"}</button></div></div>}
                    </section>
                  )}
                </motion.div>
              </AnimatePresence>
              {message && <p className={styles.message} role="status">{message}</p>}
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
