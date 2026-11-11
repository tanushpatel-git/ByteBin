"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Bell, BellOff, BellRing, ChevronDown, Code2, LoaderCircle, LogOut, Settings } from "lucide-react";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
import { useSignOut } from "@/features/auth/hooks";
import { avatarSrc } from "../lib/avatar";
const styles = {
  topbar:"sticky top-0 z-10 flex h-[70px] items-center justify-between border-b border-[#e9e2d3] bg-[#f5f2e9]/95 px-[24px] backdrop-blur max-[850px]:h-14 max-[560px]:px-[14px]",
  brand:"flex shrink-0 items-center gap-2.5 text-[18px] font-semibold tracking-[-.7px] text-[#171916] no-underline",
  brandMark:"grid size-[36px] place-items-center rounded-[13px] bg-[#376e5e] text-white shadow-[0_4px_12px_#376e5e44]",
  mobileSettings:"hidden size-[34px] cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#30322c] max-[850px]:grid",
  notificationButton:"relative grid size-[38px] cursor-pointer place-items-center rounded-full border-0 bg-white text-[#343630] hover:bg-[#efeee4]",
  notificationDisabled:"!text-[#99998e]",
  notificationIndicator:"absolute right-[5px] top-[5px] size-1.5 rounded-full border border-[#fbfaf3] bg-[#82936e]",
  menuWrap:"relative flex h-full items-center",
  profile:"flex cursor-pointer items-center gap-[9px] border-0 bg-transparent text-[11px] text-[#22251f] max-[560px]:gap-[5px] [&>span:nth-child(2)]:max-[560px]:hidden",
  avatar:"grid size-[30px] place-items-center overflow-hidden rounded-full bg-[#252822] text-xs text-white [&_img]:size-full [&_img]:object-cover",
  chevron:"text-[#8a8c83] transition-transform",
  chevronOpen:"rotate-180",
  menu:"absolute right-0 top-[calc(100%+6px)] z-20 min-w-[190px] overflow-hidden rounded-lg border border-[#e8e3d8] bg-[#fbfaf3] py-1 shadow-[0_18px_40px_#0002]",
  menuHead:"border-b border-[#eeeadf] px-3 py-2 [&_strong]:block [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-[#33352e] [&_span]:mt-0.5 [&_span]:block [&_span]:truncate [&_span]:text-[10px] [&_span]:text-[#8a8c83]",
  menuItem:"flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs text-[#393b34] hover:bg-[#f0efe5] disabled:cursor-not-allowed disabled:opacity-55",
};

export function DashboardHeader({ name, email, avatarData, notificationsEnabled, hasUnread, onNotificationsClick, onSettingsClick }: { name: string; email?: string; avatarData: string; notificationsEnabled: boolean; hasUnread?: boolean; onNotificationsClick: () => void; onSettingsClick: () => void }) {
  const [open, setOpen] = useState(false);
  const { pending: signingOut, signOut } = useSignOut();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return <header className={styles.topbar}><Link href="/dashboard" className={styles.brand}><span className={styles.brandMark}><Code2 size={20} /></span><span>ByteBin</span></Link><nav className="flex items-center gap-2.5" aria-label="Account controls"><button className={styles.mobileSettings} aria-label="Open settings" onClick={onSettingsClick}><Settings size={19} /></button><button className={`${styles.notificationButton} ${notificationsEnabled ? "" : styles.notificationDisabled}`} aria-label={notificationsEnabled ? "Notifications are on" : "Notifications are off"} onClick={onNotificationsClick}>{notificationsEnabled ? (hasUnread ? <BellRing size={19} className="text-[#252721]" /> : <Bell size={19} />) : <BellOff size={19} />}{notificationsEnabled && hasUnread && <i className={styles.notificationIndicator} />}</button><div className={styles.menuWrap} ref={wrapRef}><button className={styles.profile} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}><span className={styles.avatar}>{avatarData ? <Image src={avatarSrc(avatarData, 64)} alt="" width={30} height={30} unoptimized /> : name.charAt(0).toUpperCase()}</span><span>{name.split(" ")[0]}</span><ChevronDown size={16} className={`${styles.chevron}${open ? ` ${styles.chevronOpen}` : ""}`} /></button>{open && <div className={styles.menu} role="menu"><div className={styles.menuHead}><strong>{name}</strong>{email ? <span>{email}</span> : null}</div><button type="button" role="menuitem" className={styles.menuItem} onClick={() => void signOut()} disabled={signingOut}>{signingOut ? <LoaderCircle size={15} className="animate-spin" /> : <LogOut size={15} />}{signingOut ? "Logging out…" : "Log out"}</button></div>}</div></nav></header>;
}
