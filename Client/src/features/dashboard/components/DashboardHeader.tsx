import Image from "next/image";
import { Bell, BellOff, ChevronDown, Code2, Settings } from "lucide-react";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
const styles = {
  topbar:"sticky top-0 z-10 flex h-[62px] items-center justify-between border-b border-[#deded1] bg-[rgba(250,249,241,.96)] px-[29px] max-[560px]:h-14 max-[560px]:px-[14px]",
  brand:"flex items-center gap-3 text-[22px] tracking-[-.7px] text-[#171916] no-underline",
  brandMark:"grid size-[35px] h-[33px] place-items-center rounded-[5px] border border-[#aeb0a2]",
  topNav:"flex h-full items-center gap-7 max-[560px]:gap-[14px] [&>a]:text-xs [&>a]:text-[#292b27] [&>a]:no-underline max-[560px]:[&>a]:hidden max-[560px]:[&>a:first-child]:block",
  navDivider:"ml-px h-6 border-l border-[#deded1] max-[560px]:hidden",
  mobileSettings:"hidden size-[34px] cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#30322c] max-[850px]:grid",
  notificationButton:"relative grid size-[34px] cursor-pointer place-items-center rounded-full border-0 bg-transparent hover:bg-[#efeee4]",
  notificationDisabled:"!text-[#99998e]",
  notificationIndicator:"absolute right-[5px] top-[5px] size-1.5 rounded-full border border-[#fbfaf3] bg-[#82936e]",
  profile:"flex cursor-pointer items-center gap-[9px] border-0 bg-transparent text-[11px] text-[#22251f] max-[560px]:gap-[5px] [&>span:nth-child(2)]:max-[560px]:hidden",
  avatar:"grid size-[26px] place-items-center overflow-hidden rounded-full bg-[#252822] text-xs text-white [&_img]:size-full [&_img]:object-cover",
};

export function DashboardHeader({ name, avatarData, notificationsEnabled, onNotificationsClick, onSettingsClick }: { name: string; avatarData: string; notificationsEnabled: boolean; onNotificationsClick: () => void; onSettingsClick: () => void }) {
  return <header className={styles.topbar}><Link href="/" className={styles.brand}><span className={styles.brandMark}><Code2 size={21} /></span><span>ByteBin</span></Link><nav className={styles.topNav}><Link href="/">Home</Link><Link href="/workspace">Workspace</Link><Link href="/workspace">AI tools</Link><span className={styles.navDivider} /><button className={styles.mobileSettings} aria-label="Open settings" onClick={onSettingsClick}><Settings size={19} /></button><button className={`${styles.notificationButton} ${notificationsEnabled ? "" : styles.notificationDisabled}`} aria-label={notificationsEnabled ? "Notifications are on" : "Notifications are off"} onClick={onNotificationsClick}>{notificationsEnabled ? <Bell size={21} /> : <BellOff size={21} />}{notificationsEnabled && <i className={styles.notificationIndicator} />}</button><button className={styles.profile}><span className={styles.avatar}>{avatarData ? <Image src={avatarData} alt="" width={26} height={26} unoptimized /> : name.charAt(0).toUpperCase()}</span><span>{name.split(" ")[0]}</span><ChevronDown size={16} /></button></nav></header>;
}
