import { ArrowRight, Check, Download, Lightbulb, Save, Share2, Sparkles } from "lucide-react";
import styles from "./Dashboard.module.css";

export function InsightsPanel({ onHint }: { onHint: () => void }) {
  return <article className={`${styles.panel} ${styles.insights}`}><h2><Lightbulb size={19} />Key Insights</h2><ul><li><Check size={16} />Random Forest with StandardScaler performed best overall (0.97 accuracy).</li><li><Check size={16} />Scaling improved performance for most models, especially Logistic Regression and SVM.</li><li><Check size={16} />KNN performed better without scaling in this dataset.</li></ul><button className={styles.tip} onClick={onHint}><Lightbulb size={18} /><span>Try adjusting the scaling columns or different metrics to explore more insights!</span><ArrowRight size={15} /></button></article>;
}

export function RightRail({ onAction }: { onAction: (action: string) => void }) {
  return <aside className={styles.rightRail}><section className={`${styles.panel} ${styles.scalingPanel}`}><h2><Sparkles size={17} />Scaling Comparison</h2><div className={styles.compareCards}><div><small>Without Scaling</small><strong>0.88</strong><span>Avg. Accuracy</span><i /></div><div><small>With Scaling</small><strong>0.94 <b>↑</b></strong><span>Avg. Accuracy</span><i className={styles.progressGreen} /><em>+6.8% improvement</em></div></div></section><section className={`${styles.panel} ${styles.quickActions}`}><h2>Quick Actions</h2><button onClick={() => onAction("PDF export")}><Download size={15} />Export as PDF</button><button onClick={() => onAction("Save report")}><Save size={15} />Save Report</button><button onClick={() => onAction("Share analysis")}><Share2 size={15} />Share Analysis</button></section></aside>;
}
