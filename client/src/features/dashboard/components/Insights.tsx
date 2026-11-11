import { ArrowRight, Check, Download, Lightbulb, Save, Share2, Sparkles } from "lucide-react";
const styles = {
  panel:"min-w-0 rounded-[9px] border border-[#e8e3d8] bg-white/20 [&_h2]:m-0 [&_h2]:text-[13px] [&_h2]:font-semibold [&_h2]:tracking-[-.2px]",
  insights:"p-[14px] pb-[10px] max-[1180px]:col-span-full max-[560px]:col-auto [&>h2]:flex [&>h2]:items-center [&>h2]:gap-2 [&_ul]:my-[14px] [&_ul]:mb-3 [&_ul]:grid [&_ul]:gap-3 [&_ul]:p-0 [&_ul]:list-none max-[1180px]:[&_ul]:grid-cols-3 max-[560px]:[&_ul]:grid-cols-1 max-[560px]:[&_ul]:gap-2 [&_li]:grid [&_li]:grid-cols-[17px_1fr] [&_li]:gap-2 [&_li]:text-[9px] [&_li]:leading-[1.55] [&_li]:text-[#555950] [&_li_svg]:text-[#252721]",
  tip:"flex w-full cursor-pointer items-center gap-[9px] rounded-[10px] border-0 bg-[#efefe2] p-[9px] text-left text-[8px] leading-[1.4] text-[#62665a] [&>span]:flex-1 [&>svg:first-child]:shrink-0 [&>svg:first-child]:text-[#252721]",
  rightRail:"grid content-start gap-[10px] max-[850px]:grid-cols-2 max-[560px]:grid-cols-1",
  scalingPanel:"p-3 [&>h2]:flex [&>h2]:items-center [&>h2]:gap-2",
  compareCards:"mt-3 grid grid-cols-2 gap-2 [&>div]:flex [&>div]:min-h-[92px] [&>div]:flex-col [&>div]:rounded-lg [&>div]:border [&>div]:border-[#e6e5da] [&>div]:p-[9px] [&_small]:text-[8px] [&_strong]:mt-[5px] [&_strong]:text-[19px] [&_strong]:font-medium [&_strong_b]:text-xs [&_strong_b]:text-[#5d8c61] [&_span]:mt-px [&_span]:text-[8px] [&_span]:text-[#85877d] [&_i]:mt-[6px] [&_i]:h-[6px] [&_i]:rounded-[5px] [&_i]:bg-[linear-gradient(90deg,#aaa99f_70%,#e7e6dc_70%)] [&_em]:mt-1 [&_em]:text-[8px] [&_em]:not-italic [&_em]:text-[#648465] ",
  progressGreen:"bg-[linear-gradient(90deg,#729475_92%,#e7e6dc_92%)]",
  quickActions:"px-3 py-[11px] [&>h2]:mb-2 [&_button]:mt-[5px] [&_button]:flex [&_button]:h-[27px] [&_button]:w-full [&_button]:cursor-pointer [&_button]:items-center [&_button]:gap-2 [&_button]:rounded-md [&_button]:border [&_button]:border-[#e8e3d8] [&_button]:bg-transparent [&_button]:px-2 [&_button]:text-left [&_button]:text-[9px] [&_button]:text-[#565950] [&_button:hover]:bg-[#f0efe5]",
};

export function InsightsPanel({ onHint }: { onHint: () => void }) {
  return <article className={`${styles.panel} ${styles.insights}`}><h2><Lightbulb size={19} />Key Insights</h2><ul><li><Check size={16} />Random Forest with StandardScaler performed best overall (0.97 accuracy).</li><li><Check size={16} />Scaling improved performance for most models, especially Logistic Regression and SVM.</li><li><Check size={16} />KNN performed better without scaling in this dataset.</li></ul><button className={styles.tip} onClick={onHint}><Lightbulb size={18} /><span>Try adjusting the scaling columns or different metrics to explore more insights!</span><ArrowRight size={15} /></button></article>;
}

export function RightRail({ onAction }: { onAction: (action: string) => void }) {
  return <aside className={styles.rightRail}><section className={`${styles.panel} ${styles.scalingPanel}`}><h2><Sparkles size={17} />Scaling Comparison</h2><div className={styles.compareCards}><div><small>Without Scaling</small><strong>0.88</strong><span>Avg. Accuracy</span><i /></div><div><small>With Scaling</small><strong>0.94 <b>↑</b></strong><span>Avg. Accuracy</span><i className={styles.progressGreen} /><em>+6.8% improvement</em></div></div></section><section className={`${styles.panel} ${styles.quickActions}`}><h2>Quick Actions</h2><button onClick={() => onAction("PDF export")}><Download size={15} />Export as PDF</button><button onClick={() => onAction("Save report")}><Save size={15} />Save Report</button><button onClick={() => onAction("Share analysis")}><Share2 size={15} />Share Analysis</button></section></aside>;
}
