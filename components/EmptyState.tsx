import type { ReactNode } from "react";

/** データなし・エラーなどの「何もない」状態。全ページで同じ見た目にする */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty" role="status">
      <span className="empty-icon">{icon}</span>
      <p className="empty-title">{title}</p>
      {children ? <div className="empty-body">{children}</div> : null}
      {action}
    </div>
  );
}
