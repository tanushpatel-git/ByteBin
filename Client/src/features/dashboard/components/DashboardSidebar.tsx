import { BarChart3, Box, FileText, Home, PlusCircle, Settings } from "lucide-react";
import styles from "./Dashboard.module.css";

const navigation = [{ label: "Dashboard", icon: Home }, { label: "New Analysis", icon: PlusCircle }, { label: "Model Library", icon: Box }, { label: "Saved Reports", icon: FileText }, { label: "Settings", icon: Settings }];
const recent = [{ title: "Customer Churn Prediction", meta: "Apr 28, 2025  ·  12 models" }, { title: "House Price Regression", meta: "Apr 26, 2025  ·  8 models" }, { title: "Titanic Classification", meta: "Apr 24, 2025  ·  6 models" }, { title: "Employee Attrition", meta: "Apr 22, 2025  ·  10 models" }];

export function DashboardSidebar({ onSelect, active }: { onSelect: (item: string) => void; active: string }) {
  return <aside className={styles.sidebar}><div className={styles.sideLinks}>{navigation.map(({ label, icon: Icon }) => <button key={label} className={active === label ? styles.selectedSide : ""} onClick={() => onSelect(label)}><Icon size={18} strokeWidth={1.7} /><span>{label}</span></button>)}</div><div className={styles.recent}><p>RECENT ANALYSES</p>{recent.map((item, i) => <button key={item.title} onClick={() => onSelect(item.title)}><span className={styles.recentIcon}>{i === 0 ? <BarChart3 size={15} /> : <FileText size={15} />}</span><span><b>{item.title}</b><small>{item.meta}</small></span>{i === 0 && <i />}</button>)}</div><div className={styles.sidebarNote}><span>“Better models<br />Better decisions”</span><div aria-hidden="true">✦</div></div></aside>;
}
