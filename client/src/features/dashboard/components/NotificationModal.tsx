"use client";

import { Check, User, X, Zap } from "lucide-react";
import { useNotifications } from "../hooks/useNotifications";

const styles = {
  backdrop: "fixed inset-0 z-[60] bg-black/20",
  modal: "fixed left-[248px] bottom-[176px] w-[360px] max-w-[calc(100vw-272px)] rounded-xl border border-[#e8e3d8] bg-[#fffdf7] p-5 shadow-[0_18px_40px_#0002] max-[850px]:bottom-[88px] max-[850px]:left-3 max-[850px]:right-3 max-[850px]:w-auto max-[850px]:max-w-none",
  header: "mb-4 flex items-center justify-between",
  title: "text-sm font-semibold text-[#252721]",
  list: "grid max-h-[360px] gap-2 overflow-auto",
  item: "flex items-start gap-3 rounded-lg border border-[#e8e3d8] bg-white/40 p-3",
  itemUnread: "border-[#c9ccba] bg-[#f3f4ea]",
  itemIcon: "grid size-8 shrink-0 place-items-center rounded-full bg-[#f2efe6] text-[#292b24]",
  itemBody: "grid min-w-0 flex-1 gap-1",
  itemTitle: "text-xs font-semibold text-[#252721]",
  itemMessage: "text-[10px] leading-[1.5] text-[#6e7166]",
  itemMeta: "mt-1 flex items-center gap-2 text-[9px] text-[#8a8c83]",
  badge: "rounded-full px-2 py-0.5 text-[9px] font-semibold",
  badgeByte: "bg-[#e8eadf] text-[#4a5a3a]",
  badgeUser: "bg-[#ecebe1] text-[#6b6450]",
  empty: "py-8 text-center text-xs text-[#77796f]",
  footer: "mt-4 flex justify-end",
};

export function NotificationModal({ onClose }: { onClose: () => void }) {
  const { notifications, markRead, markAllRead } = useNotifications();
  const items = [...notifications].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <strong className={styles.title}>Notifications</strong>
          <button type="button" onClick={onClose} aria-label="Close notifications" className="grid size-8 place-items-center rounded-full border-0 bg-transparent text-[#55584f] hover:bg-[#efeee4]"><X size={16} /></button>
        </div>

        {items.length === 0 ? (
          <p className={styles.empty}>No notifications.</p>
        ) : (
          <div className={styles.list}>
            {items.map((item) => (
              <button key={item.id} type="button" onClick={() => markRead(item.id)} className={`${styles.item} ${item.read ? "" : styles.itemUnread}`}>
                <span className={styles.itemIcon}>{item.source === "ByteBin" ? <Zap size={14} /> : <User size={14} />}</span>
                <div className={styles.itemBody}>
                  <strong className={styles.itemTitle}>{item.title}</strong>
                  <p className={styles.itemMessage}>{item.message}</p>
                  <div className={styles.itemMeta}>
                    <span className={`${styles.badge} ${item.source === "ByteBin" ? styles.badgeByte : styles.badgeUser}`}>{item.source}</span>
                    <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                    {!item.read && <span className="size-1.5 rounded-full bg-[#82936e]" />}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className={styles.footer}>
          <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1 rounded-md border border-[#d6d5c9] bg-transparent px-3 py-1 text-[10px] text-[#393b34] hover:bg-[#f0efe5]"><Check size={12} />Mark all read</button>
        </div>
      </div>
    </div>
  );
}
