import { Clock3, Crown, Database, Layers3, Settings2, Star, Target, Zap } from "lucide-react";
import styles from "./Dashboard.module.css";

const cards = [
  { title: "Best Accuracy", score: "0.98", model: "Random Forest (StandardScaler)", badge: "#1 Overall", icon: Target, crown: true },
  { title: "Best F1 Score", score: "0.97", model: "XGBoost (MinMaxScaler)", badge: "#1 F1 Score", icon: Star },
  { title: "Best Precision", score: "0.97", model: "Random Forest (StandardScaler)", badge: "#1 Precision", icon: Zap },
  { title: "Best Recall", score: "0.96", model: "Logistic Regression (MinMaxScaler)", badge: "#1 Recall", icon: Target },
];

export function SummaryStrip() {
  return <section className={styles.summaryStrip}><div className={styles.summaryItem}><span className={styles.summaryIcon}><Database size={22} /></span><div><small>Dataset</small><b>Customer_Churn.csv</b><em>4,860 rows&nbsp; · &nbsp;12 features&nbsp; · &nbsp;Classification</em></div></div><div className={styles.summaryItem}><span className={styles.summaryIcon}><Settings2 size={22} /></span><div><small>Features</small><b>12 columns</b><em>(scaling applied to 3 columns)</em></div></div><div className={styles.summaryItem}><span className={styles.summaryIcon}><Layers3 size={22} /></span><div><small>Models Tested</small><b>16 models</b><em>(with &amp; without scaling)</em></div></div><div className={styles.summaryItem}><span className={styles.summaryIcon}><Clock3 size={22} /></span><div><small>Completed</small><b>Apr 28, 2025 · 10:24 AM</b><em>Took 2m 34s</em></div></div><button className={styles.runButton}><span>▷</span> Run New Analysis <b>›</b></button></section>;
}

export function ScoreCards() {
  return <section className={styles.scoreGrid}>{cards.map(({ title, score, model, badge, icon: Icon, crown }) => <article className={styles.scoreCard} key={title}><span className={styles.scoreIcon}><Icon size={20} /></span><div className={styles.scoreCopy}><small>{title}</small><strong>{score}</strong><em>{model}</em><span className={styles.badge}>{badge}</span></div>{crown && <Crown className={styles.crown} size={20} />}</article>)}<article className={styles.winnerCard}><small>✳ &nbsp; Top Performer</small><b>Random Forest<br />+ StandardScaler</b><span>↗</span></article></section>;
}
