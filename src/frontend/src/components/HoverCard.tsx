import { cn } from "@/lib/utils";
import { motion } from "motion/react";

interface HoverCardProps extends React.ComponentProps<typeof motion.div> {}

/**
 * 通用悬浮卡片：鼠标悬停时轻微上浮 + 放大 + 粉色阴影增强。
 * 通过 className 覆盖外观，通过 ...props 传入 initial/animate 等入场动画。
 */
export default function HoverCard({
  className,
  children,
  ...props
}: HoverCardProps) {
  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.02 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className={cn(
        "bg-card rounded-3xl border border-border shadow-cat hover:shadow-cat-pink",
        className,
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
}